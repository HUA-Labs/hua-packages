import { beforeEach, describe, expect, it } from "vitest";
import { adaptNative, adaptFlutter, createDotConfig, dot } from "../../index";
import { dot as nativeDot, dotMap, dotVariants } from "../../native";
import {
  createFlutterRecipeWire,
  serializeFlutterRecipeWire,
} from "../../flutter";

describe("adapter scalar transform units", () => {
  beforeEach(() => createDotConfig());

  it.each([
    ["0.25turn", "90deg", Math.PI / 2],
    ["100grad", "90deg", Math.PI / 2],
    ["1.5707963267948966rad", "1.5707963267948966rad", Math.PI / 2],
    ["-45deg", "-45deg", -Math.PI / 4],
  ] as const)("maps %s without losing its unit", (angle, rn, radians) => {
    createDotConfig({
      theme: { rotate: { custom: angle }, skew: { custom: angle } },
    });
    expect(nativeDot("rotate-custom skew-x-custom").transform).toEqual([
      { rotate: rn },
      { skewX: rn },
    ]);
    const recipe = dot("rotate-custom skew-x-custom", { target: "flutter" });
    expect(recipe.transform?.rotate).toBeCloseTo(radians);
    expect(recipe.transform?.skewX).toBeCloseTo(radians);
  });

  it("keeps scalar scale percentages and remBase consistent across targets and config resets", () => {
    const theme = { scale: { half: "50%" }, spacing: { offset: "2rem" } };
    createDotConfig({ theme, remBase: 20 });
    expect(nativeDot("scale-half translate-x-offset").transform).toEqual([
      { scale: 0.5 },
      { translateX: 40 },
    ]);
    expect(
      dot("scale-half translate-x-offset", { target: "flutter" }).transform,
    ).toEqual({ scaleX: 0.5, scaleY: 0.5, translateX: 40 });
    expect(
      dotMap("translate-x-offset hover:scale-half").hover?.transform,
    ).toEqual([{ scale: 0.5 }]);
    expect(
      dotVariants({
        base: "translate-x-offset",
        variants: { small: { true: "scale-half" } },
      })({ small: true }).transform,
    ).toEqual([{ scale: 0.5 }]); // existing variants replace the whole transform property
    createDotConfig({ theme, remBase: 10 });
    expect(nativeDot("translate-x-offset").transform).toEqual([
      { translateX: 20 },
    ]);
  });

  it("preserves native percentages but reports unrepresentable Flutter offsets in wire data", () => {
    expect(nativeDot("translate-x-1/2").transform).toEqual([
      { translateX: "50%" },
    ]);
    const wire = JSON.parse(
      serializeFlutterRecipeWire(
        createFlutterRecipeWire("translate-x-1/2 rotate-45"),
      ),
    );
    expect(wire.recipe.transform).toEqual({ rotate: Math.PI / 4 });
    expect(wire.recipe._dropped).toEqual(["transform"]);
    expect(wire.metadata.dropped).toContain("transform");
  });

  it.each([
    "translateX(10vh)",
    "translateY(2ch)",
    "translateX(calc(10px + 1%))",
    "rotate(var(--angle))",
    "scale(1e999)",
    "skewX(2bogus)",
  ])(
    "omits an unresolved scalar in %s without corrupting the next transform",
    (unsupported) => {
      const transform = unsupported + " translateY(8px)";
      expect(adaptNative({ transform }).transform).toEqual([{ translateY: 8 }]);
      expect(adaptFlutter({ transform })).toEqual(
        unsupported.includes("var(")
          ? { _dropped: ["transform"] } // existing whole-property CSS-var rejection
          : { transform: { translateY: 8 }, _dropped: ["transform"] },
      );
    },
  );

  it("preserves zero, order, direct remBase and ordinary degree/radian values", () => {
    const transform = "translateX(2rem) scale(0) rotate(0rad) translateX(-1em)";
    expect(adaptNative({ transform }, { remBase: 20 }).transform).toEqual([
      { translateX: 40 },
      { scale: 0 },
      { rotate: "0rad" },
      { translateX: -20 },
    ]);
    // Flutter's existing field model keeps the last value per axis, not sequence semantics.
    expect(adaptFlutter({ transform }, { remBase: 20 }).transform).toEqual({
      translateX: -20,
      scaleX: 0,
      scaleY: 0,
      rotate: 0,
    });
  });
});
