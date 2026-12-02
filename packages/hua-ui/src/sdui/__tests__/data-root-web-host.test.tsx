import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { parse } from "@hua-labs/dot";
import { render, renderHook } from "@testing-library/react";
import { expect, it } from "vitest";
import { WebStylesProvider } from "../../components/WebStylesProvider";
import { SDUIRenderer } from "../SDUIRenderer";
import { explainSDUITree } from "../manifest";
import { defaultRegistry, useSDUIWebStyleHost } from "../registry";

const source = "p-4 md:p-8 dark:text-white group-hover:p-12 hover:opacity-50";

it.each(["Tabs", "Accordion"])(
  "%s forwards resolved Dot only to its root",
  (type) => {
    const props =
      type === "Tabs"
        ? { tabs: [{ label: "First", content: "Tab body" }] }
        : { items: [{ title: "First", content: "Item body" }] };
    const { container, getByRole } = render(
      <SDUIRenderer
        schema={{
          schemaVersion: "1.0.0",
          id: "page",
          data: { size: 4 },
          root: { id: "group", type, props, style: { source: "p-{{size}}" } },
        }}
      />,
    );
    expect((container.firstElementChild as HTMLElement).style.padding).toBe(
      "16px",
    );
    const trigger = getByRole(type === "Tabs" ? "tab" : "button", {
      name: "First",
    });
    expect(container.firstElementChild).toContainElement(trigger);
  },
);

it.each(["Tabs", "Accordion"])(
  "%s omits non-string prop bindings and uses resolved V1 style first",
  (type) => {
    function markup(
      cardDot: string | number | boolean,
      provider: boolean,
      source?: string,
    ) {
      const view = (
        <SDUIRenderer
          schema={{
            schemaVersion: "1.0.0",
            id: "page",
            data: { cardDot },
            root: {
              id: "group",
              type,
              props: { dot: "{{cardDot}}" },
              style: source ? { source } : undefined,
            },
          }}
        />
      );
      return renderToStaticMarkup(
        provider ? <WebStylesProvider>{view}</WebStylesProvider> : view,
      );
    }

    for (const provider of [false, true]) {
      const unstyled = markup("", provider);
      const padded = markup("p-4", provider);
      expect(padded).not.toBe(unstyled);
      for (const binding of [4, false]) {
        expect(markup(binding, provider)).toBe(unstyled);
        expect(markup(binding, provider, "p-4")).toBe(padded);
      }
    }
  },
);

it.each(["Tabs", "Accordion"])(
  "%s explains its registered root in the selected environment",
  (type) => {
    const node = { id: "group", type, style: { tokens: parse(source) } };
    const { result: css } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, true),
      { wrapper: WebStylesProvider },
    );
    const { result: inline } = renderHook(() =>
      useSDUIWebStyleHost(defaultRegistry, true),
    );
    const { result: unknown } = renderHook(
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
      const issues = explainSDUITree(node, {
        targets: ["web"],
        resolveWebStyleHost,
      }).root.issues;
      for (const token of [
        "md:p-8",
        "dark:text-white",
        "group-hover:p-12",
        "hover:opacity-50",
      ]) {
        const supported =
          mode === "css" && (token === "md:p-8" || token === "dark:text-white");
        expect(issues.find((i) => i.tokens?.includes(token))).toMatchObject({
          code: supported
            ? "dot-web-host-supported"
            : "dot-web-host-unsupported",
          path: "root.style",
          message: expect.stringContaining(type + " (" + mode + ")"),
        });
      }
    }
    for (const resolveWebStyleHost of [
      undefined,
      custom.current,
      unknown.current,
    ]) {
      expect(
        explainSDUITree(node, { targets: ["web"], resolveWebStyleHost }).root
          .issues,
      ).toContainEqual(
        expect.objectContaining({
          code: "dot-web-host-conditional",
          tokens: ["dark:text-white"],
        }),
      );
    }
    expect(css.current(node, "p-{{size}} md:p-8")).toBeUndefined();
    expect(css.current(node, "!p-4 md:p-8")).toEqual({
      host: type,
      mode: "inline",
    });
  },
);
