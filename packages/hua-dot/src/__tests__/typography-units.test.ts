import { afterEach, describe, expect, it } from "vitest";
import { createDotConfig, dot as webDot } from "../index";
import { adaptNative, dot as nativeDot, dotMap as nativeMap } from "../native";
import { adaptFlutter, dot as flutterDot } from "../flutter";
import { resolveToIR, SwiftEmitter } from "../codegen";
import { toIR } from "../codegen/to-ir";

afterEach(() => createDotConfig());

describe("configured typography units across public targets", () => {
  it.each([
    ["1.50", 36],
    [".5", 12],
    ["+1.5", 36],
    ["15e-1", 36],
    ["0.0", 0],
  ])(
    "converts CSS numeric leading %s to absolute native pixels",
    (leading, expected) => {
      createDotConfig({ theme: { lineHeight: { policy: String(leading) } } });
      expect(nativeDot("text-2xl leading-policy").lineHeight).toBe(expected);
      expect(webDot("text-2xl leading-policy").lineHeight).toBe(leading);
    },
  );

  it("uses the configured font/state/fallback with equivalent numeric leading", () => {
    createDotConfig({
      remBase: 20,
      theme: {
        fontSize: { policy: "1.5rem", large: "2rem" },
        lineHeight: { policy: "1.50" },
      },
    });
    expect(nativeMap("text-policy leading-policy hover:text-large")).toEqual({
      base: { fontSize: 30, lineHeight: 45 },
      hover: { fontSize: 40, lineHeight: 60 },
    });
    expect(
      adaptNative({ lineHeight: "+1.5" }, { remBase: 20 }).lineHeight,
    ).toBe(30);
  });

  it("keeps absolute/opaque leading handling while normalizing percentage leading", () => {
    expect(adaptNative({ lineHeight: "1.5px" }).lineHeight).toBe(1.5);
    expect(adaptNative({ lineHeight: "150%" }).lineHeight).toBe(24);
    expect(adaptNative({ lineHeight: "1.5suffix" }).lineHeight).toBe(
      "1.5suffix",
    );
  });

  it.each([16, 20])(
    "converts unitless leading after rem fontSize at remBase %s",
    (remBase) => {
      createDotConfig({ remBase, theme: { fontSize: { policy: "1.5rem" } } });
      for (const input of [
        "text-policy leading-normal",
        "leading-normal text-policy",
      ]) {
        expect(webDot(input)).toEqual({
          fontSize: "1.5rem",
          lineHeight: "1.5",
        });
        expect(nativeDot(input)).toEqual({
          fontSize: remBase * 1.5,
          lineHeight: remBase * 2.25,
        });
        expect(flutterDot(input).textStyle).toEqual({
          fontSize: remBase * 1.5,
          height: 1.5,
        });
      }
    },
  );

  it.each(["32px", "2rem"])(
    "normalizes absolute leading %s to a multiplier",
    (lineHeight) => {
      createDotConfig({
        theme: {
          fontSize: { policy: "1.5rem" },
          lineHeight: { policy: lineHeight },
        },
      });
      for (const input of [
        "text-policy leading-policy",
        "leading-policy text-policy",
      ]) {
        expect(nativeDot(input)).toEqual({ fontSize: 24, lineHeight: 32 });
        expect(flutterDot(input).textStyle).toEqual({
          fontSize: 24,
          height: 32 / 24,
        });
        const ir = resolveToIR([{ name: "policy", input }])[0]!;
        expect(ir.typography).toEqual({
          fontSize: 24,
          lineHeight: 32 / 24,
          lineHeightPx: 32,
        });
        expect(new SwiftEmitter().emit(ir)).toContain(".lineSpacing(8)");
      }
    },
  );

  it("uses the explicit conversion base for Flutter and IR absolute leading", () => {
    const style = { lineHeight: "2rem", fontSize: "1.5rem" };
    expect(adaptFlutter(style, { remBase: 20 }).textStyle).toEqual({
      fontSize: 30,
      height: 40 / 30,
    });
    expect(toIR("policy", "", style, { remBase: 20 }).typography).toEqual({
      fontSize: 30,
      lineHeight: 40 / 30,
      lineHeightPx: 40,
    });
  });

  it("retains unitless values and a missing fontSize conversion fallback", () => {
    expect(adaptNative({ lineHeight: "1.5" }, { remBase: 20 }).lineHeight).toBe(
      30,
    );
    expect(
      adaptFlutter({ lineHeight: "40px" }, { remBase: 20 }).textStyle?.height,
    ).toBe(2);
    expect(
      toIR("policy", "", { lineHeight: "40px" }, { remBase: 20 }).typography
        ?.lineHeight,
    ).toBe(2);
    expect(
      toIR("policy", "", { lineHeight: "1.5" }).typography?.lineHeight,
    ).toBe(1.5);
  });

  it.each([
    "abcpx",
    "2xpx",
    "abcrem",
    "2xrem",
    "-2em",
    "-1px",
    "-20%",
    "1e309rem",
  ])("omits invalid Flutter leading %s and preserves the font", (value) => {
    expect(flutterDot(`text-2xl leading-[${value}]`).textStyle).toEqual({
      fontSize: 24,
    });
  });

  it.each(["0px", "0rem", "0em"])(
    "preserves zero Flutter leading %s",
    (value) => {
      expect(flutterDot(`text-2xl leading-[${value}]`).textStyle).toEqual({
        fontSize: 24,
        height: 0,
      });
    },
  );

  it("resolves em leading against the converted font size", () => {
    const style = { fontSize: "1.5em", lineHeight: "2em" };
    expect(adaptNative({ ...style, lineHeight: "1.5" }).lineHeight).toBe(36);
    expect(adaptNative(style).lineHeight).toBe(48);
    expect(adaptFlutter(style).textStyle?.height).toBe(2);
    expect(toIR("policy", "", style).typography).toEqual({
      fontSize: 24,
      lineHeight: 2,
    });
  });
});
