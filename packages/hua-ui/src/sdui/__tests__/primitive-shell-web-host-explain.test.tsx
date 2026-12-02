import React from "react";
import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { WebStylesProvider } from "../../components/WebStylesProvider";
import { defaultRegistry, useSDUIWebStyleHost } from "../registry";
import { explainSDUITree } from "../manifest";
import type { SDUINodeV1 } from "../types";
afterEach(cleanup);
const node = (
  type: string,
  props: SDUINodeV1["props"] = {},
  source = "p-4 md:p-8 opacity-80 hover:opacity-50",
): SDUINodeV1 => ({ id: type, type, props, style: { source } });
const codes = (n: SDUINodeV1, r: ReturnType<typeof useSDUIWebStyleHost>) =>
  Object.fromEntries(
    explainSDUITree(n, {
      targets: ["web"],
      resolveWebStyleHost: r,
    }).root.issues.flatMap((i) => (i.tokens ?? []).map((t) => [t, i.code])),
  );
it.each([true, false])(
  "shares PrimitiveBox support and explicit ownership with provider=%s",
  (provider) => {
    const { result } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, true),
      { wrapper: provider ? WebStylesProvider : React.Fragment },
    );
    const r = result.current;
    for (const type of ["Header", "Spacer"]) {
      const n = node(type);
      expect(r(n, n.style!.source)).toMatchObject({
        host: "Box",
        mode: provider ? "css" : "inline",
      });
      expect(codes(n, r)).toMatchObject({
        "md:p-8": "dot-web-host-supported",
        "hover:opacity-50": provider
          ? "dot-web-host-supported"
          : "dot-web-host-unsupported",
      });
    }
    expect(codes(node("Header", { style: { padding: 19 } }), r)["md:p-8"]).toBe(
      "dot-web-host-conditional",
    );
    expect(
      codes(node("Header", { style: { paddingLeft: 19 } }, "py-4 md:py-8"), r)[
        "md:py-8"
      ],
    ).toBe("dot-web-host-supported");
    expect(
      codes(
        node("Spacer", {
          size: 23,
          style: { padding: 19 },
          inert: true,
          classDot: "{{ ignored }}",
        }),
        r,
      )["md:p-8"],
    ).toBe("dot-web-host-supported");
    expect(codes(node("Spacer", { size: 23 }, "w-4 md:w-8"), r)["md:w-8"]).toBe(
      "dot-web-host-conditional",
    );
    expect(r(node("Spacer", { size: "{{ size }}" }), "md:w-8")).toBeUndefined();
  },
);
it("uses exact identity, actual attributes and stylesheet authority", () => {
  const { result } = renderHook(
    () => useSDUIWebStyleHost(defaultRegistry, true),
    { wrapper: WebStylesProvider },
  );
  const r = result.current;
  expect(r(node("Header"), "md:p-8")).toMatchObject({ tag: "header" });
  expect(
    r(node("Spacer", { as: "button", inert: true }), "md:p-8"),
  ).toMatchObject({ tag: "div", interaction: { inert: "absent" } });
  expect(codes(node("Header", { inert: true }), r)["hover:opacity-50"]).toBe(
    "dot-web-host-unsupported",
  );
  const n = node("Header", { style: { minHeight: null } }, "md:min-h-16");
  n.constraints = { minTapTarget: 44 };
  expect(codes(n, r)["md:min-h-16"]).toBe("dot-web-host-conditional");
  for (const type of ["Header", "Spacer"]) {
    const custom = renderHook(
      () =>
        useSDUIWebStyleHost({ ...defaultRegistry, [type]: () => null }, true),
      { wrapper: WebStylesProvider },
    );
    expect(custom.result.current(node(type), "md:p-8")).toBeUndefined();
    const absent = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, false),
      { wrapper: WebStylesProvider },
    );
    expect(absent.result.current(node(type), "md:p-8")).toBeUndefined();
  }
});
it("preserves raw mode selection and child/pseudo contribution boundaries", () => {
  const { result } = renderHook(
    () => useSDUIWebStyleHost(defaultRegistry, true),
    { wrapper: WebStylesProvider },
  );
  const r = result.current;
  expect(
    r(node("Header", { style: { padding: null } }), "md:p-8"),
  ).toMatchObject({ mode: "inline" });
  expect(r(node("Header", { style: "{{ style }}" }), "md:p-8")).toBeUndefined();
  expect(
    r(node("Header", { style: { color: "{{ color }}" } }), "md:p-8"),
  ).toBeUndefined();
  const c = codes(
    node(
      "Header",
      { style: { opacity: 0.8 } },
      "before:opacity-50 md:divide-y-4",
    ),
    r,
  );
  expect(c["before:opacity-50"]).toBe("dot-web-host-supported");
  expect(c["md:divide-y-4"]).toBe("dot-web-host-conditional");
});

