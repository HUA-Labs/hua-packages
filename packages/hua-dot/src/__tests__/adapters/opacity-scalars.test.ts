import { afterEach, describe, expect, it } from "vitest";
import { adaptNative, adaptFlutter, createDotConfig, dot } from "../../index";
import { dot as nativeDot } from "../../native";
import {
  createFlutterRecipeWire,
  serializeFlutterRecipeWire,
} from "../../flutter";
import { toIR, resolveToIR, SwiftEmitter, ComposeEmitter } from "../../codegen";

afterEach(() => createDotConfig());

describe("concrete opacity scalars across public targets", () => {
  it.each([
    ["50%", 0.5],
    ["12.5%", 0.125],
    ["+1.25e1%", 0.125],
    ["150%", 1],
    ["-20%", 0],
    ["1.5", 1],
    ["-.25", 0],
    [".35", 0.35],
    ["0%", 0],
    ["1e0", 1],
  ] as const)("preserves computed opacity for %s", (value, expected) => {
    createDotConfig({ theme: { opacity: { policy: value } } });
    const input = "opacity-policy";
    expect(dot(input)).toEqual({ opacity: value });
    expect(nativeDot(input).opacity).toBe(expected);
    expect(dot(input, { target: "flutter" }).opacity).toBe(expected);
    expect(
      JSON.parse(serializeFlutterRecipeWire(createFlutterRecipeWire(input)))
        .recipe.opacity,
    ).toBe(expected);
    const ir = resolveToIR([{ name: "sample", input }])[0];
    expect(ir.opacity).toBe(expected);
    expect(new SwiftEmitter().emit(ir)).toContain(`.opacity(${expected})`);
    expect(new ComposeEmitter().emit(ir)).toContain(`.alpha(${expected}f)`);
  });

  it("keeps direct numeric values, important stripping, and unrelated flex scalars", () => {
    expect(
      adaptNative({ opacity: 0.35, flexGrow: "2", flexShrink: "1" }),
    ).toEqual({ opacity: 0.35, flexGrow: 2, flexShrink: 1 });
    expect(adaptNative({ opacity: " 50% !important" })).toEqual({
      opacity: 0.5,
    });
    expect(adaptFlutter({ opacity: " 50% !important" }).opacity).toBe(0.5);
    expect(toIR("sample", "raw", { opacity: " 50% !important" }).opacity).toBe(
      0.5,
    );
    expect(adaptNative({ opacity: 2 })).toEqual({ opacity: 1 });
    expect(adaptFlutter({ opacity: -1 }).opacity).toBe(0);
    expect(toIR("sample", "raw", { opacity: -1 }).opacity).toBe(0);
  });

  it.each([
    "50px",
    "50%junk",
    "50 %",
    "calc(25% + 25%)",
    "inherit",
    "",
    "1e999",
    Infinity,
    NaN,
  ])(
    "omits unresolved or invalid opacity %s instead of a numeric prefix",
    (opacity) => {
      expect(adaptNative({ opacity })).toEqual({});
      expect(adaptFlutter({ opacity })).toEqual({ _dropped: ["opacity"] });
      const ir = toIR("sample", "raw", { opacity });
      expect(ir.opacity).toBeUndefined();
      expect(new SwiftEmitter().emit(ir)).not.toContain(".opacity(");
      expect(new ComposeEmitter().emit(ir)).not.toContain(".alpha(");
    },
  );
});
