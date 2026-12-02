import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { WebStylesProvider } from "../../components/WebStylesProvider";
import { defaultRegistry, useSDUIWebStyleHost } from "../registry";
import { explainSDUITree } from "../manifest";
import { validateSDUIPageSchemaV1 } from "../validation";
import { SDUIRenderer } from "../SDUIRenderer";
import type { SDUINodeV1 } from "../types";

afterEach(cleanup);
const node = (type: string): SDUINodeV1 => ({
  id: type,
  type,
  props:
    type === "Flex"
      ? { justify: "center", align: "baseline", gap: 1 }
      : { cols: 1, gap: 6 },
  style: { source: "md:gap-8" },
  children: "price fixture",
});
it.each(["Flex", "Grid"])(
  "identifies only the registered %s PrimitiveBox in both modes",
  (type) => {
    for (const provider of [false, true]) {
      const { result, unmount } = renderHook(
        () => useSDUIWebStyleHost(defaultRegistry, true),
        {
          wrapper: provider ? WebStylesProvider : React.Fragment,
        },
      );
      const input = node(type);
      expect(result.current(input, "md:gap-8")).toMatchObject({
        host: "Box",
        mode: provider ? "css" : "inline",
      });
      const explained = explainSDUITree(input, {
        targets: ["web"],
        resolveWebStyleHost: result.current,
      });
      expect(
        explained.root.issues.find((i) => i.tokens?.includes("md:gap-8"))?.code,
      ).toBe("dot-web-host-supported");
      unmount();
    }
    const { result } = renderHook(
      () =>
        useSDUIWebStyleHost(
          { ...defaultRegistry, [type]: () => <div /> },
          true,
        ),
      { wrapper: WebStylesProvider },
    );
    expect(result.current(node(type), "md:gap-8")).toBeUndefined();
  },
);
it.each(["Flex", "Grid"])(
  "keeps %s unknown bindings and missing stylesheet conditional",
  (type) => {
    const { result } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, true),
      { wrapper: WebStylesProvider },
    );
    for (const props of [
      { style: "{{ layoutStyle }}" },
      { style: { gap: "{{ space }}" } },
      { padding: "{{ inset }}" },
    ]) {
      expect(
        result.current({ ...node(type), props }, "md:gap-8"),
      ).toBeUndefined();
    }
    const missing = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, false),
      { wrapper: WebStylesProvider },
    );
    expect(missing.result.current(node(type), "md:gap-8")).toBeUndefined();
  },
);
it.each(["Flex", "Grid"])(
  "uses only %s adapter-owned style props for eligibility",
  (type) => {
    const { result } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, true),
      { wrapper: WebStylesProvider },
    );
    // margin is forwarded as an opaque prop, not interpreted by these adapters.
    expect(
      result.current(
        { ...node(type), props: { margin: "{{ irrelevant }}" } },
        "md:gap-8",
      ),
    ).toMatchObject({ mode: "css" });
    expect(
      result.current(
        { ...node(type), props: { style: { rowGap: null } } },
        "md:gap-8",
      ),
    ).toMatchObject({ mode: "inline" });
  },
);
it("renders baseline and explicit style with a publication-valid app hook", () => {
  const input = node("Flex");
  input.props = { ...input.props, "data-app-layout": "", style: { gap: 11 } };
  input.style = { source: "mt-4" };
  const html = renderToStaticMarkup(
    <SDUIRenderer
      schema={{ schemaVersion: "1.0.0", id: "pricing", root: input }}
    />,
  );
  const doc = document.createElement("template");
  doc.innerHTML = html;
  const el = doc.content.querySelector("div")!;
  expect(el.style.display).toBe("flex");
  expect(el.style.alignItems).toBe("baseline");
  expect(el.style.justifyContent).toBe("center");
  expect(el.style.gap).toBe("11px");
  expect(el.hasAttribute("data-app-layout")).toBe(true);
  expect(
    validateSDUIPageSchemaV1({
      schemaVersion: "1.0.0",
      id: "pricing",
      root: input,
    }),
  ).toEqual([]);
  expect(
    validateSDUIPageSchemaV1({
      schemaVersion: "1.0.0",
      id: "pricing",
      root: { ...input, props: { className: "app-layout" } },
    }).join(" "),
  ).toContain('legacy "props.className"');
});

