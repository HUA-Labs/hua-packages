import { afterEach, describe, expect, it } from "vitest";
import { adaptNative, adaptFlutter, createDotConfig, dot } from "../../index";
import { dot as nativeDot } from "../../native";
import {
  createFlutterRecipeWire,
  serializeFlutterRecipeWire,
} from "../../flutter";
import { toIR, resolveToIR } from "../../codegen";

afterEach(() => createDotConfig());

describe("absolute spacing shorthand public targets", () => {
  it.each([
    ["10px 20px", [10, 20, 10, 20]],
    ["1rem 2rem 3rem", [20, 40, 60, 40]],
    ["1REM -2PX .5em 0", [20, -2, 10, 0]],
  ] as const)("preserves the four margin edges of %s", (value, expected) => {
    createDotConfig({ remBase: 20, theme: { spacing: { policy: value } } });
    const native = nativeDot("m-policy");
    expect([
      native.marginTop,
      native.marginRight,
      native.marginBottom,
      native.marginLeft,
    ]).toEqual(expected);
    const edges = {
      top: expected[0],
      right: expected[1],
      bottom: expected[2],
      left: expected[3],
    };
    expect(dot("m-policy")).toEqual({ margin: value });
    expect(dot("m-policy", { target: "flutter" }).margin).toEqual(edges);
    expect(
      resolveToIR([{ name: "sample", input: "m-policy" }], { remBase: 20 })[0]
        .margin,
    ).toEqual(edges);
    expect(
      JSON.parse(
        serializeFlutterRecipeWire(createFlutterRecipeWire("m-policy")),
      ).recipe.margin,
    ).toEqual(edges);
  });

  it.each(["pl-8 p-policy", "p-policy pl-8"])(
    "preserves object-order longhand interaction: %s",
    (input) => {
      createDotConfig({ theme: { spacing: { policy: "10px 20px" } } });
      const left = input.startsWith("pl-") ? 20 : 32;
      const edges = { top: 10, right: 20, bottom: 10, left };
      expect(nativeDot(input)).toEqual({
        paddingTop: 10,
        paddingRight: 20,
        paddingBottom: 10,
        paddingLeft: left,
      });
      expect(dot(input, { target: "flutter" }).padding).toEqual(edges);
      expect(resolveToIR([{ name: "sample", input }])[0].padding).toEqual(
        edges,
      );
    },
  );

  it("keeps single-value native shape and strips important before expansion", () => {
    expect(nativeDot("p-4")).toEqual({ padding: 16 });
    expect(
      adaptNative({ padding: " 1rem 2rem !important" }, { remBase: 20 }),
    ).toEqual({
      paddingTop: 20,
      paddingRight: 40,
      paddingBottom: 20,
      paddingLeft: 40,
    });
    const expected = { top: 20, right: 40, bottom: 20, left: 40 };
    expect(
      adaptFlutter({ padding: "1rem 2rem !important" }, { remBase: 20 })
        .padding,
    ).toEqual(expected);
    expect(
      toIR(
        "sample",
        "raw",
        { padding: "1rem 2rem !important" },
        { remBase: 20 },
      ).padding,
    ).toEqual(expected);
  });

  it.each([
    "10px 20%",
    "10px auto",
    "10px calc(5px + 1rem)",
    "10px 2ch",
    "1px 2px 3px 4px 5px",
    "1px 1e999px",
  ])(
    "omits the unresolved shorthand %s without fabricating edges",
    (padding) => {
      const style = { padding, paddingLeft: "7px" };
      expect(adaptNative(style)).toEqual({ paddingLeft: 7 });
      expect(adaptFlutter(style)).toEqual({
        padding: { left: 7 },
        _dropped: ["padding"],
      });
      expect(toIR("sample", "raw", style).padding).toEqual({ left: 7 });
    },
  );
});
