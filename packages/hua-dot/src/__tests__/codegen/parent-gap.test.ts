import { afterEach, expect, it } from "vitest";
import { createDotConfig, dot } from "../../index";
import { dot as native } from "../../native";
import { createFlutterRecipeWire } from "../../flutter";
import {
  codegen,
  ComposeEmitter,
  resolveToIR,
  SwiftEmitter,
} from "../../codegen";

afterEach(() => createDotConfig());

it.each([
  ["gap-2", 8, 8],
  ["gap-x-4", undefined, 16],
  ["gap-y-0", 0, undefined],
  ["gap-4 gap-x-0", 16, 0],
  ["gap-x-4 gap-2", 8, 8],
  ["gap-4 gap-y-1 gap-0", 0, 0],
  ["!gap-2 gap-x-4", 8, 8],
  ["!gap-x-4 gap-2", 8, 16],
  ["gap-y-1 !gap-x-4 !gap-0", 0, 0],
  ["gap-[2.5px] gap-y-[1rem]", 16, 2.5],
] as const)(
  "passes %s to parents without adding edge space",
  (input, row, column) => {
    const rn = native(input);
    expect([rn.rowGap ?? rn.gap, rn.columnGap ?? rn.gap]).toEqual([
      row,
      column,
    ]);
    const recipe = createFlutterRecipeWire(input).recipe;
    expect(recipe.layout).toEqual({ rowGap: row, columnGap: column });
    expect(recipe.padding).toBeUndefined();
    const defs = [{ name: "list", input }];
    const kt = codegen(defs, new ComposeEmitter()).content;
    const swift = codegen(defs, new SwiftEmitter()).content;
    for (const [axis, n] of [
      ["Row", row],
      ["Column", column],
    ] as const) {
      const name = "dotList" + axis + "Gap";
      if (n === undefined) {
        expect(kt).not.toContain(name);
        expect(swift).not.toContain(name);
      } else {
        expect(kt).toContain("val " + name + " = " + n + ".dp");
        expect(swift).toContain(
          "static var " + name + ": CGFloat { " + n + " }",
        );
      }
    }
    expect(kt + swift).not.toContain(".padding(");
  },
);

it("keeps wrap axes independent and applies CSS pair order", () => {
  createDotConfig({ remBase: 20, theme: { spacing: { pair: "1rem 0" } } });
  expect(native("!gap-x-4 gap-pair")).toEqual({ rowGap: 20, columnGap: 16 });
  const input = "flex flex-row flex-wrap gap-pair";
  expect(createFlutterRecipeWire(input).recipe.layout).toMatchObject({
    direction: "row",
    wrap: true,
    rowGap: 20,
    columnGap: 0,
  });
  expect(
    resolveToIR([{ name: "list", input }], { remBase: 20 })[0].layout,
  ).toMatchObject({ rowGap: 20, columnGap: 0 });
});

it.each(["10%", "-1px", "1xpx", "1e999px", "5vh"])(
  "does not invent an absolute distance for %s",
  (v) => {
    const input = "gap-[" + v + "]";
    expect(dot(input).gap).toBe(v);
    const wire = createFlutterRecipeWire(input);
    expect(wire.recipe.layout).toBeUndefined();
    expect(wire.metadata.dropped).toContain("gap");
    expect(resolveToIR([{ name: "list", input }])[0].layout).toBeUndefined();
  },
);

it.each([
  ["gap-2 gap-x-[5%]", "columnGap", "rowGap", 8],
  ["gap-2 gap-y-[5vh]", "rowGap", "columnGap", 8],
  ["!gap-x-[5%] gap-0", "columnGap", "rowGap", 0],
  ["!gap-2 !gap-y-[5vh]", "rowGap", "columnGap", 8],
] as const)(
  "clears only the unresolved winning axis for %s",
  (input, lost, kept, n) => {
    const wire = createFlutterRecipeWire(input);
    expect(wire.metadata.dropped).toContain(lost);
    expect(wire.recipe.layout).toEqual({ [kept]: n });
    expect(wire.recipe.layout).not.toHaveProperty(lost);
    const defs = [{ name: "list", input }];
    expect(resolveToIR(defs)[0].layout).toStrictEqual({ [kept]: n });
    for (const emitter of [new ComposeEmitter(), new SwiftEmitter()]) {
      const src = codegen(defs, emitter).content;
      expect(src).not.toMatch(new RegExp("dotList" + lost, "i"));
      expect(src).toMatch(new RegExp("dotList" + kept, "i"));
    }
    const rn = native(input);
    expect(rn[kept] ?? rn.gap).toBe(n);
    expect(rn[lost] ?? rn.gap).toBe(lost === "columnGap" ? "5%" : undefined);
  },
);
