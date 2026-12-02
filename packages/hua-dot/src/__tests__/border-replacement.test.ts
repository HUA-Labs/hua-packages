import { afterEach, describe, expect, it } from "vitest";
import { createDotConfig, dot, dotMap } from "../index";

afterEach(() => createDotConfig());

const families = [
  ["border-2 border-l-4 border-8", "borderWidth", "8px", 8],
  [
    "border-[#ef4444] border-l-[#3b82f6] border-[#22c55e]",
    "borderColor",
    "#22c55e",
    "#22c55e",
  ],
  ["rounded rounded-tl-lg rounded-2xl", "borderRadius", "16px", 16],
] as const;

describe("physical border shorthand replacement", () => {
  it.each(families)(
    "replaces prior directional values: %s",
    (input, key, web, native) => {
      expect(dot(input)).toEqual({ [key]: web });
      expect(dot(input, { target: "native" })).toEqual({ [key]: native });
      expect(dotMap(input).base).toEqual({ [key]: web });
    },
  );

  it.each([
    ["border-l-4 border-2", { borderWidth: "2px" }],
    ["border-l-[#3b82f6] border-[#22c55e]", { borderColor: "#22c55e" }],
    ["rounded-tl-lg rounded-2xl", { borderRadius: "16px" }],
  ])(
    "removes preceding members even without an earlier shorthand: %s",
    (input, expected) => {
      expect(dot(input)).toEqual(expected);
    },
  );

  it.each([
    ["border-8 border-l-4", { borderWidth: "8px", borderLeftWidth: "4px" }],
    [
      "border-[#22c55e] border-l-[#3b82f6]",
      { borderColor: "#22c55e", borderLeftColor: "#3b82f6" },
    ],
    [
      "rounded-2xl rounded-tl-lg",
      { borderRadius: "16px", borderTopLeftRadius: "8px" },
    ],
  ])("preserves following directional overrides: %s", (input, expected) => {
    expect(dot(input)).toEqual(expected);
  });

  it.each([
    ["border-2 border-l-4 md:border-8", { borderWidth: "8px" }],
    [
      "border-[#ef4444] border-l-[#3b82f6] md:border-[#22c55e]",
      { borderColor: "#22c55e" },
    ],
    ["rounded rounded-tl-lg md:rounded-2xl", { borderRadius: "16px" }],
  ])("replaces at a selected responsive layer: %s", (input, expected) => {
    expect(dot(input, { breakpoint: "md" })).toEqual(expected);
    expect(dotMap(input, { breakpoint: "md" }).base).toEqual(expected);
  });

  it("uses the same rule inside state/dark layers without clearing another family", () => {
    expect(
      dotMap("hover:border-2 hover:border-l-4 md:hover:border-8", {
        breakpoint: "md",
      }).hover,
    ).toEqual({ borderWidth: "8px" });
    expect(
      dot("border-[#ef4444] border-l-[#3b82f6] dark:border-[#22c55e]", {
        dark: true,
      }),
    ).toEqual({ borderColor: "#22c55e" });
    expect(
      dot(
        "border-2 border-l-4 border-[#ef4444] border-l-[#3b82f6] border-[#22c55e]",
      ),
    ).toEqual({
      borderWidth: "2px",
      borderLeftWidth: "4px",
      borderColor: "#22c55e",
    });
  });

  it("retains cache identity and the existing transform cascade policy", () => {
    const first = dot("rounded rounded-tl-lg rounded-2xl");
    expect(dot("rounded rounded-tl-lg rounded-2xl")).toBe(first);
    expect(first).toEqual({ borderRadius: "16px" });
    expect(dot("rotate-6 rotate-12").transform).toBe(
      "rotate(6deg) rotate(12deg)",
    );
    expect(dot("rotate-6 md:rotate-12", { breakpoint: "md" }).transform).toBe(
      "rotate(12deg)",
    );
  });
});
