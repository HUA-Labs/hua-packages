import { beforeEach, describe, expect, it } from "vitest";
import { createDotConfig, dot } from "../../index";
import { createFlutterRecipeWire } from "../../flutter";
import { resolveToIR } from "../../codegen";

describe("public shadow color and inset order", () => {
  beforeEach(() => createDotConfig());

  it.each([
    ["#112233 0 4px 6px", "0 4px 6px #112233"],
    ["0 4px 6px#123", "0 4px 6px #123"],
    ["0 4px 6px#1234", "0 4px 6px #1234"],
    ["0 4px 6px#112233", "0 4px 6px #112233"],
    ["0 4px 6px#11223344", "0 4px 6px #11223344"],
    ["0 4px 6px#112233 inset", "inset 0 4px 6px #112233"],
    ["rgba(17, 34, 51, 0.5) 0 4px 6px", "0 4px 6px rgba(17, 34, 51, 0.5)"],
    ["transparent 0 4px 6px", "0 4px 6px transparent"],
    ["0 4px 6px #112233 inset", "inset 0 4px 6px #112233"],
    [
      "rgb(17 34 51 / 50%) inset 0 4px 6px",
      "inset 0 4px 6px rgb(17 34 51 / 50%)",
    ],
    ["0 4px 6px INSET #112233", "inset 0 4px 6px #112233"],
  ])("converts equivalent ordering: %s", (raw, canonical) => {
    const input = `shadow-[${raw.replaceAll(" ", "_")}]`;
    const control = `shadow-[${canonical.replaceAll(" ", "_")}]`;
    expect(dot(input).boxShadow).toBe(raw);
    expect(dot(input, { target: "native" })).toEqual(
      dot(control, { target: "native" }),
    );
    expect(createFlutterRecipeWire(input).recipe).toEqual(
      createFlutterRecipeWire(control).recipe,
    );
    expect(resolveToIR([{ name: "sample", input }])[0].shadows).toEqual(
      resolveToIR([{ name: "sample", input: control }])[0].shadows,
    );
  });

  it("drops a reordered inset layer before selecting the configured outer layer", () => {
    createDotConfig({
      remBase: 20,
      theme: {
        shadows: {
          ordered: "#112233 0 4px 6px inset, rgba(51, 68, 85, 0.5) 0 1rem 2rem",
        },
      },
    });
    const n = dot("ring-2 shadow-ordered", { target: "native" });
    expect([
      n.shadowColor,
      n.shadowOpacity,
      n.shadowOffset,
      n.shadowRadius,
    ]).toEqual(["#334455", 0.5, { width: 0, height: 20 }, 20]);
    expect(
      createFlutterRecipeWire("shadow-ordered").recipe.decoration?.boxShadow,
    ).toEqual([
      {
        color: "rgba(51, 68, 85, 0.5)",
        offset: { dx: 0, dy: 20 },
        blurRadius: 40,
        spreadRadius: 0,
      },
    ]);
  });

  it("recognizes whole members rather than keyword suffixes", () => {
    expect(
      dot("shadow-[0_4px_6px_not-transparent]", { target: "native" })
        .shadowOpacity,
    ).toBe(1);
    expect(
      dot("shadow-[0_4px_6px_not-inset_#112233]", { target: "native" })
        .shadowColor,
    ).toBe("#112233");
  });
});
