import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, sep } from "node:path";
import { pathToFileURL } from "node:url";

const consumer = realpathSync(process.argv[2]);
const output = process.argv[3];
const mode = process.argv[4] ?? "corrected";
const require = createRequire(join(consumer, "package.json"));
const entries = {};
const modules = [];
for (const name of [
  "@hua-labs/dot",
  "@hua-labs/dot/native",
  "@hua-labs/dot/flutter",
  "@hua-labs/dot/codegen",
]) {
  const path = realpathSync(require.resolve(name));
  assert.ok(path.startsWith(consumer + sep));
  entries[name] = {
    path,
    sha256: createHash("sha256").update(readFileSync(path)).digest("hex"),
  };
  modules.push(await import(pathToFileURL(path)));
}
const [root, native, flutter, codegen] = modules;
const cases = [
  {
    name: "ordinary control",
    input: "text-one leading-pct",
    font: "20px",
    remBase: 16,
    fontPx: 20,
    factor: 1.5,
  },
  {
    name: "important font",
    input: "!text-one leading-pct",
    font: "20px",
    remBase: 16,
    fontPx: 20,
    factor: 1.5,
  },
  {
    name: "important leading control",
    input: "text-one !leading-pct",
    font: "20px",
    remBase: 16,
    fontPx: 20,
    factor: 1.5,
  },
  {
    name: "both important",
    input: "!text-one !leading-pct",
    font: "20px",
    remBase: 16,
    fontPx: 20,
    factor: 1.5,
  },
  {
    name: "important rem font",
    input: "!text-one leading-pct",
    font: "1.5rem",
    remBase: 20,
    fontPx: 30,
    factor: 1.5,
  },
  {
    name: "important state font",
    input: "text-one leading-pct hover:!text-two",
    font: "20px",
    remBase: 16,
    fontPx: 40,
    factor: 1.5,
    state: "hover",
  },
  {
    name: "important borrowed base",
    input: "!text-one leading-pct hover:leading-high",
    font: "20px",
    remBase: 16,
    fontPx: 20,
    factor: 2,
    state: "hover",
  },
  {
    name: "important unitless context",
    input: "!text-one leading-number",
    font: "1.5rem",
    remBase: 20,
    fontPx: 30,
    factor: 1.5,
  },
  {
    name: "important rem context for absolute px leading",
    input: "!text-one leading-fixed",
    font: "1.5rem",
    remBase: 20,
    fontPx: 30,
    factor: 1.5,
  },
  {
    name: "important rem context for absolute rem leading",
    input: "!text-one leading-fixed-rem",
    font: "1.5rem",
    remBase: 20,
    fontPx: 30,
    factor: 1.5,
  },
  {
    name: "borrowed important rem context for state absolute leading",
    input: "!text-one leading-pct hover:leading-fixed",
    font: "1.5rem",
    remBase: 20,
    fontPx: 30,
    factor: 1.5,
    state: "hover",
  },
];
const result = {
  mode,
  consumer,
  node: process.version,
  entries,
  observations: [],
  cacheConfig: null,
  failure: null,
  sourceAlias: false,
  installs: 0,
  sharedWrites: 0,
  interpretation:
    mode === "baseline"
      ? "completed RED observation, not product PASS"
      : "public data contract checks",
};
const near = (a, b) => typeof a === "number" && Math.abs(a - b) < 1e-10;
try {
  for (const c of cases) {
    root.createDotConfig({
      remBase: c.remBase,
      theme: {
        fontSize: { one: c.font, two: "40px" },
        lineHeight: {
          pct: "150%",
          high: "200%",
          number: "1.5",
          fixed: "45px",
          "fixed-rem": "2.25rem",
        },
      },
    });
    const webMap = root.dotMap(c.input);
    const nativeMap = native.dotMap(c.input);
    const flutterMap = flutter.dotMap(c.input);
    const rootNativeMap = root.dotMap(c.input, { target: "native" });
    const web = c.state
      ? { ...webMap.base, ...webMap[c.state] }
      : root.dot(c.input);
    const n = c.state
      ? { ...nativeMap.base, ...nativeMap[c.state] }
      : native.dot(c.input);
    const f = c.state
      ? { ...flutterMap.base.textStyle, ...flutterMap[c.state]?.textStyle }
      : flutter.dot(c.input).textStyle;
    const viaRoot = c.state
      ? { ...rootNativeMap.base, ...rootNativeMap[c.state] }
      : root.dot(c.input, { target: "native" });
    const directNative = root.adaptNative(web, { remBase: c.remBase });
    const directFlutter = root.adaptFlutter(web, {
      remBase: c.remBase,
    }).textStyle;
    const ir = codegen.toIR(c.name, c.input, web, {
      remBase: c.remBase,
    }).typography;
    const wire = c.state
      ? null
      : flutter.createFlutterRecipeWire(c.input).recipe.textStyle;
    const pass =
      [n, viaRoot, directNative].every(
        (v) =>
          near(v.fontSize, c.fontPx) && near(v.lineHeight, c.fontPx * c.factor),
      ) &&
      [f, directFlutter, ...(wire ? [wire] : [])].every(
        (v) => near(v.fontSize, c.fontPx) && near(v.height, c.factor),
      ) &&
      near(ir?.fontSize, c.fontPx) &&
      near(ir?.lineHeight, c.factor);
    result.observations.push({
      ...c,
      web,
      native: n,
      rootNative: viaRoot,
      directNative,
      flutter: f,
      directFlutter,
      wire,
      ir,
      pass,
    });
  }

  const input = "!text-one leading-pct";
  root.createDotConfig({
    cache: true,
    remBase: 20,
    theme: { fontSize: { one: "1.5rem" }, lineHeight: { pct: "150%" } },
  });
  const first = native.dot(input);
  const hit = native.dot(input);
  const firstWeb = root.dot(input, { target: "web" });
  const firstFlutter = flutter.dot(input);
  root.createDotConfig({
    cache: true,
    remBase: 10,
    runtime: "flutter",
    theme: { fontSize: { one: "2rem" }, lineHeight: { pct: "150%" } },
  });
  const nextNative = native.dot(input);
  const nextDefault = root.dot(input);
  root.clearDotCache();
  const afterClear = native.dot(input);
  result.cacheConfig = {
    first,
    hit,
    sameInputHitIdentity: first === hit,
    firstWeb,
    firstFlutter,
    nextNative,
    nextDefault,
    afterClear,
    pass:
      first === hit &&
      first !== nextNative &&
      first.lineHeight === 45 &&
      firstWeb.fontSize === "1.5rem !important" &&
      firstFlutter.textStyle.height === 1.5 &&
      nextNative.fontSize === 20 &&
      nextNative.lineHeight === 30 &&
      nextDefault.textStyle.fontSize === 20 &&
      nextDefault.textStyle.height === 1.5 &&
      afterClear.fontSize === 20 &&
      afterClear.lineHeight === 30,
  };
  result.mismatches = result.observations.filter((o) => !o.pass).length;
  if (mode === "baseline") assert.ok(result.mismatches > 0);
  else {
    assert.equal(result.mismatches, 0);
    assert.equal(result.cacheConfig.pass, true);
  }
} catch (error) {
  result.failure = error.stack;
  process.exitCode = 1;
} finally {
  root.createDotConfig();
  writeFileSync(output, JSON.stringify(result, null, 2) + "\n", { flag: "wx" });
  console.log(
    JSON.stringify({
      mode,
      observations: result.observations.length,
      mismatches: result.mismatches,
      cacheConfigPass: result.cacheConfig?.pass,
      failure: result.failure,
    }),
  );
}
