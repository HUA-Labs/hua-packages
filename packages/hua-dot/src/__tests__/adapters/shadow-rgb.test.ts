import { beforeEach, describe, expect, it } from "vitest";
import { createDotConfig, dot, dotExplain } from "../../index";
import {
  createFlutterRecipeWire,
  serializeFlutterRecipeWire,
} from "../../flutter";
import { resolveToIR } from "../../codegen";

describe("raw shadow absolute RGB through public targets", () => {
  beforeEach(() => createDotConfig());
  it.each([
    ["rgba(17,34,51,0.5)", "#112233", 0.5],
    ["rgb(100% 20% 40% / 25%)", "#ff3366", 0.25],
    ["rgb(100%,20%,40%)", "#ff3366", 1],
    ["RGB(17 34 51 / .25)", "#112233", 0.25],
    ["rgb(17.4,34.4,51.4)", "#112233", 1],
    ["rgba(300,-20,51,2)", "#ff0033", 1],
    ["rgb(1e2 2e1 3e1 / 5e-1)", "#64141e", 0.5],
    ["rgb(17 34 51 / -20%)", "#112233", 0],
  ] as const)("preserves channels and alpha for %s", (color, hex, opacity) => {
    const input = `shadow-[0_4px_6px_${color.replaceAll(" ", "_")}]`;
    const native = dot(input, { target: "native" });
    expect([
      native.shadowColor,
      native.shadowOpacity,
      native.shadowRadius,
    ]).toEqual([hex, opacity, 3]);
    expect(resolveToIR([{ name: "shadow", input }])[0].shadows).toEqual([
      { color: hex, opacity, offsetX: 0, offsetY: 4, blur: 6, spread: 0 },
    ]);
    const rgb = [1, 3, 5].map((index) =>
      parseInt(hex.slice(index, index + 2), 16),
    );
    const expectedColor =
      opacity < 1 ? `rgba(${rgb.join(", ")}, ${opacity})` : hex;
    const wire = JSON.parse(
      serializeFlutterRecipeWire(createFlutterRecipeWire(input)),
    );
    expect(wire.recipe.decoration.boxShadow[0]).toEqual({
      color: expectedColor,
      offset: { dx: 0, dy: 4 },
      blurRadius: 6,
      spreadRadius: 0,
    });
  });

  it("keeps native first-renderable selection, Flutter layers and geometry reporting", () => {
    createDotConfig({
      theme: {
        shadows: {
          rgb: "inset 0 1px 2px rgb(1 2 3), 0 4px 6px rgb(100% 20% 40% / 25%), 0 8px 12px rgba(17,34,51,.5)",
        },
      },
    });
    const n = dotExplain("shadow-rgb", { target: "native" });
    expect([n.styles.shadowColor, n.styles.shadowOpacity]).toEqual([
      "#ff3366",
      0.25,
    ]);
    expect(n.report._details?.boxShadow).toContain("inset dropped");
    const f = dot("shadow-rgb", { target: "flutter" });
    expect(f.decoration?.boxShadow?.map((layer) => layer.color)).toEqual([
      "rgba(255, 51, 102, 0.25)",
      "rgba(17, 34, 51, 0.5)",
    ]);
  });

  it("preserves real native RGB shadow after an unsupported ring layer", () => {
    const input = "ring-2 shadow-[0_4px_6px_rgb(100%_20%_40%_/_25%)]";
    const n = dot(input, { target: "native" });
    expect([n.shadowColor, n.shadowOpacity]).toEqual(["#ff3366", 0.25]);
    // Existing Flutter CSS-var whole-property rejection remains unchanged.
    expect(dot(input, { target: "flutter" })._dropped).toContain("boxShadow");
  });
});
