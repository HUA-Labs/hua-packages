import { renderHook } from "@testing-library/react";
import { expect, it } from "vitest";
import { WebStylesProvider } from "../../components/WebStylesProvider";
import { explainSDUITree } from "../manifest";
import { defaultRegistry, useSDUIWebStyleHost } from "../registry";

const source = "w-full md:w-40";
const node = { id: "submit-btn", type: "Button", style: { source } };

it.each([true, false])(
  "explains responsive Dot on the native Button (provider=%s)",
  (provider) => {
    const { result } = renderHook(
      () => useSDUIWebStyleHost(defaultRegistry, provider),
      {
        wrapper: provider ? WebStylesProvider : undefined,
      },
    );
    expect(
      explainSDUITree(node, {
        targets: ["web"],
        resolveWebStyleHost: result.current,
      }).root.issues,
    ).toMatchObject([
      {
        code: "dot-web-host-unsupported",
        tokens: ["md:w-40"],
        path: "root.style",
      },
    ]);
    expect(result.current(node, "w-full")).toBeUndefined();
    expect(result.current(node, "md:w-{{size}}")).toBeUndefined();
    for (const props of [{ href: "/contact" }, { asChild: true }]) {
      expect(result.current({ ...node, props }, source)).toBeUndefined();
    }
  },
);

it("leaves a replacement Button's responsive behavior to its host", () => {
  const { result } = renderHook(() =>
    useSDUIWebStyleHost({ ...defaultRegistry, Button: () => null }, true),
  );
  expect(result.current(node, source)).toBeUndefined();
});
