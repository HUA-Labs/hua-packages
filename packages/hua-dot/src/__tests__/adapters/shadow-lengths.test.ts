import { afterEach, describe, expect, it } from "vitest";
import {
  adaptFlutter,
  adaptNative,
  createDotConfig,
  dot,
  dotExplain,
} from "../../index";
import { resolveToIR, toIR } from "../../codegen";
import { createFlutterRecipeWire } from "../../flutter";

describe("public shadow length conversion", () => {
  afterEach(() => createDotConfig());

  it.each([
    [16, "0 4px 8px 2px", [0, 4, 8, 2]],
    [16, "0 .25rem .5rem .125rem", [0, 4, 8, 2]],
    [20, "-.5rem 1rem 1.5rem -.25rem", [-10, 20, 30, -5]],
    [20, "1em .5em .75em .25em", [20, 10, 15, 5]],
    [37, "2px -.5rem 1rem 0", [2, -18.5, 37, 0]],
    [20, "0 .5REM 1EM", [0, 10, 20, 0]],
  ] as const)("converts %s base: %s", (remBase, lengths, expected) => {
    createDotConfig({ remBase });
    const input = `shadow-[${lengths.replaceAll(" ", "_")}_#112233]`;
    const [x, y, blur, spread] = expected;
    const n = dot(input, { target: "native" });
    expect(n.shadowOffset).toEqual({ width: x, height: y });
    expect(n.shadowRadius).toBe(blur / 2);
    expect(adaptNative(dot(input), { remBase })).toEqual(n);
    const f = dot(input, { target: "flutter" });
    expect(f.decoration?.boxShadow?.[0]).toEqual({
      color: "#112233",
      offset: { dx: x, dy: y },
      blurRadius: blur,
      spreadRadius: spread,
    });
    expect(adaptFlutter(dot(input), { remBase })).toEqual(f);
    expect(createFlutterRecipeWire(input).recipe).toEqual(f);
    const ir = resolveToIR([{ name: "sample", input }], { remBase })[0];
    expect(ir.shadows).toEqual([
      { color: "#112233", opacity: 1, offsetX: x, offsetY: y, blur, spread },
    ]);
  });

  it("retains first renderable native layer, Flutter layers, inset omission and warnings", () => {
    createDotConfig({
      remBase: 20,
      theme: {
        shadows: {
          lengths:
            "inset 0 .1rem .2rem #112233, 0 .5rem 1rem .25rem rgba(17,34,51,.5), 0 1rem 2rem #112233",
        },
      },
    });
    const n = dotExplain("ring-2 shadow-lengths", { target: "native" });
    expect(n.styles.shadowOffset).toEqual({ width: 0, height: 10 });
    expect(n.styles.shadowRadius).toBe(10);
    expect(n.styles.shadowOpacity).toBe(0.5);
    expect(n.report._details?.boxShadow).toContain("inset dropped");
    const f = dot("shadow-lengths", { target: "flutter" });
    expect(
      f.decoration?.boxShadow?.map((s) => [
        s.offset.dy,
        s.blurRadius,
        s.spreadRadius,
      ]),
    ).toEqual([
      [10, 20, 5],
      [20, 40, 0],
    ]);
  });

  it("uses explicit direct-adapter and toIR bases independently of module config", () => {
    createDotConfig({ remBase: 37 });
    const web = { boxShadow: "0 .5rem 1rem #112233" };
    expect(adaptNative(web).shadowOffset).toEqual({ width: 0, height: 8 });
    expect(
      adaptFlutter(web, { remBase: 20 }).decoration?.boxShadow?.[0].blurRadius,
    ).toBe(20);
    expect(toIR("sample", "", web, { remBase: 24 }).shadows?.[0].offsetY).toBe(
      12,
    );
  });
});
