import { renderHook } from "@testing-library/react";
import { expect, it } from "vitest";
import { WebStylesProvider } from "../../components/WebStylesProvider";
import { explainSDUITree } from "../manifest";
import { defaultRegistry, useSDUIWebStyleHost } from "../registry";
import type { SDUINodeV1 } from "../types";

const source = "p-6 md:p-10";
const card: SDUINodeV1 = {
  id: "contact-form",
  type: "Card",
  style: { source },
};
const inspect = (resolve, node = card) =>
  explainSDUITree(node, { targets: ["web"], resolveWebStyleHost: resolve }).root
    .issues;

it.each([true, false])(
  "matches Card's mode and caller ownership (provider=%s)",
  (provider) => {
    const { result } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, true),
      {
        wrapper: provider ? WebStylesProvider : undefined,
      },
    );
    for (const [props, expected] of [
      [{}, "supported"],
      [{ style: { padding: 19 } }, "conditional"],
      [{ style: { paddingLeft: 0 } }, "conditional"],
      [{ style: { color: "red" } }, "supported"],
      [{ style: { padding: false } }, "supported"],
      [{ animated: true }, "unsupported"],
      [{ classDot: "rounded" }, "unsupported"],
      [{ style: { color: "revert-layer" } }, "unsupported"],
      [{ style: { padding: null } }, "unsupported"],
    ] as const) {
      const node = { ...card, props };
      expect(inspect(result.current, node)).toMatchObject([
        {
          tokens: ["md:p-10"],
          code: "dot-web-host-" + (provider ? expected : "unsupported"),
        },
      ]);
    }
  },
);

it("preserves selector target and actual div interaction boundaries", () => {
  const { result } = renderHook(
    () => useSDUIWebStyleHost(defaultRegistry, true),
    { wrapper: WebStylesProvider },
  );
  const node = {
    ...card,
    props: { style: { opacity: 0.8, borderTopWidth: 7 } },
    style: {
      source:
        "md:divide-y-4 before:opacity-50 disabled:opacity-50 focus:opacity-50 hover:opacity-50",
    },
  };
  expect(inspect(result.current, node)).toMatchObject([
    { tokens: ["md:divide-y-4"], code: "dot-web-host-supported" },
    { tokens: ["before:opacity-50"], code: "dot-web-host-supported" },
    { tokens: ["disabled:opacity-50"], code: "dot-web-host-unsupported" },
    { tokens: ["focus:opacity-50"], code: "dot-web-host-conditional" },
    { tokens: ["hover:opacity-50"], code: "dot-web-host-conditional" },
  ]);
  expect(
    inspect(result.current, {
      ...card,
      props: { inert: true },
      style: { source: "hover:opacity-50" },
    }),
  ).toMatchObject([{ code: "dot-web-host-unsupported" }]);
});

it("uses final renderer constraints without classifying unknown/custom hosts", () => {
  const { result } = renderHook(
    () => useSDUIWebStyleHost(defaultRegistry, true),
    { wrapper: WebStylesProvider },
  );
  for (const props of [
    { style: "{{style}}" },
    { style: { padding: "{{padding}}" } },
    { animated: "{{animated}}" },
    { classDot: "{{classes}}" },
  ])
    expect(result.current({ ...card, props }, source)).toBeUndefined();
  expect(result.current(card, "p-{{padding}} md:p-10")).toBeUndefined();
  const constrained = {
    ...card,
    constraints: { minTapTarget: 44 },
    props: { style: { minHeight: null } },
    style: { source: "min-h-4 md:min-h-16" },
  };
  expect(inspect(result.current, constrained)).toMatchObject([
    { code: "dot-web-host-conditional" },
  ]);
  const { result: unknown } = renderHook(
    () => useSDUIWebStyleHost(defaultRegistry, false),
    { wrapper: WebStylesProvider },
  );
  expect(unknown.current(card, source)).toBeUndefined();
  const { result: custom } = renderHook(
    () => useSDUIWebStyleHost({ ...defaultRegistry, Card: () => null }, true),
    { wrapper: WebStylesProvider },
  );
  expect(custom.current(card, source)).toBeUndefined();
});

it("rejects only Card's own placeholder pseudo, preserving valid targets", () => {
  const { result } = renderHook(
    () => useSDUIWebStyleHost(defaultRegistry, true),
    { wrapper: WebStylesProvider },
  );
  const node = {
    ...card,
    props: { style: { opacity: 0.8 } },
    style: {
      source:
        "p-6 md:p-10 placeholder:text-[#010203] before:opacity-50 after:opacity-50 md:divide-y-4",
    },
  };
  expect(inspect(result.current, node)).toMatchObject([
    { tokens: ["md:p-10"], code: "dot-web-host-supported" },
    {
      tokens: ["placeholder:text-[#010203]"],
      code: "dot-web-host-unsupported",
    },
    { tokens: ["before:opacity-50"], code: "dot-web-host-supported" },
    { tokens: ["after:opacity-50"], code: "dot-web-host-supported" },
    { tokens: ["md:divide-y-4"], code: "dot-web-host-supported" },
  ]);
});

it("checks host applicability before descendant classification or state conditions", () => {
  const { result } = renderHook(
    () => useSDUIWebStyleHost(defaultRegistry, true),
    { wrapper: WebStylesProvider },
  );
  for (const source of [
    "placeholder:text-[#010203]",
    "focus:placeholder:text-[#010203]",
    "placeholder:divide-y-4",
  ]) {
    const node = {
      ...card,
      props: { tabIndex: 0, style: { color: "red", borderTopWidth: 7 } },
      style: { source },
    };
    expect(inspect(result.current, node)).toMatchObject([
      { tokens: [source], code: "dot-web-host-unsupported" },
    ]);
  }
  const node = {
    ...card,
    props: { tabIndex: 0 },
    style: { source: "focus:text-[#010203] md:divide-y-4" },
  };
  expect(inspect(result.current, node)).toMatchObject([
    { tokens: ["focus:text-[#010203]"], code: "dot-web-host-conditional" },
    { tokens: ["md:divide-y-4"], code: "dot-web-host-supported" },
  ]);
});
