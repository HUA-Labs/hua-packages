import React, { type CSSProperties } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { cleanup, render, renderHook, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { defaultRegistry, useSDUIWebStyleHost } from "../registry";
import { SDUIRenderer } from "../SDUIRenderer";
import { WebStylesProvider } from "../../components/WebStylesProvider";

afterEach(cleanup);
const view = (style: CSSProperties, source = "") => (
  <WebStylesProvider>
    <SDUIRenderer
      schema={{
        schemaVersion: "1.0.0",
        id: "page",
        root: {
          id: "divider",
          type: "Divider",
          props: { style },
          style: { source },
        },
      }}
    />
  </WebStylesProvider>
);
function serverStyle(style: CSSProperties) {
  const div = document.createElement("div");
  div.innerHTML = renderToStaticMarkup(view(style));
  return div.querySelector("hr")!.style;
}
it.each([
  [{ gridGap: "9px 15px", rowGap: undefined }, { gap: "9px 15px" }],
  [
    { gridRowGap: 12, columnGap: 13 },
    { rowGap: "12px", columnGap: "13px" },
  ],
  [
    { rowGap: 12, gridColumnGap: 13 },
    { rowGap: "12px", columnGap: "13px" },
  ],
  [{ rowGap: 7, gridGap: "9px 15px" }, { gap: "9px 15px" }],
  [{ gridRowGap: 5, rowGap: 12 }, { rowGap: "12px" }],
  [{ gridRowGap: 12, rowGap: undefined }, { rowGap: "12px" }],
] as [CSSProperties, Record<string, string>][])(
  "one SSR/client alias group %j",
  (style, expected) => {
    const ssr = serverStyle(style);
    render(view(style));
    const client = screen.getByRole("separator").style;
    for (const [key, value] of Object.entries(expected)) {
      expect(ssr[key as keyof CSSStyleDeclaration]).toBe(value);
      expect(client[key as keyof CSSStyleDeclaration]).toBe(value);
    }
    expect(screen.getByRole("separator").getAttribute("style")).not.toMatch(
      /grid-(?:row-|column-)?gap/,
    );
  },
);
it("restores base on withdrawal, ignores unspecified aliases and honors all order", () => {
  const v = render(
    view({ gridGap: "9px 15px", rowGap: undefined }, "grid gap-4"),
  );
  const hr = screen.getByRole("separator");
  expect(hr.style.gap).toBe("9px 15px");
  v.rerender(view({}, "grid gap-4"));
  expect(screen.getByRole("separator")).toBe(hr);
  expect(hr.style.gap).toBe("16px");
  v.rerender(view({ gridGap: "9px 15px", all: "unset" }, "grid gap-4"));
  expect(hr.style.gap).toBe("");
  v.rerender(
    view({ all: "unset", gridRowGap: 12, rowGap: undefined }, "grid gap-4"),
  );
  expect(hr.style.rowGap).toBe("12px");
  expect(hr.style.columnGap).toBe("");
});

it("normalizes explicit alias ownership only after original-style eligibility", () => {
  const { result } = renderHook(
    () => useSDUIWebStyleHost(defaultRegistry, true),
    { wrapper: WebStylesProvider },
  );
  const input = {
    id: "divider",
    type: "Divider",
    props: { style: { gridRowGap: 12, columnGap: 13 } },
  };
  expect(result.current(input, "grid gap-4 md:gap-8")).toMatchObject({
    mode: "css",
    overriddenProperties: ["rowGap", "columnGap"],
  });
  expect(
    result.current(
      { ...input, props: { style: { color: undefined } } },
      "grid gap-4 md:gap-8",
    ),
  ).toMatchObject({ mode: "inline" });
});

it.each([{ rowGap: null }, { gridRowGap: "" }, { rowGap: undefined }, {}])(
  "preserves original-style mode for padding and mixed gap %j",
  (style) => {
    const { result } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, true),
      {
        wrapper: WebStylesProvider,
      },
    );
    for (const source of ["p-4 md:p-8", "grid gap-4 md:gap-8 p-4 md:p-8"]) {
      const node = { id: "divider", type: "Divider", props: { style } };
      expect(result.current(node, source)?.mode).toBe(
        Object.keys(style).length ? "inline" : "css",
      );
      const markup = renderToStaticMarkup(view(style as CSSProperties, source));
      expect(markup.includes("--hua-inline-")).toBe(!Object.keys(style).length);
    }
  },
);
