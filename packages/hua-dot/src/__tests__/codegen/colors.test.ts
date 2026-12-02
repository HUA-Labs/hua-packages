import { describe, expect, it } from "vitest";
import { codegen } from "../../codegen/pipeline";
import { SwiftEmitter } from "../../codegen/swift-emitter";
import { ComposeEmitter } from "../../codegen/compose-emitter";

describe("CSS colors at codegen targets", () => {
  const cases = [
    ["#abc", "#aabbcc", undefined],
    ["#AbCd", "#AAbbCC", "0.8667"],
    ["#112233", "#112233", undefined],
    ["#11223380", "#112233", "0.502"],
    ["#aabbcc00", "#aabbcc", "0"],
    ["transparent", "#000000", "0"],
  ] as const;
  for (const [css, hex, alpha] of cases) {
    it(`preserves ${css} in Swift and Compose modifiers`, () => {
      const input = css === "transparent" ? "bg-transparent" : `bg-[${css}]`;
      const definitions = [{ name: "sample", input }];
      const swift = codegen(definitions, new SwiftEmitter(), {
        target: "swift",
      }).content;
      const compose = codegen(definitions, new ComposeEmitter(), {
        target: "compose",
      }).content;
      const swiftColor = `Color(hex: "${hex}")${alpha === undefined ? "" : `.opacity(${alpha})`}`;
      const composeColor = `Color(0xFF${hex.slice(1)})${alpha === undefined ? "" : `.copy(alpha = ${alpha}f)`}`;
      expect(swift).toContain(`.background(${swiftColor})`);
      expect(compose).toContain(`.background(${composeColor})`);
      if (css.startsWith("#")) {
        expect(swift).toContain(`= ${swiftColor}`);
        expect(compose).toContain(`= ${composeColor}`);
      }
    });
  }

  it("uses the same normalization for text, border and hex shadow alpha", () => {
    const ir = {
      name: "alpha",
      input: "direct IR",
      colors: { text: "#1234" },
      border: { side: { width: 1, color: "#abcdef80" } },
      shadows: [
        {
          color: "#11223380",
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
    expect(swift).toContain('Color(hex: "#112233").opacity(0.2667)');
    expect(swift).toContain('Color(hex: "#abcdef").opacity(0.502)');
    expect(swift).toContain('Color(hex: "#112233").opacity(0.251)');
    expect(compose).toContain("Color(0xFFabcdef).copy(alpha = 0.502f)");
    expect(compose).toContain("Color(0xFF112233).copy(alpha = 0.251f)");
  });

  it("retains existing RGB alpha and explicit shadow-opacity behavior", () => {
    const ir = {
      name: "rgb",
      input: "direct IR",
      colors: { background: "rgba(17,34,51,0.5)" },
    };
    expect(new SwiftEmitter().emit(ir)).toContain(
      'Color(hex: "#112233").opacity(0.5)',
    );
    expect(new ComposeEmitter().emit(ir)).toContain(
      "Color(0xFF112233).copy(alpha = 0.5f)",
    );
  });
});