it.each(["Flex", "Grid"])(
  "uses renderer constraint merge before %s CSS eligibility",
  (type) => {
    const input = {
      ...node(type),
      props: { style: { minHeight: null } },
      constraints: { minTapTarget: 44 },
      style: { source: "opacity-80 hover:opacity-50" },
    };
    const { result } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, true),
      { wrapper: WebStylesProvider },
    );
    expect(result.current(input, input.style.source)).toMatchObject({
      host: "Box",
      mode: "css",
    });
    expect(
      explainSDUITree(input, {
        targets: ["web"],
        resolveWebStyleHost: result.current,
      }).root.issues.find((i) => i.tokens?.includes("hover:opacity-50"))?.code,
    ).toBe("dot-web-host-supported");
    const html = renderToStaticMarkup(
      <WebStylesProvider>
        <SDUIRenderer
          schema={{ schemaVersion: "1.0.0", id: "constraint", root: input }}
        />
      </WebStylesProvider>,
    );
    expect(html).toContain("min-height:44px");
    expect(html).toContain(":hover");
  },
);
it.each(["Flex", "Grid"])(
  "qualifies only %s self selectors by actual focus/inert state",
  (type) => {
    const { result } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, true),
      { wrapper: WebStylesProvider },
    );
    for (const [props, focus, hover] of [
      [{}, "conditional", "supported"],
      [{ tabIndex: 0 }, "conditional", "supported"],
      [{ style: { height: 30, overflow: "auto" } }, "conditional", "supported"],
      [
        { as: "button", tabIndex: 0, disabled: true },
        "unsupported",
        "supported",
      ],
      [
        { as: "button", tabIndex: 0, disabled: false },
        "conditional",
        "supported",
      ],
      [
        { as: "button", disabled: "{{ disabled }}" },
        "conditional",
        "supported",
      ],
      [{ disabled: true }, "conditional", "supported"],
      [{ tabIndex: 0, inert: true }, "unsupported", "unsupported"],
      [{ tabIndex: "{{ tab }}" }, "conditional", "supported"],
      [{ tabIndex: 0, inert: "{{ blocked }}" }, "conditional", "conditional"],
    ] as const) {
      const input = {
        ...node(type),
        props,
        style: {
          source: "text-black focus:text-red-500 opacity-80 hover:opacity-50",
        },
      };
      const issues = explainSDUITree(input, {
        targets: ["web"],
        resolveWebStyleHost: result.current,
      }).root.issues;
      expect(
        issues.find((i) => i.tokens?.includes("focus:text-red-500"))?.code,
      ).toBe("dot-web-host-" + focus);
      expect(
        issues.find((i) => i.tokens?.includes("hover:opacity-50"))?.code,
      ).toBe("dot-web-host-" + hover);
    }
    // Descendant focus-within is not self-focus, and compiler-selected composed
    // states must not be classified by authored prefix membership.
    for (const [source, expected] of [
      ["focus-within:text-red-500", "conditional"],
      ["group-hover:opacity-50", "supported"],
      ["focus:hover:opacity-50", "conditional"],
    ]) {
      const input = { ...node(type), style: { source } };
      expect(
        explainSDUITree(input, {
          targets: ["web"],
          resolveWebStyleHost: result.current,
        }).root.issues[0]?.code,
      ).toBe("dot-web-host-" + expected);
    }
  },
);

it.each(["Flex", "Grid"])(
  "distinguishes %s subtree focus from self and ancestor states",
  (type) => {
    const { result } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, true),
      { wrapper: WebStylesProvider },
    );
    for (const [props, expected] of [
      [{}, "conditional"],
      [{ inert: false }, "conditional"],
      [{ inert: true }, "unsupported"],
      [{ inert: "{{ blocked }}" }, "conditional"],
      [{ as: "button", disabled: true }, "conditional"],
    ] as const) {
      const input = {
        ...node(type),
        props,
        children: [{ id: "child", type: "Button", children: "Focus" }],
        style: {
          source:
            "focus-within:opacity-50 group-hover:opacity-50 group-focus:opacity-50",
        },
      };
      const issues = explainSDUITree(input, {
        targets: ["web"],
        resolveWebStyleHost: result.current,
      }).root.issues;
      expect(
        issues.find((i) => i.tokens?.includes("focus-within:opacity-50"))?.code,
      ).toBe("dot-web-host-" + expected);
      for (const token of ["group-hover:opacity-50", "group-focus:opacity-50"])
        expect(issues.find((i) => i.tokens?.includes(token))?.code).toBe(
          "dot-web-host-supported",
        );
    }
  },
);
