import { renderHook } from "@testing-library/react";
import { expect, it } from "vitest";
import { WebStylesProvider } from "../../components/WebStylesProvider";
import { explainSDUITree } from "../manifest";
import { defaultRegistry, useSDUIWebStyleHost } from "../registry";
import type { SDUINodeV1 } from "../types";

const slots = [
  "CardHeader",
  "CardTitle",
  "CardDescription",
  "CardContent",
  "CardFooter",
] as const;
const inspect = (resolve, node: SDUINodeV1) =>
  explainSDUITree(node, { targets: ["web"], resolveWebStyleHost: resolve }).root
    .issues;

it.each(slots)(
  "%s shares Card style ownership without the root animation flag",
  (type) => {
    const { result } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, true),
      { wrapper: WebStylesProvider },
    );
    for (const [props, expected] of [
      [{}, "supported"],
      [{ animated: true }, "supported"],
      [{ style: { padding: 19 } }, "conditional"],
      [{ style: { color: "red" } }, "supported"],
      [{ style: { color: "revert-layer" } }, "unsupported"],
      [{ style: { padding: null } }, "unsupported"],
      [{ classDot: "p-2" }, "unsupported"],
    ] as const) {
      const node = { id: type, type, props, style: { source: "p-4 md:p-8" } };
      expect(inspect(result.current, node)).toMatchObject([
        { code: "dot-web-host-" + expected },
      ]);
    }
    const node = {
      id: type,
      type,
      style: { source: "p-4 md:p-8" },
      props: { style: { minHeight: null } },
      constraints: { minTapTarget: 44 },
    };
    expect(inspect(result.current, node)).toMatchObject([
      { code: "dot-web-host-supported" },
    ]);
    for (const props of [
      { style: "{{style}}" },
      { style: { padding: "{{padding}}" } },
    ]) {
      expect(
        result.current(
          { ...node, constraints: undefined, props },
          "p-4 md:p-8",
        ),
      ).toBeUndefined();
    }
  },
);
it.each(slots)(
  "%s preserves actual selector targets and native host conditions",
  (type) => {
    const { result } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, true),
      { wrapper: WebStylesProvider },
    );
    const node: SDUINodeV1 = {
      id: type,
      type,
      props: { tabIndex: 0, style: { opacity: 0.8 } },
      style: {
        source:
          "focus:placeholder:text-red-500 placeholder:divide-y-4 md:divide-y-4 before:opacity-50 after:opacity-50 disabled:opacity-50 focus:opacity-50",
      },
    };
    expect(inspect(result.current, node).map((x) => x.code)).toEqual([
      "dot-web-host-unsupported",
      "dot-web-host-unsupported",
      "dot-web-host-supported",
      "dot-web-host-supported",
      "dot-web-host-supported",
      "dot-web-host-unsupported",
      "dot-web-host-conditional",
    ]);
    expect(
      inspect(result.current, {
        ...node,
        props: { inert: true },
        style: { source: "focus:opacity-50 hover:opacity-50" },
      }).every((x) => x.code === "dot-web-host-unsupported"),
    ).toBe(true);
  },
);
it.each(slots)(
  "%s keeps no-provider, absent stylesheet and custom identity boundaries",
  (type) => {
    const node: SDUINodeV1 = {
      id: type,
      type,
      style: { source: "p-4 md:p-8" },
    };
    const plain = renderHook(() => useSDUIWebStyleHost(defaultRegistry, true));
    expect(inspect(plain.result.current, node)).toMatchObject([
      { code: "dot-web-host-unsupported" },
    ]);
    const missing = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, false),
      { wrapper: WebStylesProvider },
    );
    expect(missing.result.current(node, "p-4 md:p-8")).toBeUndefined();
    const custom = renderHook(
      () =>
        useSDUIWebStyleHost({ ...defaultRegistry, [type]: () => null }, true),
      { wrapper: WebStylesProvider },
    );
    expect(custom.result.current(node, "p-4 md:p-8")).toBeUndefined();
  },
);

it("rejects pseudo-rooted DOM children but preserves child and pseudo declarations", () => {
  const { result } = renderHook(
    () => useSDUIWebStyleHost(defaultRegistry, true),
    { wrapper: WebStylesProvider },
  );
  for (const type of slots) {
    const node: SDUINodeV1 = {
      id: type,
      type,
      style: {
        source:
          "before:divide-y-4 after:divide-y-4 md:divide-y-4 before:opacity-50 after:opacity-50",
      },
    };
    expect(inspect(result.current, node).map((x) => x.code)).toEqual([
      "dot-web-host-unsupported",
      "dot-web-host-unsupported",
      "dot-web-host-supported",
      "dot-web-host-supported",
      "dot-web-host-supported",
    ]);
  }
});

