import React from "react";
import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { WebStylesProvider } from "../../components/WebStylesProvider";
import { defaultRegistry, useSDUIWebStyleHost } from "../registry";
import { explainSDUITree } from "../manifest";
import type { SDUINodeV1 } from "../types";

afterEach(cleanup);
const node = (props: SDUINodeV1["props"] = {}): SDUINodeV1 => ({
  id: "section",
  type: "Section",
  props,
  style: { source: "py-16 md:py-24" },
  children: "Synthetic section",
});
const issues = (
  n: SDUINodeV1,
  resolver: ReturnType<typeof useSDUIWebStyleHost>,
) =>
  explainSDUITree(n, { targets: ["web"], resolveWebStyleHost: resolver }).root
    .issues;

it.each([true, false])(
  "recognizes Section's PrimitiveBox with provider=%s",
  (provider) => {
    const { result } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, true),
      { wrapper: provider ? WebStylesProvider : React.Fragment },
    );
    const n = node();
    expect(result.current(n, n.style!.source)).toMatchObject({
      host: "Box",
      mode: provider ? "css" : "inline",
    });
    if (provider)
      expect(result.current(n, n.style!.source)).toMatchObject({
        tag: "section",
      });
    expect(
      issues(n, result.current).find((i) => i.tokens?.includes("md:py-24"))
        ?.code,
    ).toBe("dot-web-host-supported");
    for (const style of [
      { padding: 11 },
      { paddingTop: 11, paddingBottom: 13 },
      { padding: "var(--inset)" },
    ]) {
      expect(
        issues(node({ style }), result.current).find((i) =>
          i.tokens?.includes("md:py-24"),
        )?.code,
      ).toBe("dot-web-host-conditional");
    }
    expect(
      issues(node({ style: { paddingLeft: 11 } }), result.current).find((i) =>
        i.tokens?.includes("md:py-24"),
      )?.code,
    ).toBe("dot-web-host-supported");
  },
);
it("preserves raw style eligibility, constraint order and opaque convenience props", () => {
  const { result } = renderHook(
    () => useSDUIWebStyleHost(defaultRegistry, true),
    { wrapper: WebStylesProvider },
  );
  for (const props of [
    { style: "{{ style }}" },
    { style: { padding: "{{ space }}" } },
    { classDot: "{{ compat }}" },
  ])
    expect(result.current(node(props), "md:py-24")).toBeUndefined();
  expect(
    result.current(node({ padding: "{{ ignored }}" }), "md:py-24"),
  ).toMatchObject({ mode: "css" });
  expect(
    result.current(node({ style: { padding: null } }), "md:py-24"),
  ).toMatchObject({ mode: "inline" });
  const constrained = {
    ...node({ style: { minHeight: null } }),
    constraints: { minTapTarget: 44 },
  };
  expect(result.current(constrained, "md:min-h-16")).toMatchObject({
    mode: "css",
    overriddenProperties: expect.arrayContaining(["minHeight"]),
  });
  constrained.style = { source: "md:min-h-16" };
  expect(issues(constrained, result.current)[0]?.code).toBe(
    "dot-web-host-conditional",
  );
});
it("preserves unknown custom Section and stylesheet boundary", () => {
  const custom = renderHook(
    () =>
      useSDUIWebStyleHost(
        { ...defaultRegistry, Section: () => <section /> },
        true,
      ),
    { wrapper: WebStylesProvider },
  );
  expect(custom.result.current(node(), "md:py-24")).toBeUndefined();
  const missing = renderHook(
    () => useSDUIWebStyleHost(defaultRegistry, false),
    { wrapper: WebStylesProvider },
  );
  expect(missing.result.current(node(), "md:py-24")).toBeUndefined();
});
it("reuses native tag and root/subtree interaction qualifications", () => {
  const { result } = renderHook(
    () => useSDUIWebStyleHost(defaultRegistry, true),
    { wrapper: WebStylesProvider },
  );
  for (const [props, token, expected] of [
    [{}, "disabled:opacity-50", "unsupported"],
    [{}, "focus:opacity-50", "conditional"],
    [{ inert: true }, "focus-within:opacity-50", "unsupported"],
    [{ as: "button", disabled: true }, "focus:opacity-50", "unsupported"],
  ] as const) {
    const n = { ...node(props), style: { source: token } };
    expect(issues(n, result.current)[0]?.code).toBe("dot-web-host-" + expected);
  }
});

