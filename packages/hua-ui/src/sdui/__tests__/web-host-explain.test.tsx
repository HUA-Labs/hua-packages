import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { parse } from "@hua-labs/dot";
import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { WebStylesProvider } from "../../components/WebStylesProvider";
import { SDUIRenderer } from "../SDUIRenderer";
import { explainSDUITree } from "../manifest";
import { defaultRegistry, useSDUIWebStyleHost } from "../registry";
import type { SDUINodeV1 } from "../types";

const title: SDUINodeV1 = {
  id: "title",
  type: "H1",
  props: { align: "inherit" },
  style: {
    source: "text-3xl font-bold text-gray-900 dark:text-white hover:text-white",
  },
};
const box: SDUINodeV1 = {
  id: "box",
  type: "Box",
  style: { tokens: parse("p-4 md:p-8 bg-white hover:bg-red-500") },
};
const subtitle: SDUINodeV1 = {
  id: "subtitle",
  type: "Text",
  props: { align: "inherit" },
  style: { source: "text-gray-600 dark:text-gray-400 mt-2" },
};
const label: SDUINodeV1 = {
  id: "label",
  type: "Label",
  props: { htmlFor: "synthetic-input", className: "consumer-underline" },
  style: { source: "text-sm md:text-xl hover:text-red-500 dark:text-gray-400" },
};
const targets = ["web"] as const;
const forToken = (result: ReturnType<typeof explainSDUITree>, token: string) =>
  result.root.issues.find((issue) => issue.tokens?.includes(token));

