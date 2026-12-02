import { afterEach, describe, expect, it } from "vitest";
import { adaptNative, createDotConfig, dot } from "../../index";
import { dot as nativeDot } from "../../native";
import { resolveToIR, toIR } from "../../codegen";
afterEach(() => createDotConfig());
describe("absolute gap axes", () => {
  it.each([
    ["10px 20px", 10, 20],
    [".5REM 2em", 10, 40],
    ["8px 0", 8, 0],
  ] as const)(
    "preserves configured row and column for %s",
    (value, rowGap, columnGap) => {
      createDotConfig({ remBase: 20, theme: { spacing: { policy: value } } });
      expect(dot("gap-policy")).toEqual({ gap: value });
      expect(nativeDot("gap-policy")).toEqual({ rowGap, columnGap });
      expect(
        resolveToIR([{ name: "sample", input: "gap-policy" }], {
          remBase: 20,
        })[0].layout,
      ).toEqual({ rowGap, columnGap });
    },
  );
  it.each([
    ["gap-y-4 gap-policy", 10, 20],
    ["gap-policy gap-x-4", 10, 16],
  ] as const)("preserves object order for %s", (input, rowGap, columnGap) => {
    createDotConfig({ theme: { spacing: { policy: "10px 20px" } } });
    expect(nativeDot(input)).toEqual({ rowGap, columnGap });
    expect(resolveToIR([{ name: "sample", input }])[0].layout).toEqual({
      rowGap,
      columnGap,
    });
  });
  it("keeps scalar shape and handles stripped important", () => {
    expect(nativeDot("gap-4")).toEqual({ gap: 16 });
    expect(resolveToIR([{ name: "sample", input: "gap-4" }])[0].layout).toEqual(
      { gap: 16 },
    );
    expect(
      adaptNative({ gap: " 1rem 2rem !important" }, { remBase: 20 }),
    ).toEqual({ rowGap: 20, columnGap: 40 });
    expect(
      toIR("sample", "raw", { gap: "1rem 2rem !important" }, { remBase: 20 })
        .layout,
    ).toEqual({ rowGap: 20, columnGap: 40 });
  });
  it.each([
    "10px 20%",
    "normal 20px",
    "calc(10px + 1px) 20px",
    "1px -2px",
    "1px 2px 3px",
    "1px 1e999px",
  ])("omits unsupported compound %s", (gap) => {
    const style = { gap, columnGap: "7px" };
    expect(adaptNative(style)).toEqual({ columnGap: 7 });
    expect(toIR("sample", "raw", style).layout).toEqual({ columnGap: 7 });
  });
});