it.each([true, false])(
  "retains clears and composed Section declarations with provider=%s",
  (provider) => {
    const { result } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, true),
      { wrapper: provider ? WebStylesProvider : React.Fragment },
    );
    for (const style of [
      { padding: null },
      { padding: "" },
      { paddingTop: null },
    ])
      expect(issues(node({ style }), result.current)[0]?.code).toBe(
        "dot-web-host-conditional",
      );
    const source =
      "from-red-500 to-blue-500 md:bg-gradient-to-r md:bg-blue-500 md:border-t-red-500 md:duration-500 md:gap-x-8 md:opacity-50";
    for (const [style, overridden] of [
      [{}, false],
      [
        {
          transition: "opacity 100ms linear",
          backgroundImage: "none",
          borderBottomColor: "lime",
          gridColumnGap: "7px",
        },
        true,
      ],
    ] as const) {
      const n = { ...node({ style }), style: { source } };
      const actual = issues(n, result.current);
      for (const token of [
        "md:bg-gradient-to-r",
        "md:duration-500",
        "md:gap-x-8",
      ])
        expect(actual.find((i) => i.tokens?.includes(token))?.code, token).toBe(
          overridden ? "dot-web-host-conditional" : "dot-web-host-supported",
        );
      for (const token of [
        "md:bg-blue-500",
        "md:border-t-red-500",
        "md:opacity-50",
      ])
        expect(actual.find((i) => i.tokens?.includes(token))?.code, token).toBe(
          "dot-web-host-supported",
        );
    }
  },
);
it.each([
  ["horizontal-tb", false],
  ["vertical-rl", true],
] as const)(
  "projects Section logical padding on %s axes",
  (writingMode, overlap) => {
    const { result } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, true),
      { wrapper: WebStylesProvider },
    );
    const n = {
      ...node({
        style: { paddingInline: "3px", writingMode, direction: "ltr" },
      }),
      style: { source: "md:pt-4" },
    };
    expect(issues(n, result.current)[0]?.code).toBe(
      overlap ? "dot-web-host-conditional" : "dot-web-host-supported",
    );
  },
);
it("keeps passthrough class names separate from Section's compiled host", () => {
  const { result } = renderHook(
    () => useSDUIWebStyleHost(defaultRegistry, true),
    { wrapper: WebStylesProvider },
  );
  const n = { ...node(), style: { source: "group py-16 md:py-24" } };
  expect(
    issues(n, result.current).find((i) => i.tokens?.includes("md:py-24"))?.code,
  ).toBe("dot-web-host-supported");
});

it("keeps child and pseudo-element capability separate from root inline ownership", () => {
  const { result } = renderHook(
    () => useSDUIWebStyleHost(defaultRegistry, true),
    { wrapper: WebStylesProvider },
  );
  for (const [source, style] of [
    ["md:divide-y-4", { borderTopWidth: 7 }],
    ["before:opacity-50", { opacity: 0.8 }],
  ] as const) {
    const n = {
      ...node({ style }),
      style: { source },
      children: [
        { id: "one", type: "Box", children: "a" },
        { id: "two", type: "Box", children: "b" },
      ],
    };
    expect(issues(n, result.current)[0]?.code).toBe("dot-web-host-supported");
  }
});
it.each([true, false])(
  "does not promote unsupported inline tokens via explicit owners: provider=%s",
  (provider) => {
    const { result } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, true),
      { wrapper: provider ? WebStylesProvider : React.Fragment },
    );
    for (const style of [{}, { paddingTop: 11, paddingBottom: 13 }]) {
      const n = { ...node({ style }), style: { source: "py-16 md:!py-24" } };
      expect(result.current(n, n.style.source)?.mode).toBe("inline");
      expect(
        issues(n, result.current).find((i) => i.tokens?.includes("md:!py-24"))
          ?.code,
      ).toBe("dot-web-host-unsupported");
    }
  },
);