describe("SDUI Web host diagnostics", () => {
  it.each([
    {
      name: "whole-style binding",
      style: "{{ labelStyle }}",
      code: "css-only-prefix-misuse",
      css: false,
    },
    {
      name: "literal empty style",
      style: {},
      code: "dot-web-host-supported",
      css: true,
    },
    {
      name: "nested style binding",
      style: { color: "{{ tone }}" },
      code: "css-only-prefix-misuse",
      css: false,
    },
    {
      name: "literal layer rollback",
      style: { color: "revert-layer" },
      code: "dot-web-host-unsupported",
      css: false,
    },
  ])("matches actual Label SSR for $name", ({ style, code, css }) => {
    const node: SDUINodeV1 = {
      ...label,
      props: { ...label.props, style },
      style: { source: "text-sm md:text-xl" },
      children: "Synthetic profile",
    };
    let explained = explainSDUITree(node, { targets });
    function Entry() {
      const resolveWebStyleHost = useSDUIWebStyleHost(defaultRegistry, true);
      explained = explainSDUITree(node, { targets, resolveWebStyleHost });
      return (
        <SDUIRenderer
          schema={{
            schemaVersion: "1.0.0",
            id: "synthetic-page",
            data: {
              labelStyle: { color: "revert-layer" },
              tone: "revert-layer",
            },
            root: node,
          }}
        />
      );
    }
    const html = renderToStaticMarkup(
      <WebStylesProvider>
        <Entry />
      </WebStylesProvider>,
    );
    expect(forToken(explained, "md:text-xl")?.code).toBe(code);
    expect(html).toContain("<label");
    if (css) {
      expect(html).toContain("@media");
      expect(html).toContain("20px");
      expect(html).toContain("--hua-inline-");
    } else {
      expect(html).toContain("font-size:14px");
      expect(html).toContain("color:revert-layer");
      expect(html).not.toContain("@media");
      expect(html).not.toContain("--hua-inline-");
    }
  });

  it("recognizes the registered Label's mapped Web rules", () => {
    const { result } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, true),
      { wrapper: WebStylesProvider },
    );
    const explained = explainSDUITree(label, {
      targets,
      resolveWebStyleHost: result.current,
    });
    for (const token of [
      "md:text-xl",
      "hover:text-red-500",
      "dark:text-gray-400",
    ]) {
      expect(forToken(explained, token)).toMatchObject({
        code: "dot-web-host-supported",
        message: expect.stringContaining("Label (css)"),
      });
    }
  });

  it("does not invent reactive inline Label conditions without the provider", () => {
    const { result } = renderHook(() => useSDUIWebStyleHost(defaultRegistry));
    const explained = explainSDUITree(label, {
      targets,
      resolveWebStyleHost: result.current,
    });
    for (const token of [
      "md:text-xl",
      "hover:text-red-500",
      "dark:text-gray-400",
    ]) {
      expect(forToken(explained, token)).toMatchObject({
        code: "dot-web-host-unsupported",
        message: expect.stringContaining("Label (inline)"),
      });
    }
  });

  it("keeps a same-named custom Label and unknown Web inputs conditional", () => {
    const customLabel = function Label() {
      return null;
    };
    const { result: replacement } = renderHook(
      () =>
        useSDUIWebStyleHost({ ...defaultRegistry, Label: customLabel }, true),
      { wrapper: WebStylesProvider },
    );
    const { result: missingSheet } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry),
      { wrapper: WebStylesProvider },
    );
    const { result: confirmed } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, true),
      { wrapper: WebStylesProvider },
    );
    const unresolved = {
      ...label,
      props: { style: { fontSize: "{{ measuredSize }}" } },
    };
    for (const [node, resolveWebStyleHost] of [
      [label, replacement.current],
      [label, missingSheet.current],
      [unresolved, confirmed.current],
    ] as const) {
      const explained = explainSDUITree(node, { targets, resolveWebStyleHost });
      expect(forToken(explained, "md:text-xl")).toMatchObject({
        code: "css-only-prefix-misuse",
        message: expect.stringContaining("depend on the selected Web host"),
      });
      expect(forToken(explained, "dark:text-gray-400")?.code).toBe(
        "dot-web-host-conditional",
      );
    }
  });

  it("uses Label's static fallback for CSS-ineligible or rollback styles", () => {
    const { result } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, true),
      { wrapper: WebStylesProvider },
    );
    for (const style of [
      { all: "unset" },
      { color: "revert-layer" },
    ] as const) {
      const explained = explainSDUITree(
        { ...label, props: { style } },
        { targets, resolveWebStyleHost: result.current },
      );
      expect(forToken(explained, "md:text-xl")).toMatchObject({
        code: "dot-web-host-unsupported",
        message: expect.stringContaining("Label (inline)"),
      });
    }
  });

  it("identifies the registered subtitle Text in CSS and inline mode", () => {
    const { result: css } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, true),
      { wrapper: WebStylesProvider },
    );
    const { result: inline } = renderHook(() =>
      useSDUIWebStyleHost(defaultRegistry),
    );
    for (const [mode, resolveWebStyleHost] of [
      ["css", css.current],
      ["inline", inline.current],
    ] as const) {
      const issue = forToken(
        explainSDUITree(subtitle, { targets, resolveWebStyleHost }),
        "dark:text-gray-400",
      );
      expect(issue).toMatchObject({
        code: "dot-web-host-supported",
        path: "root.style",
        tokens: ["dark:text-gray-400"],
        message: expect.stringContaining(`Text (${mode})`),
      });
    }
  });

  it("leaves a custom Text or unconfirmed stylesheet conditional", () => {
    const { result: replacement } = renderHook(
      () => useSDUIWebStyleHost({ ...defaultRegistry, Text: () => null }, true),
      { wrapper: WebStylesProvider },
    );
    const { result: missingSheet } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry),
      { wrapper: WebStylesProvider },
    );
    for (const resolveWebStyleHost of [
      replacement.current,
      missingSheet.current,
    ]) {
      expect(
        forToken(
          explainSDUITree(subtitle, { targets, resolveWebStyleHost }),
          "dark:text-gray-400",
        )?.code,
      ).toBe("dot-web-host-conditional");
    }
  });

  it("uses the registered Box selector compiler with a known provider and stylesheet", () => {
    const { result } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, true),
      { wrapper: WebStylesProvider },
    );
    const explained = explainSDUITree(box, {
      targets,
      resolveWebStyleHost: result.current,
    });
    expect(forToken(explained, "md:p-8")).toMatchObject({
      code: "dot-web-host-supported",
      message: expect.stringContaining("CSS media-query width"),
    });
    expect(forToken(explained, "hover:bg-red-500")).toMatchObject({
      code: "dot-web-host-supported",
      message: expect.stringContaining("Box (css)"),
    });
  });

  it("supports responsive inline Box but isolates its unsupported hover", () => {
    const { result } = renderHook(() => useSDUIWebStyleHost(defaultRegistry));
    const explained = explainSDUITree(box, {
      targets,
      resolveWebStyleHost: result.current,
    });
    expect(explained.root.styleSource).toBe(
      "p-4 md:p-8 bg-white hover:bg-red-500",
    );
    expect(forToken(explained, "md:p-8")).toMatchObject({
      code: "dot-web-host-supported",
      message: expect.stringContaining("browser viewport after hydration"),
    });
    expect(forToken(explained, "hover:bg-red-500")).toMatchObject({
      code: "dot-web-host-unsupported",
      path: "root.style",
      tokens: ["hover:bg-red-500"],
    });
  });

  it("qualifies CSS disabled by the Box's actual rendered tag", () => {
    const { result } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, true),
      { wrapper: WebStylesProvider },
    );
    const disabled = "disabled:bg-red-500";
    const explain = (props: SDUINodeV1["props"]) =>
      forToken(
        explainSDUITree(
          { ...box, props, style: { source: `bg-white ${disabled}` } },
          { targets, resolveWebStyleHost: result.current },
        ),
        disabled,
      );

    expect(explain({ disabled: true })).toMatchObject({
      code: "dot-web-host-unsupported",
      path: "root.style",
      tokens: [disabled],
      message: expect.stringContaining("<div>"),
    });
    expect(explain({ as: "fieldset", disabled: true })?.code).toBe(
      "dot-web-host-supported",
    );
    expect(explain({ as: "{{ tag }}", disabled: true })?.code).toBe(
      "dot-web-host-conditional",
    );
  });

  it("leaves an overridden Box or an unconfirmed stylesheet conditional", () => {
    const { result: overridden } = renderHook(() =>
      useSDUIWebStyleHost({ ...defaultRegistry, Box: () => null }, true),
    );
    const { result: missingSheet } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry),
      { wrapper: WebStylesProvider },
    );
    for (const resolveWebStyleHost of [
      overridden.current,
      missingSheet.current,
    ]) {
      const explained = explainSDUITree(box, { targets, resolveWebStyleHost });
      expect(forToken(explained, "md:p-8")).toMatchObject({
        code: "css-only-prefix-misuse",
        message: expect.stringContaining("depend on the selected Web host"),
      });
    }
  });

  it.each(["H2", "H3", "H4"])("uses the selected Text host for %s", (type) => {
    const node = {
      ...title,
      type,
      props: { fontSize: 28, fontWeight: 500, unstyled: true },
    };
    const { result: css } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, true),
      { wrapper: WebStylesProvider },
    );
    const { result: inline } = renderHook(() =>
      useSDUIWebStyleHost(defaultRegistry),
    );
    const { result: unknownSheet } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, false),
      { wrapper: WebStylesProvider },
    );
    const { result: custom } = renderHook(
      () =>
        useSDUIWebStyleHost({ ...defaultRegistry, [type]: () => null }, true),
      { wrapper: WebStylesProvider },
    );

    for (const [resolveWebStyleHost, mode] of [
      [css.current, "css"],
      [inline.current, "inline"],
    ] as const) {
      const tree = explainSDUITree(node, { targets, resolveWebStyleHost });
      expect(forToken(tree, "dark:text-white")).toMatchObject({
        code: "dot-web-host-supported",
        message: expect.stringContaining(`Text (${mode})`),
      });
      expect(forToken(tree, "hover:text-white")?.code).toBe(
        "dot-web-host-unsupported",
      );
    }
    for (const resolveWebStyleHost of [custom.current, unknownSheet.current]) {
      const tree = explainSDUITree(node, { targets, resolveWebStyleHost });
      expect(forToken(tree, "dark:text-white")?.code).toBe(
        "dot-web-host-conditional",
      );
    }
  });

  it.each(["H2", "H3", "H4"])(
    "preserves style binding and typography priority on %s",
    (type) => {
      const source = "md:font-bold md:text-lg group-hover:opacity-50";
      const { result: css } = renderHook(
        () => useSDUIWebStyleHost(defaultRegistry, true),
        { wrapper: WebStylesProvider },
      );
      const { result: inline } = renderHook(() =>
        useSDUIWebStyleHost(defaultRegistry),
      );
      const explain = (
        props: NonNullable<SDUINodeV1["props"]>,
        resolveWebStyleHost = css.current,
      ) =>
        explainSDUITree(
          { ...title, type, style: { source }, props },
          { targets, resolveWebStyleHost },
        );
      const hover = "group-hover:opacity-50";

      expect(
        forToken(explain({ fontSize: 28, style: "{{headingStyle}}" }), hover)
          ?.code,
      ).toBe("css-only-prefix-misuse");
      expect(
        forToken(explain({ fontSize: 28, style: { all: "unset" } }), hover)
          ?.code,
      ).toBe("dot-web-host-unsupported");
      expect(
        forToken(
          explain({ fontSize: 28, style: { all: "unset" } }),
          "md:font-bold",
        )?.code,
      ).toBe("dot-web-host-conditional");
      for (const resolve of [css.current, inline.current]) {
        expect(forToken(explain({}, resolve), "md:font-bold")?.code).toBe(
          "dot-web-host-supported",
        );
        for (const props of [
          { fontWeight: 500 },
          { style: { fontWeight: 500 } },
        ]) {
          const result = explain(props, resolve);
          expect(forToken(result, "md:font-bold")).toMatchObject({
            code: "dot-web-host-conditional",
            message: expect.stringContaining("fontWeight"),
          });
          expect(forToken(result, "md:text-lg")?.code).toBe(
            "dot-web-host-supported",
          );
        }
      }
      expect(forToken(explain({ fontWeight: 500 }), hover)?.code).toBe(
        "dot-web-host-supported",
      );
    },
  );

  it.each(["H2", "H3", "H4"])(
    "explains font and all shorthand ownership for %s",
    (type) => {
      const source =
        "md:italic md:font-mono md:tabular-nums md:tracking-wide group-hover:opacity-50";
      const { result } = renderHook(
        () => useSDUIWebStyleHost(defaultRegistry, true),
        { wrapper: WebStylesProvider },
      );
      const explain = (style: React.CSSProperties) =>
        explainSDUITree(
          { ...title, type, props: { style }, style: { source } },
          { targets, resolveWebStyleHost: result.current },
        );
      const plain = explain({});
      const font = explain({ font: "500 16px serif" });
      const all = explain({ all: "unset" });
      for (const token of ["md:italic", "md:font-mono", "md:tabular-nums"]) {
        expect(forToken(plain, token)?.code).toBe("dot-web-host-supported");
        expect(forToken(font, token)?.code).toBe("dot-web-host-conditional");
        expect(forToken(all, token)?.code).toBe("dot-web-host-conditional");
      }
      expect(forToken(font, "md:tracking-wide")?.code).toBe(
        "dot-web-host-supported",
      );
      expect(forToken(all, "md:tracking-wide")?.code).toBe(
        "dot-web-host-conditional",
      );
      expect(forToken(font, "group-hover:opacity-50")?.code).toBe(
        "dot-web-host-supported",
      );
      expect(forToken(all, "group-hover:opacity-50")?.code).toBe(
        "dot-web-host-unsupported",
      );
    },
  );

  it("recognizes the default H1 Text with the Web provider and stylesheet", () => {
    const { result } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, true),
      { wrapper: WebStylesProvider },
    );
    const explained = explainSDUITree(title, {
      targets,
      resolveWebStyleHost: result.current,
    });
    expect(forToken(explained, "dark:text-white")).toMatchObject({
      code: "dot-web-host-supported",
      message: expect.stringContaining("Text (css)"),
    });
    expect(forToken(explained, "hover:text-white")?.code).toBe(
      "dot-web-host-unsupported",
    );
  });

  it("supports inline dark and isolates an unsupported state token", () => {
    const { result } = renderHook(() => useSDUIWebStyleHost(defaultRegistry));
    const explained = explainSDUITree(title, {
      targets,
      resolveWebStyleHost: result.current,
    });
    expect(explained.root.styleSource).toBe(title.style?.source);
    expect(forToken(explained, "dark:text-white")).toMatchObject({
      code: "dot-web-host-supported",
      message: expect.stringContaining("after hydration"),
    });
    expect(forToken(explained, "hover:text-white")).toMatchObject({
      code: "dot-web-host-unsupported",
      path: "root.style",
      tokens: ["hover:text-white"],
    });
  });

  it("leaves dark support conditional without confirmed host inputs", () => {
    const { result: replacement } = renderHook(() =>
      useSDUIWebStyleHost({ ...defaultRegistry, H1: () => null }, true),
    );
    const { result: missingSheet } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry),
      { wrapper: WebStylesProvider },
    );
    for (const explain of [
      explainSDUITree(title),
      explainSDUITree(title, {
        targets,
        resolveWebStyleHost: replacement.current,
      }),
      explainSDUITree(title, {
        targets,
        resolveWebStyleHost: missingSheet.current,
      }),
    ]) {
      expect(forToken(explain, "dark:text-white")?.code).toBe(
        "dot-web-host-conditional",
      );
    }
  });

  it("does not claim inline support for an important dark token", () => {
    const { result } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, true),
      { wrapper: WebStylesProvider },
    );
    const explain = (variant: string) =>
      explainSDUITree(
        { ...title, style: { source: `text-gray-900 ${variant}` } },
        { targets, resolveWebStyleHost: result.current },
      );
    expect(forToken(explain("dark:text-white"), "dark:text-white")?.code).toBe(
      "dot-web-host-supported",
    );
    expect(
      forToken(explain("dark:!text-white"), "dark:!text-white"),
    ).toMatchObject({
      code: "dot-web-host-unsupported",
      path: "root.style",
      tokens: ["dark:!text-white"],
      message: expect.stringContaining("Text (inline)"),
    });
  });

  it("uses the Text inline fallback for a CSS-ineligible style", () => {
    const { result } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, true),
      { wrapper: WebStylesProvider },
    );
    const explained = explainSDUITree(
      { ...title, props: { style: { all: "unset" } } },
      { targets, resolveWebStyleHost: result.current },
    );
    expect(forToken(explained, "dark:text-white")).toMatchObject({
      code: "dot-web-host-conditional",
      message: expect.stringContaining(
        "Text (inline): dark:text-white is subject to explicit style on color",
      ),
    });
  });
});
