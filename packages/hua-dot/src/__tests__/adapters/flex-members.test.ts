import { describe, it, expect } from "vitest";
import { adaptNative } from "../../adapters/native";
import { dot, dotMap } from "../../native";

describe("native CSS flex member preservation", () => {
  it.each([
    ["flex-auto", 1, 1, "auto"],
    ["flex-initial", 0, 1, "auto"],
    ["flex-1", 1, 1, "0%"],
    ["flex-none", 0, 0, "auto"],
  ])("preserves all members of %s", (input, grow, shrink, basis) => {
    expect(dot(input as string)).toEqual({
      flexGrow: grow,
      flexShrink: shrink,
      flexBasis: basis,
    });
  });
  it.each([
    ["2 0 40px", 2, 0, 40],
    ["1 2 .5rem", 1, 2, 10],
    ["0 1 25%", 0, 1, "25%"],
    ["+1e0 2 0", 1, 2, 0],
  ])("preserves direct three-member %s", (flex, grow, shrink, basis) => {
    expect(adaptNative({ flex: flex as string }, { remBase: 20 })).toEqual({
      flexGrow: grow,
      flexShrink: shrink,
      flexBasis: basis,
    });
  });
  it("resets preceding basis and respects following longhands", () => {
    expect(adaptNative({ flexBasis: "40px", flex: "none" })).toEqual({
      flexBasis: "auto",
      flexGrow: 0,
      flexShrink: 0,
    });
    expect(
      adaptNative({ flex: "1 1 auto", flexBasis: "40px", flexShrink: "0" }),
    ).toEqual({ flexBasis: 40, flexGrow: 1, flexShrink: 0 });
  });
  it("keeps state shorthand overrides complete", () => {
    expect(dotMap("flex-auto hover:flex-initial")).toEqual({
      base: { flexGrow: 1, flexShrink: 1, flexBasis: "auto" },
      hover: { flexGrow: 0, flexShrink: 1, flexBasis: "auto" },
    });
  });
  it.each(["1 1 calc(20px + 1px)", "1 1 content", "1 -1 20px", "1 1 1e999px"])(
    "omits unresolved compound %s instead of its prefix",
    (flex) => {
      expect(adaptNative({ flex })).toEqual({});
    },
  );
  it("keeps the existing one-number native shorthand", () => {
    expect(adaptNative({ flex: "2" })).toEqual({ flex: 2 });
  });
  it("preserves unsupported single-value fallback without inherited keywords", () => {
    for (const flex of ["constructor", "__proto__", "toString"])
      expect(adaptNative({ flex })).toEqual({ flex: 0 });
  });
});
