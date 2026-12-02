import { beforeEach, describe, expect, it } from "vitest";
import { createDotConfig, dot } from "../../index";
import { createFlutterRecipeWire } from "../../flutter";
import { codegen, resolveToIR, SwiftEmitter } from "../../codegen";

describe("transparent shadow colors through public targets", () => {
  beforeEach(() => createDotConfig());

  it.each(["transparent", "TRANSPARENT"])("preserves %s alpha", (color) => {
    const input = `shadow-[0_4px_6px_${color}]`;
    expect(dot(input).boxShadow).toBe(`0 4px 6px ${color}`);
    const native = dot(input, { target: "native" });
    expect([native.shadowColor, native.shadowOpacity]).toEqual(["#000000", 0]);
    expect(
      createFlutterRecipeWire(input).recipe.decoration?.boxShadow?.[0].color,
    ).toBe("rgba(0, 0, 0, 0)");
    const definitions = [{ name: "clear", input }];
    expect(resolveToIR(definitions)[0].shadows?.[0].opacity).toBe(0);
    expect(codegen(definitions, new SwiftEmitter()).content).toContain(
      ".opacity(0)",
    );
  });

  it("retains configured length and first-layer selection for a transparent shadow", () => {
    createDotConfig({
      remBase: 20,
      theme: {
        shadows: {
          clear: "0 1rem 2rem transparent, 0 8px 12px #112233",
        },
      },
    });
    const native = dot("ring-2 shadow-clear", { target: "native" });
    expect([
      native.shadowOpacity,
      native.shadowOffset,
      native.shadowRadius,
    ]).toEqual([0, { width: 0, height: 20 }, 20]);
    expect(
      dot("shadow-clear", { target: "flutter" }).decoration?.boxShadow,
    ).toEqual([
      {
        color: "rgba(0, 0, 0, 0)",
        offset: { dx: 0, dy: 20 },
        blurRadius: 40,
        spreadRadius: 0,
      },
      {
        color: "#112233",
        offset: { dx: 0, dy: 8 },
        blurRadius: 12,
        spreadRadius: 0,
      },
    ]);
  });

  it("preserves alpha-hex representation and existing emitter multiplication", () => {
    const input = "shadow-[0_4px_6px_#ff336680]";
    const native = dot(input, { target: "native" });
    expect([native.shadowColor, native.shadowOpacity]).toEqual([
      "#ff336680",
      1,
    ]);
    expect(
      codegen([{ name: "half", input }], new SwiftEmitter()).content,
    ).toContain('Color(hex: "#ff3366").opacity(0.502)');
  });

  it("does not recognize a keyword suffix inside an unsupported color", () => {
    expect(
      dot("shadow-[0_4px_6px_not-transparent]", { target: "native" })
        .shadowOpacity,
    ).toBe(1);
  });
});
