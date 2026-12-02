import { describe, expect, it } from "vitest";
import { normalizeCodegenRgb } from "../../codegen/color";
import { SwiftEmitter } from "../../codegen/swift-emitter";
import { ComposeEmitter } from "../../codegen/compose-emitter";

describe("absolute CSS RGB codegen", () => {
  const cases = [
    ["rgb(100%,20%,40%)", "ff3366", undefined],
    ["rgb(17 34 51 / 25%)", "112233", "0.25"],
    ["rgb(17.4,34.4,51.4)", "112233", undefined],
    ["rgb(17.6 34.6 51.6)", "122334", undefined],
    ["rgba(300,-20,51,2)", "ff0033", undefined],
    ["RGB(100% 34 20% / .25)", "ff2233", "0.25"],
    ["rgb(1e2 2e1 3e1 / 5e-1)", "64141e", "0.5"],
    ["rgb(17 34 51 / -20%)", "112233", "0"],
  ] as const;
  for (const [css, hex, alpha] of cases) {
    it(`emits clamped sRGB channels for ${css}`, () => {
      const ir = {
        name: "rgb",
        input: "direct IR",
        colors: { background: css },
      };
      expect(new SwiftEmitter().emit(ir)).toContain(
        `.background(Color(hex: "#${hex}")${alpha === undefined ? "" : `.opacity(${alpha})`})`,
      );
      expect(new ComposeEmitter().emit(ir)).toContain(
        `.background(Color(0xFF${hex})${alpha === undefined ? "" : `.copy(alpha = ${alpha}f)`})`,
      );
    });
  }

  it("preserves explicit RGB shadow opacity and shares text/border conversion", () => {
    const ir = {
      name: "roles",
      input: "direct IR",
      colors: { text: "rgb(100% 20% 40% / 25%)" },
      border: { side: { width: 1, color: "rgb(100%,20%,40%)" } },
      shadows: [
        {
          color: "rgba(17,34,51,0.25)",
          opacity: 0.5,
          offsetX: 0,
          offsetY: 2,
          blur: 4,
          spread: 0,
        },
      ],
    };
    const swift = new SwiftEmitter().emit(ir);
    const compose = new ComposeEmitter().emit(ir);
    expect(swift).toContain('Color(hex: "#ff3366").opacity(0.25)');
    expect(swift).toContain('.stroke(Color(hex: "#ff3366"), lineWidth: 1)');
    expect(swift).toContain(
      '.shadow(color: Color(hex: "#112233").opacity(0.5)',
    );
    expect(compose).toContain(
      ".border(1.dp, Color(0xFFff3366), RectangleShape)",
    );
    expect(compose).toContain("Color(0xFF112233).copy(alpha = 0.5f)");
  });

  it.each([
    "rgb(10%,20,30)",
    "rgb(1,2,3 / .5)",
    "rgb(1 2 3 /)",
    "rgb(1 2 3 / .5 / .5)",
    "rgb(1 2)",
    "rgb(1 2 3 4)",
    "rgb(1e999 0 0)",
    "rgb(none 0 0)",
    "rgb(from red r g b)",
    "rgb(var(--r) 0 0)",
    "rgb(calc(1 + 2) 0 0)",
    "prefix rgb(1,2,3)",
    "rgb(1,2,3) suffix",
    "hsl(0 100% 50%)",
  ])("does not partially parse unresolved/invalid %s", (css) => {
    expect(normalizeCodegenRgb(css)).toBeNull();
  });
});