it("carries verified Card ancestry, without treating opaque adapters or bindings as proof", () => {
  const { result } = renderHook(
    () => useSDUIWebStyleHost(defaultRegistry, true),
    { wrapper: WebStylesProvider },
  );
  const title: SDUINodeV1 = {
    id: "title",
    type: "CardTitle",
    props: { inert: false },
    style: { source: "opacity-80 hover:opacity-50 md:p-8" },
    children: "title",
  };
  const header: SDUINodeV1 = {
    id: "header",
    type: "CardHeader",
    children: [title],
  };
  function codes(node, resolver = result.current) {
    return explainSDUITree(node, {
      targets: ["web"],
      resolveWebStyleHost: resolver,
    }).root.children[0].issues.map((x) => x.code);
  }
  for (const style of [undefined, { color: "revert-layer" }]) {
    expect(codes({ ...header, props: { inert: true, style } })).toEqual([
      "dot-web-host-unsupported",
      "dot-web-host-supported",
    ]);
  }
  expect(codes({ ...header, props: { inert: false } })).toEqual([
    "dot-web-host-supported",
    "dot-web-host-supported",
  ]);
  expect(codes({ ...header, props: { inert: "{{inactive}}" } })).toEqual([
    "dot-web-host-conditional",
    "dot-web-host-supported",
  ]);
  const tree: SDUINodeV1 = {
    ...header,
    props: { inert: true },
    children: [{ id: "opaque", type: "CardContent", children: [title] }],
  };
  const custom = renderHook(
    () =>
      useSDUIWebStyleHost(
        { ...defaultRegistry, CardContent: () => null },
        true,
      ),
    { wrapper: WebStylesProvider },
  );
  const exp = explainSDUITree(tree, {
    targets: ["web"],
    resolveWebStyleHost: custom.result.current,
  });
  expect(exp.root.children[0].children[0].issues.map((x) => x.code)).toEqual([
    "dot-web-host-conditional",
    "dot-web-host-supported",
  ]);
});

it("keeps literal Card ancestry when style mode is unresolved", () => {
  const { result } = renderHook(
    () => useSDUIWebStyleHost(defaultRegistry, true),
    { wrapper: WebStylesProvider },
  );
  const child: SDUINodeV1 = {
    id: "title",
    type: "CardTitle",
    style: { source: "opacity-80 hover:opacity-50" },
  };
  for (const props of [
    { style: { color: "{{ ink }}" } },
    { style: "{{ parentStyle }}" },
    { classDot: "{{ legacy }}" },
  ]) {
    for (const inert of [true, false, "{{ inactive }}"]) {
      const parent: SDUINodeV1 = {
        id: "header",
        type: "CardHeader",
        props: { ...props, inert },
        style: { source: "p-4 hover:opacity-50" },
        children: [child],
      };
      expect(result.current(parent, "p-4 hover:opacity-50")).toBeUndefined();
      expect(result.current.resolveInteractionHost?.(parent)).toEqual({
        family: "Card",
        inert:
          inert === true ? "present" : inert === false ? "absent" : undefined,
      });
      const explain = explainSDUITree(parent, {
        targets: ["web"],
        resolveWebStyleHost: result.current,
      });
      expect(explain.root.issues).toMatchObject([
        { code: "css-only-prefix-misuse" },
      ]);
      expect(explain.root.children[0].issues).toMatchObject([
        {
          code:
            "dot-web-host-" +
            (inert === true
              ? "unsupported"
              : inert === false
                ? "supported"
                : "conditional"),
        },
      ]);
    }
  }
  const missing = renderHook(
    () => useSDUIWebStyleHost(defaultRegistry, false),
    { wrapper: WebStylesProvider },
  );
  expect(
    missing.result.current.resolveInteractionHost?.({
      id: "header",
      type: "CardHeader",
      props: { inert: true },
    }),
  ).toEqual({ family: "Card", inert: "present" });
  const custom = renderHook(
    () =>
      useSDUIWebStyleHost({ ...defaultRegistry, CardHeader: () => null }, true),
    { wrapper: WebStylesProvider },
  );
  expect(
    custom.result.current.resolveInteractionHost?.({
      id: "header",
      type: "CardHeader",
      props: { inert: true },
    }),
  ).toBeUndefined();
});
