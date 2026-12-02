import { beforeEach, describe, expect, it } from "vitest";
import { createDotConfig } from "../../index";
import {
  codegen,
  ComposeEmitter,
  resolveToIR,
  SwiftEmitter,
  toIR,
} from "../../codegen";

describe("codegen transform units through public tokens", () => {
  beforeEach(() => createDotConfig());

  it.each([
    ["0.25turn", 90],
    ["1.5707963267948966rad", 90],
    ["-100grad", -90],
    ["4.5e1deg", 45],
  ] as const)(
    "normalizes configured %s rotation to degrees",
    (value, expected) => {
      createDotConfig({ theme: { rotate: { custom: value } } });
      const definitions = [{ name: "rotation", input: "rotate-custom" }];
      expect(resolveToIR(definitions)[0].transform).toEqual({
        rotate: expected,
      });
      expect(codegen(definitions, new SwiftEmitter()).content).toContain(
        `.rotationEffect(.degrees(${expected}))`,
      );
      expect(codegen(definitions, new ComposeEmitter()).content).toContain(
        `.rotate(${expected}f)`,
      );
    },
  );

  it("converts configured scale percentages without changing axis selection", () => {
    createDotConfig({ theme: { scale: { half: "50%", twice: "200%" } } });
    expect(
      resolveToIR([{ name: "scale", input: "scale-x-half scale-y-twice" }])[0]
        .transform,
    ).toEqual({ scaleX: 0.5, scaleY: 2 });
  });

  it("does not turn unresolved percentage/viewport offsets into native pixels", () => {
    createDotConfig({ theme: { spacing: { viewport: "10vh" } } });
    const definitions = [
      {
        name: "relative",
        input: "translate-x-1/2 translate-y-viewport rotate-45",
      },
    ];
    expect(resolveToIR(definitions)[0].transform).toEqual({ rotate: 45 });
    expect(codegen(definitions, new SwiftEmitter()).content).not.toContain(
      ".offset(",
    );
    expect(codegen(definitions, new ComposeEmitter()).content).not.toContain(
      ".offset(",
    );
  });

  it("preserves fixed and configured rem translations with explicit remBase", () => {
    createDotConfig({ theme: { spacing: { custom: "2rem" } } });
    const definitions = [
      { name: "offset", input: "translate-x-custom -translate-y-4" },
    ];
    expect(resolveToIR(definitions, { remBase: 20 })[0].transform).toEqual({
      translateX: 40,
      translateY: -16,
    });
  });

  it.each([
    "translateX(50%)",
    "translateY(-10vw)",
    "translateX(calc(10px + 1%))",
    "rotate(var(--angle))",
    "scale(1e999)",
    "rotate(2bogus)",
    "translateX(2ch)",
  ])("does not emit a fabricated finite scalar for %s", (transform) => {
    expect(toIR("unsupported", "", { transform }).transform).toBeUndefined();
  });

  it("keeps ordinary unitless values and discards unresolved axes independently", () => {
    expect(
      toIR("mixed", "", {
        transform: "rotate(0) scale(1.25) translateX(50%) translateY(8px)",
      }).transform,
    ).toEqual({ rotate: 0, scaleX: 1.25, scaleY: 1.25, translateY: 8 });
  });
});
