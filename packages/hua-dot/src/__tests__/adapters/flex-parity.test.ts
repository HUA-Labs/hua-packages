import { dot as web } from "../../index";
import { expect, it } from "vitest";
import { resolveToIR } from "../../codegen";
import { createFlutterRecipeWire } from "../../flutter";
import { dot } from "../../native";
import { adaptNative } from "../../adapters/native";

it.each([
  ["flex-1", 1, 1, "0%"],
  ["flex-auto", 1, 1, "auto"],
  ["flex-none", 0, 0, "auto"],
  ["flex-initial", 0, 1, "auto"],
  ["flex-1 grow-0 flex-auto", 1, 1, "auto"],
  ["basis-4 flex-none basis-1/2 grow", 1, 0, "50%"],
  ["flex-auto shrink-0 basis-0", 1, 0, 0],
  ["!basis-4 flex-1 basis-1/2", 1, 1, 16],
  ["!flex-none grow basis-4", 0, 0, "auto"],
  ["!flex-auto !shrink-0 !basis-[2rem]", 1, 0, 32],
  ["!grow !flex-none", 0, 0, "auto"],
] as const)(
  "resolves %s across native, IR and Flutter wire",
  (input, flexGrow, flexShrink, flexBasis) => {
    const fields = { flexGrow, flexShrink, flexBasis };
    expect(dot(input)).toEqual(fields);
    expect(resolveToIR([{ name: "child", input }])[0].flexChild).toMatchObject(
      fields,
    );
    expect(createFlutterRecipeWire(input).recipe.flexChild).toMatchObject({
      ...fields,
      flex: flexGrow,
    });
  },
);

it("distinguishes omission from zero and drops unsupported units", () => {
  const ir = (input: string) =>
    resolveToIR([{ name: "child", input }])[0].flexChild;
  expect(ir("shrink-0")).toEqual({ flexShrink: 0 });
  expect(ir("basis-0")).toEqual({ flexBasis: 0 });
  expect(ir("grow")).toEqual({ flexGrow: 1 });
  expect(ir("basis-[20vw]")).toBeUndefined();
  expect(dot("basis-[20vw]")).toEqual({});
  expect(createFlutterRecipeWire("basis-[20vw]").metadata.dropped).toContain(
    "flexBasis",
  );
  expect(adaptNative({ flex: -1 })).toEqual({ flex: -1 });
  expect(adaptNative({ flexBasis: "20px !important", flex: "none" })).toEqual({
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: 20,
  });
});

it.each([
  ["basis-20 grow", { flexBasis: 80, flexGrow: 1 }],
  [
    "basis-[120px] grow-2 shrink-10",
    { flexBasis: 120, flexGrow: 2, flexShrink: 10 },
  ],
  ["grow-[0.25] shrink-[0.25]", { flexGrow: 0.25, flexShrink: 0.25 }],
  [
    "grow-2 !grow-[0] grow shrink-10 flex-shrink-0",
    { flexGrow: 0, flexShrink: 0 },
  ],
  [
    "!grow-2 flex-none !shrink-10",
    { flexGrow: 2, flexShrink: 10, flexBasis: "auto" },
  ],
] as const)("preserves authored factors in %s", (input, fields) => {
  expect(dot(input)).toEqual(fields);
  expect(resolveToIR([{ name: "child", input }])[0].flexChild).toMatchObject(
    fields,
  );
  expect(createFlutterRecipeWire(input).recipe.flexChild).toMatchObject(fields);
});
it.each([
  "grow-",
  "shrink--1",
  "-grow",
  "-grow-0",
  "-flex-shrink-2",
  "grow-0.25",
  "grow-[-1]",
  "grow-[NaN]",
  "shrink-[Infinity]",
  "grow-[1px]",
  "basis-30",
  "grow-" + "9".repeat(400),
])("rejects %s", (input) => expect(web(input)).toEqual({}));

it.each([
  ["grow-[0.25] shrink-[0.25]", { flexGrow: 0.25, flexShrink: 0.25 }],
  ["flex-1 grow-[0.25]", { flexGrow: 0.25, flexShrink: 1, flexBasis: "0%" }],
  ["grow-0", { flexGrow: 0, flex: 0 }],
  ["grow", { flexGrow: 1, flex: 1, flexFit: "tight" }],
  [
    "grow-2 shrink-[0.25]",
    { flexGrow: 2, flexShrink: 0.25, flex: 2, flexFit: "tight" },
  ],
] as const)(
  "serializes only integer Flutter flex hints for %s",
  (input, expected) => {
    const wire = JSON.parse(JSON.stringify(createFlutterRecipeWire(input)));
    expect(wire.recipe.flexChild).toEqual(expected);
  },
);
