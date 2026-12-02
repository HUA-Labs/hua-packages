import { describe, expect, it } from "vitest";
import { adaptFlutter, dot } from "../../index";
import {
  createFlutterRecipeWire,
  serializeFlutterRecipeWire,
} from "../../flutter";

describe("Flutter percentage gradient stop fixup", () => {
  it.each([
    ["#ff0000 80%, #00ff00 20%, #0000ff, #ffffff", [0.8, 0.8, 0.9, 1]],
    [
      "#ff0000 60%, #00ff00 20%, #0000ff, #00ffff, #ffffff",
      [0.6, 0.6, 0.6 + 0.4 / 3, 0.6 + 0.8 / 3, 1],
    ],
    [
      "#ff0000 20%, #00ff00, #0000ff, #ffffff",
      [0.2, 0.2 + 0.8 / 3, 0.2 + 1.6 / 3, 1],
    ],
    ["#ff0000, #00ff00 70%, #0000ff 20%, #ffffff", [0, 0.7, 0.7, 1]],
    ["#ff0000 80%, #00ff00, #0000ff 20%", [0.8, 0.8, 0.8]],
  ] as const)(
    "normalizes anchors before interpolation: %s",
    (colors, expected) => {
      const g = adaptFlutter({
        backgroundImage: `linear-gradient(to right, ${colors})`,
      }).decoration?.gradient;
      expect(g?.begin).toBe("centerLeft");
      expect(g?.end).toBe("centerRight");
      expect(g?.colors).toHaveLength(expected.length);
      expect(g?.stops).toHaveLength(expected.length);
      expected.forEach((v, i) => expect(g?.stops?.[i]).toBeCloseTo(v, 12));
    },
  );

  it("keeps an all-auto gradient implicit and colors including rgb spaces intact", () => {
    expect(
      adaptFlutter({
        backgroundImage:
          "linear-gradient(to right, rgb(255 0 0), #00ff00, #0000ff)",
      }).decoration?.gradient,
    ).toEqual({
      type: "linear",
      begin: "centerLeft",
      end: "centerRight",
      colors: ["rgb(255 0 0)", "#00ff00", "#0000ff"],
    });
  });

  it("normalizes existing token output through the canonical recipe wire", () => {
    const input =
      "bg-gradient-to-r from-[#ff0000] from-80% via-[#00ff00] via-20% to-[#0000ff]";
    expect(dot(input).backgroundImage).toContain("#00ff00 20%");
    const wire = JSON.parse(
      serializeFlutterRecipeWire(createFlutterRecipeWire(input)),
    );
    expect(wire.recipe.decoration.gradient.stops).toEqual([0.8, 0.8, 1]);
    expect(wire.recipe).toEqual(dot(input, { target: "flutter" }));
  });
});
