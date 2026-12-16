import { afterEach, describe, expect, it } from "vitest";
import { createDotConfig, dot } from "../index";
import { dot as nativeDot } from "../native";
import { dot as flutterDot } from "../flutter";
import { resolveToIR } from "../codegen";
import { toAbsoluteNumber, toNumericValue } from "../adapters/shared";

afterEach(() => createDotConfig());

describe("CSS unit spelling at numeric targets", () => {
  it.each([
    ["1.5REM", "2REM", 30, 40],
    ["24PX", "32PX", 24, 32],
    ["1.5rEm", "2ReM", 30, 40],
    ["1.5EM", "2Em", 30, 60],
    ["1.5REM", "1.5", 30, 45],
  ] as const)(
    "converts %s / %s without changing web values",
    (fontSize, lineHeight, size, leading) => {
      createDotConfig({
        remBase: 20,
        theme: {
          fontSize: { policy: fontSize },
          lineHeight: { policy: lineHeight },
        },
      });
      const input = "text-policy leading-policy";
      expect(dot(input)).toEqual({ fontSize, lineHeight });
      expect(nativeDot(input)).toEqual({ fontSize: size, lineHeight: leading });
      expect(flutterDot(input).textStyle).toEqual({
        fontSize: size,
        height: leading / size,
      });
      expect(
        resolveToIR([{ name: "sample", input }], { remBase: 20 })[0]
          ?.typography,
      ).toEqual({
        fontSize: size,
        lineHeight: leading / size,
        ...(/(px|rem)$/i.test(lineHeight) ? { lineHeightPx: leading } : {}),
      });
    },
  );

  it.each(["10VH", "10VMIN", "10dVw"])(
    "omits %s where the lowercase length is already unsupported",
    (length) => {
      const input = `w-[${length}]`;
      const lower = `w-[${length.toLowerCase()}]`;
      expect(dot(input)).toEqual({ width: length });
      // Native already passes vmin through verbatim; this change does not add
      // viewport support or replace its existing spelling-preserving fallback.
      expect(nativeDot(input)).toEqual(
        length === "10VMIN" ? { width: length } : nativeDot(lower),
      );
      expect(flutterDot(input).constraints).toEqual(
        flutterDot(lower).constraints,
      );
      expect(
        resolveToIR([{ name: "sample", input }])[0]?.sizing,
      ).toBeUndefined();
      expect(toAbsoluteNumber(length)).toBeUndefined();
    },
  );

  it("converts spacing through the same helper while preserving opaque identifiers", () => {
    createDotConfig({ remBase: 20, theme: { spacing: { policy: "1ReM" } } });
    expect(nativeDot("p-policy").padding).toBe(20);
    expect(flutterDot("p-policy").padding).toEqual({
      top: 20,
      right: 20,
      bottom: 20,
      left: 20,
    });
    expect(toNumericValue("var(--MixedCase)")).toBe("var(--MixedCase)");
    expect(toNumericValue("SomeFontName")).toBe("SomeFontName");
  });
});
