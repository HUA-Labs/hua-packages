import * as root from "@hua-labs/dot";
import * as native from "@hua-labs/dot/native";
import * as flutter from "@hua-labs/dot/flutter";
import { toIR, resolveToIR, SwiftEmitter } from "@hua-labs/dot/codegen";

export const config = {
  remBase: 20,
  theme: {
    fontSize: { sample: "20px", large: "40px", rem: "1.5rem" },
    lineHeight: {
      zero: "0%",
      half: "50%",
      decimal: "125.5%",
      sample: "150%",
      double: "250%",
      signed: "+150%",
      exponent: "15e1%",
      spaced: " 150% ",
      absolute: "40px",
    },
  },
} satisfies Parameters<typeof root.createDotConfig>[0];

type Case = { name: string; input: string; state?: "hover" };
export const cases: Case[] = [
  ...[
    "zero",
    "half",
    "decimal",
    "sample",
    "double",
    "signed",
    "exponent",
    "spaced",
  ].map((name) => ({ name, input: `text-sample leading-${name}` })),
  { name: "rem-context", input: "text-rem leading-sample" },
  {
    name: "state-font",
    input: "text-sample leading-sample hover:text-large",
    state: "hover",
  },
  {
    name: "state-leading",
    input: "text-sample leading-sample hover:leading-half",
    state: "hover",
  },
  { name: "fallback", input: "leading-sample" },
  { name: "unitless-control", input: "text-sample leading-normal" },
  { name: "absolute-control", input: "text-sample leading-absolute" },
];
for (const module of [root, native, flutter]) module.createDotConfig(config);

export function observe(c: Case) {
  const webMap = root.dotMap(c.input);
  const web = c.state
    ? { ...webMap.base, ...webMap[c.state] }
    : root.dot(c.input);
  const nativeMap = native.dotMap(c.input);
  const n = c.state
    ? { ...nativeMap.base, ...nativeMap[c.state] }
    : native.dot(c.input);
  const flutterMap = flutter.dotMap(c.input);
  const f = c.state
    ? {
        ...flutterMap.base,
        textStyle: {
          ...flutterMap.base.textStyle,
          ...flutterMap[c.state]?.textStyle,
        },
      }
    : flutter.dot(c.input);
  const ir = toIR(c.name, c.input, web, { remBase: 20 });
  return {
    web,
    native: n,
    flutter: f,
    IR: ir,
    Swift: new SwiftEmitter().emit(ir),
    pipeline: c.state
      ? null
      : resolveToIR([{ name: c.name, input: c.input }], { remBase: 20 })[0],
  };
}
export function wire() {
  return JSON.parse(
    flutter.serializeFlutterRecipeWire(
      flutter.createFlutterRecipeWire("text-sample leading-sample"),
    ),
  );
}
