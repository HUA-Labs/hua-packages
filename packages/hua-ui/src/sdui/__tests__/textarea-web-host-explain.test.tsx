import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { WebStylesProvider } from "../../components/WebStylesProvider";
import { explainSDUITree } from "../manifest";
import { defaultRegistry, useSDUIWebStyleHost } from "../registry";
import type { SDUINodeV1 } from "../types";

describe.each(["Textarea", "Input"])("native %s host", (type) => {
  const source = "p-2 md:p-8";
  const field: SDUINodeV1 = {
    id: "input-message",
    type,
    style: { source },
    props: type === "Textarea" ? { rows: 4 } : { type: "email" },
  };

  it.each([true, false])(
    "explains textarea padding and its explicit override (provider=%s)",
    (provider) => {
      const { result } = renderHook(
        () => useSDUIWebStyleHost(defaultRegistry, true),
        { wrapper: provider ? WebStylesProvider : undefined },
      );
      for (const [style, cssResult] of [
        [undefined, "supported"],
        [{ padding: false }, "supported"],
        [{ padding: true }, "supported"],
        [{ padding: 19 }, "conditional"],
        [{ paddingLeft: 0 }, "conditional"],
        [{ color: "red" }, "supported"],
      ] as const) {
        const node = { ...field, props: { ...field.props, style } };
        const issue = explainSDUITree(node, {
          targets: ["web"],
          resolveWebStyleHost: result.current,
        }).root.issues;
        const expected = provider ? cssResult : "unsupported";
        expect(issue).toMatchObject([
          {
            code: "dot-web-host-" + expected,
            tokens: ["md:p-8"],
            path: "root.style",
          },
        ]);
      }
    },
  );

  it("distinguishes the textarea from selectors for its element children", () => {
    const { result } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, true),
      { wrapper: WebStylesProvider },
    );
    const node = { ...field, style: { source: "md:divide-y-4 md:p-8" } };
    expect(
      explainSDUITree(node, {
        targets: ["web"],
        resolveWebStyleHost: result.current,
      }).root.issues,
    ).toMatchObject([
      { tokens: ["md:divide-y-4"], code: "dot-web-host-unsupported" },
      { tokens: ["md:p-8"], code: "dot-web-host-supported" },
    ]);
  });

  it("only identifies known registry, stylesheet and style inputs", () => {
    const { result } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, true),
      { wrapper: WebStylesProvider },
    );
    for (const style of [
      "{{style}}",
      { padding: "{{gap}}" },
      { padding: "revert-layer" },
    ]) {
      expect(
        result.current({ ...field, props: { style } }, source),
      ).toBeUndefined();
    }
    expect(result.current(field, "p-{{base}} md:p-8")).toBeUndefined();
    expect(result.current(field, "!p-2 md:p-8")?.mode).toBe("inline");
    const { result: unknown } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, false),
      { wrapper: WebStylesProvider },
    );
    expect(unknown.current(field, source)).toBeUndefined();
    const { result: custom } = renderHook(
      () =>
        useSDUIWebStyleHost({ ...defaultRegistry, [type]: () => null }, true),
      { wrapper: WebStylesProvider },
    );
    expect(custom.current(field, source)).toBeUndefined();
  });
});