it("distinguishes empty Spacer from Header child and pseudo targets", () => {
  const { result } = renderHook(
    () => useSDUIWebStyleHost(defaultRegistry, true),
    { wrapper: WebStylesProvider },
  );
  const r = result.current;
  for (const type of ["Header", "Spacer"]) {
    const c = codes(
      node(
        type,
        {},
        "md:divide-y-4 before:opacity-50 placeholder:text-red-500 before:divide-y-4",
      ),
      r,
    );
    expect(c["md:divide-y-4"]).toBe(
      type === "Header"
        ? "dot-web-host-conditional"
        : "dot-web-host-unsupported",
    );
    expect(c["before:opacity-50"]).toBe("dot-web-host-supported");
    expect(c["placeholder:text-red-500"]).toBe("dot-web-host-unsupported");
    expect(c["before:divide-y-4"]).toBe("dot-web-host-unsupported");
  }
});

it("inherits Header inert independently of style mode and ignored Spacer props", () => {
  const { result } = renderHook(
    () => useSDUIWebStyleHost(defaultRegistry, true),
    { wrapper: WebStylesProvider },
  );
  const child = node(
    "Spacer",
    { inert: false },
    "opacity-80 hover:opacity-50 p-4 md:p-8",
  );
  for (const style of [undefined, { color: "{{ ink }}" }, "{{ style }}"]) {
    for (const inert of [false, true, "{{ inert }}"]) {
      const parent = {
        ...node("Header", { inert, style }, ""),
        children: [child],
      };
      const explained = explainSDUITree(parent, {
        targets: ["web"],
        resolveWebStyleHost: result.current,
      });
      const issues = Object.fromEntries(
        explained.root.children[0].issues.flatMap((i) =>
          (i.tokens ?? []).map((t) => [t, i.code]),
        ),
      );
      expect(issues["hover:opacity-50"]).toBe(
        inert === true
          ? "dot-web-host-unsupported"
          : inert === false
            ? "dot-web-host-supported"
            : "dot-web-host-conditional",
      );
      expect(issues["md:p-8"]).toBe("dot-web-host-supported");
    }
  }
  const opaque = { ...node("Opaque", {}, ""), children: [child] };
  const parent = { ...node("Header", { inert: true }, ""), children: [opaque] };
  const exp = explainSDUITree(parent, {
    targets: ["web"],
    resolveWebStyleHost: result.current,
  });
  expect(
    exp.root.children[0].children[0].issues.find((i) =>
      i.tokens?.includes("hover:opacity-50"),
    )?.code,
  ).toBe("dot-web-host-conditional");
  const custom = renderHook(
    () => useSDUIWebStyleHost({ ...defaultRegistry, Header: () => null }, true),
    { wrapper: WebStylesProvider },
  );
  expect(
    custom.result.current.resolveInteractionHost?.(parent),
  ).toBeUndefined();
});
it.each([true, false])(
  "counts React CSS declarations without losing inline clears, provider=%s",
  (provider) => {
    const { result } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, true),
      { wrapper: provider ? WebStylesProvider : React.Fragment },
    );
    for (const value of [false, true, 0, 19]) {
      const n = node("Header", { style: { padding: value } }, "p-4 md:p-8");
      expect(codes(n, result.current)["md:p-8"]).toBe(
        provider && typeof value === "boolean"
          ? "dot-web-host-supported"
          : "dot-web-host-conditional",
      );
    }
  },
);
