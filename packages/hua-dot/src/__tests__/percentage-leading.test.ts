import { afterEach, describe, expect, it } from "vitest";
import { createDotConfig, dot as rootDot } from "../index";
import { adaptNative, dot as nativeDot, dotMap as nativeMap } from "../native";
import {
  adaptFlutter,
  dot as flutterDot,
  createFlutterRecipeWire,
} from "../flutter";
import { resolveToIR, toIR, SwiftEmitter } from "../codegen";

afterEach(() => createDotConfig());

describe("percentage line height", () => {
  it.each([
    ["0%", 0],
    ["50%", 0.5],
    ["125.5%", 1.255],
    ["150%", 1.5],
    ["+150%", 1.5],
    ["15e1%", 1.5],
  ])("normalizes configured %s across target data", (value, factor) => {
    createDotConfig({
      theme: {
        fontSize: { sample: "20px" },
        lineHeight: { sample: String(value) },
      },
    });
    const input = "text-sample leading-sample";
    expect(nativeDot(input).lineHeight).toBeCloseTo(Number(factor) * 20);
    expect(flutterDot(input).textStyle?.height).toBeCloseTo(Number(factor));
    expect(
      resolveToIR([{ name: "sample", input }])[0].typography?.lineHeight,
    ).toBeCloseTo(Number(factor));
  });

  it("keeps font and leading context in a state delta", () => {
    createDotConfig({
      theme: {
        fontSize: { sample: "20px", large: "40px" },
        lineHeight: { sample: "150%", half: "50%" },
      },
    });
    expect(nativeMap("text-sample leading-sample hover:text-large")).toEqual({
      base: { fontSize: 20, lineHeight: 30 },
      hover: { fontSize: 40, lineHeight: 60 },
    });
    expect(
      nativeMap("text-sample leading-sample hover:leading-half").hover,
    ).toEqual({ lineHeight: 10 });
  });

  it("converts rem font context and keeps the existing Swift approximation", () => {
    createDotConfig({
      remBase: 20,
      theme: { fontSize: { sample: "1.5rem" }, lineHeight: { sample: "150%" } },
    });
    const input = "text-sample leading-sample";
    expect(nativeDot(input)).toEqual({ fontSize: 30, lineHeight: 45 });
    const ir = resolveToIR([{ name: "sample", input }], { remBase: 20 })[0];
    expect(ir.typography).toEqual({ fontSize: 30, lineHeight: 1.5 });
    expect(new SwiftEmitter().emit(ir)).toContain(".lineSpacing(15)");
    expect(createFlutterRecipeWire(input).recipe.textStyle?.height).toBe(1.5);
  });

  it("uses the existing missing-font fallback and trims percentage whitespace", () => {
    const style = { lineHeight: " 150% " };
    expect(adaptNative(style, { remBase: 20 }).lineHeight).toBe(30);
    expect(adaptFlutter(style, { remBase: 20 }).textStyle?.height).toBe(1.5);
    expect(
      toIR("sample", "", style, { remBase: 20 }).typography?.lineHeight,
    ).toBe(1.5);
  });

  it.each(["20px", "1.5rem"])(
    "uses the selected important %s font for numeric and percentage leading",
    (font) => {
      createDotConfig({
        remBase: 20,
        theme: {
          fontSize: { sample: font },
          lineHeight: { pct: "150%", number: "1.5" },
        },
      });
      const expected = font === "20px" ? 30 : 45;
      for (const input of [
        "!text-sample leading-pct",
        "leading-pct !text-sample",
        "!text-sample !leading-pct",
        "!text-sample leading-number",
      ]) {
        expect(nativeDot(input).lineHeight).toBe(expected);
        expect(rootDot(input, { target: "native" }).lineHeight).toBe(expected);
      }
    },
  );

  it("normalizes important font context in borrowed and replaced state typography", () => {
    createDotConfig({
      remBase: 20,
      theme: {
        fontSize: { sample: "1.5rem", large: "2rem" },
        lineHeight: { pct: "150%", high: "200%", fixed: "45px" },
      },
    });
    expect(
      nativeMap("text-sample leading-pct hover:!text-large").hover,
    ).toEqual({
      fontSize: 40,
      lineHeight: 60,
    });
    expect(
      nativeMap("!text-sample leading-pct hover:leading-high").hover,
    ).toEqual({
      lineHeight: 60,
    });
    expect(
      adaptFlutter(
        { fontSize: "1.5rem !important", lineHeight: "45px" },
        { remBase: 20 },
      ).textStyle,
    ).toEqual({ fontSize: 30, height: 1.5 });
  });

  it.each(["45px", "2.25rem"])(
    "uses the important rem font when converting absolute leading %s to a Flutter factor",
    (leading) => {
      createDotConfig({
        remBase: 20,
        theme: {
          fontSize: { sample: "1.5rem" },
          lineHeight: { sample: leading },
        },
      });
      const input = "!text-sample leading-sample";
      expect(flutterDot(input).textStyle).toEqual({
        fontSize: 30,
        height: 1.5,
      });
      expect(
        resolveToIR([{ name: "sample", input }], { remBase: 20 })[0].typography,
      ).toEqual({ fontSize: 30, lineHeight: 1.5, lineHeightPx: 45 });
    },
  );
});
