import { afterEach, describe, expect, it } from "vitest";
import { adaptNative, adaptFlutter, createDotConfig, dot } from "../../index";
import { dot as nativeDot } from "../../native";
import {
  createFlutterRecipeWire,
  serializeFlutterRecipeWire,
} from "../../flutter";
import { toIR, resolveToIR, SwiftEmitter, ComposeEmitter } from "../../codegen";

afterEach(() => createDotConfig());
const corners = ["TopLeft", "TopRight", "BottomRight", "BottomLeft"];

describe("absolute circular radius shorthand", () => {
  it.each([
    ["10px 20px", [10, 20, 10, 20]],
    ["1rem 2rem 3rem", [20, 40, 60, 40]],
    [".5EM 1REM 2PX 0", [10, 20, 2, 0]],
  ] as const)("preserves configured corner order for %s", (value, expected) => {
    createDotConfig({
      remBase: 20,
      theme: { borderRadius: { policy: value } },
    });
    const input = "rounded-policy",
      n = nativeDot(input);
    expect(dot(input)).toEqual({ borderRadius: value });
    expect(corners.map((corner) => n[`border${corner}Radius`])).toEqual(
      expected,
    );
    const radius = {
      topLeft: expected[0],
      topRight: expected[1],
      bottomRight: expected[2],
      bottomLeft: expected[3],
    };
    expect(dot(input, { target: "flutter" }).decoration?.borderRadius).toEqual(
      radius,
    );
    expect(
      JSON.parse(serializeFlutterRecipeWire(createFlutterRecipeWire(input)))
        .recipe.decoration.borderRadius,
    ).toEqual(radius);
    const ir = resolveToIR([{ name: "sample", input }], { remBase: 20 })[0];
    expect(ir.border?.radius).toEqual(radius);
    const compose = new ComposeEmitter().emit(ir);
    expect(compose).toContain(`topStart = ${expected[0]}.dp`);
    expect(compose).toContain(`bottomStart = ${expected[3]}.dp`);
    // Swift's existing nonuniform-radius omission stays explicit; no new shape API.
    expect(new SwiftEmitter().emit(ir)).not.toContain("clipShape");
  });

  it.each(["rounded-tl-lg rounded-policy", "rounded-policy rounded-tl-lg"])(
    "preserves style-object order for %s",
    (input) => {
      createDotConfig({ theme: { borderRadius: { policy: "10px 20px" } } });
      const topLeft = input.startsWith("rounded-tl") ? 10 : 8;
      const radius = { topLeft, topRight: 20, bottomRight: 10, bottomLeft: 20 };
      expect(nativeDot(input)).toEqual({
        borderTopLeftRadius: topLeft,
        borderTopRightRadius: 20,
        borderBottomRightRadius: 10,
        borderBottomLeftRadius: 20,
      });
      expect(
        dot(input, { target: "flutter" }).decoration?.borderRadius,
      ).toEqual(radius);
      expect(
        resolveToIR([{ name: "sample", input }])[0].border?.radius,
      ).toEqual(radius);
    },
  );

  it("retains scalar shape, important stripping and uniform emitter behavior", () => {
    expect(nativeDot("rounded-lg")).toEqual({ borderRadius: 8 });
    const radius = {
      topLeft: 20,
      topRight: 20,
      bottomRight: 20,
      bottomLeft: 20,
    };
    const style = { borderRadius: " 1rem 1rem !important" };
    expect(adaptNative(style, { remBase: 20 })).toEqual({
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      borderBottomRightRadius: 20,
      borderBottomLeftRadius: 20,
    });
    expect(
      adaptFlutter(style, { remBase: 20 }).decoration?.borderRadius,
    ).toEqual(radius);
    const ir = toIR("sample", "raw", style, { remBase: 20 });
    expect(ir.border?.radius).toEqual(radius);
    expect(new SwiftEmitter().emit(ir)).toContain(
      "RoundedRectangle(cornerRadius: 20)",
    );
  });

  it.each([
    "10px/20px",
    "10px 20%",
    "10px calc(5px + 1rem)",
    "10px -2px",
    "1px 2px 3px 4px 5px",
    "1px 1e999px",
  ])("omits an unrepresentable shorthand %s as a whole", (borderRadius) => {
    const style = { borderRadius, borderBottomRightRadius: "7px" };
    expect(adaptNative(style)).toEqual({ borderBottomRightRadius: 7 });
    expect(adaptFlutter(style)).toEqual({
      decoration: { borderRadius: { bottomRight: 7 } },
      _dropped: ["borderRadius"],
    });
    expect(toIR("sample", "raw", style).border?.radius).toEqual({
      bottomRight: 7,
    });
  });

  it.each(["10px/10px", "10px 20px / 10px 20px"])(
    "retains circular slash axes %s",
    (borderRadius) => {
      const values = borderRadius.includes("20px")
        ? [10, 20, 10, 20]
        : [10, 10, 10, 10];
      const n = adaptNative({ borderRadius });
      expect(
        corners.map((corner) => n[`border${corner}Radius`] ?? n.borderRadius),
      ).toEqual(values);
      const radius = {
        topLeft: values[0],
        topRight: values[1],
        bottomRight: values[2],
        bottomLeft: values[3],
      };
      expect(adaptFlutter({ borderRadius }).decoration?.borderRadius).toEqual(
        radius,
      );
      expect(toIR("sample", "raw", { borderRadius }).border?.radius).toEqual(
        radius,
      );
    },
  );

  it.each(["TopLeft", "TopRight", "BottomLeft", "BottomRight"])(
    "retains equivalent circular axes for %s",
    (corner) => {
      const property = `border${corner}Radius`,
        style = { [property]: "1rem 20px" };
      expect(adaptNative(style, { remBase: 20 })).toEqual({ [property]: 20 });
      const radius = { [corner[0].toLowerCase() + corner.slice(1)]: 20 };
      expect(
        adaptFlutter(style, { remBase: 20 }).decoration?.borderRadius,
      ).toEqual(radius);
      expect(
        toIR("sample", "raw", style, { remBase: 20 }).border?.radius,
      ).toEqual(radius);
    },
  );

  it.each(["TopLeft", "TopRight", "BottomLeft", "BottomRight"])(
    "does not collapse the two axes of %s",
    (corner) => {
      const property = `border${corner}Radius`,
        style = { [property]: "10px 20px" };
      expect(adaptNative(style)).toEqual({});
      expect(adaptFlutter(style)).toEqual({ _dropped: [property] });
      expect(toIR("sample", "raw", style).border?.radius).toBeUndefined();
    },
  );

  it.each(["0.28rem / 5.6px", "5.6px / 0.28rem"])(
    "retains circular shorthand despite conversion roundoff: %s",
    (borderRadius) => {
      const style = { borderRadius };
      const native = adaptNative(style, { remBase: 20 });
      for (const corner of corners)
        expect(native[`border${corner}Radius`]).toBeCloseTo(5.6, 12);
      const flutter = adaptFlutter(style, { remBase: 20 }).decoration
        ?.borderRadius;
      const ir = toIR("sample", "raw", style, { remBase: 20 }).border?.radius;
      for (const corner of [
        "topLeft",
        "topRight",
        "bottomRight",
        "bottomLeft",
      ] as const) {
        expect(flutter?.[corner]).toBeCloseTo(5.6, 12);
        expect(ir?.[corner]).toBeCloseTo(5.6, 12);
      }
    },
  );

  it.each(["0.28rem 5.6px", "5.6px 0.28rem"])(
    "retains a circular longhand despite conversion roundoff: %s",
    (borderTopLeftRadius) => {
      const style = { borderTopLeftRadius };
      expect(
        adaptNative(style, { remBase: 20 }).borderTopLeftRadius,
      ).toBeCloseTo(5.6, 12);
      expect(
        adaptFlutter(style, { remBase: 20 }).decoration?.borderRadius?.topLeft,
      ).toBeCloseTo(5.6, 12);
      expect(
        toIR("sample", "raw", style, { remBase: 20 }).border?.radius?.topLeft,
      ).toBeCloseTo(5.6, 12);
    },
  );

  it("keeps equivalent converted corners uniform for the existing Swift shape", () => {
    const ir = toIR(
      "sample",
      "raw",
      { borderRadius: "0.28rem 5.6px" },
      { remBase: 20 },
    );
    expect(new SwiftEmitter().emit(ir)).toContain(
      "RoundedRectangle(cornerRadius: 5.6)",
    );
    const nonuniform = toIR("sample", "raw", {
      borderRadius: "5.6px 5.60001px",
    });
    expect(new SwiftEmitter().emit(nonuniform)).not.toContain("clipShape");
  });

  it.each([
    "5.6px / 5.60001px",
    "0px / 1e-20px",
    "0.28rem / 5.7px",
    "-1px / -1px",
  ])(
    "keeps genuinely unequal or negative axes unsupported: %s",
    (borderRadius) => {
      const style = { borderRadius };
      expect(adaptNative(style, { remBase: 20 })).toEqual({});
      expect(adaptFlutter(style, { remBase: 20 })._dropped).toEqual([
        "borderRadius",
      ]);
      expect(
        toIR("sample", "raw", style, { remBase: 20 }).border?.radius,
      ).toBeUndefined();
    },
  );
});
