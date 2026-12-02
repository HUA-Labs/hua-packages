// Physical public entries → RN style data and canonical Flutter wire bytes.
// This is not Metro, a Dart consumer, native layout or device acceptance.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile, writeFile, mkdir, realpath } from "node:fs/promises";
import { resolve, join, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";

const [consumer, output, mode = "corrected"] = process.argv.slice(2);
assert.ok(consumer && output && ["baseline", "corrected"].includes(mode));
await mkdir(output);
const require = createRequire(resolve(consumer, "package.json"));
const sha = (value) => createHash("sha256").update(value).digest("hex");
const config = {
  remBase: 20,
  theme: {
    rotate: {
      quarter: "0.25turn",
      radian: "1.5707963267948966rad",
      gradian: "100grad",
    },
    skew: { quarter: "0.125turn" },
    scale: { half: "50%", twice: "200%" },
    spacing: {
      doubleRem: "2rem",
      em: "-1em",
      viewport: "10vh",
      invalid: "2ch",
    },
  },
};
const cases = [
  ["rotate-quarter", [{ rotate: "90deg" }], { rotate: Math.PI / 2 }],
  [
    "rotate-radian",
    [{ rotate: "1.5707963267948966rad" }],
    { rotate: Math.PI / 2 },
  ],
  ["rotate-gradian", [{ rotate: "90deg" }], { rotate: Math.PI / 2 }],
  [
    "scale-x-half scale-y-twice",
    [{ scaleX: 0.5 }, { scaleY: 2 }],
    { scaleX: 0.5, scaleY: 2 },
  ],
  ["translate-x-doubleRem", [{ translateX: 40 }], { translateX: 40 }],
  ["translate-y-em", [{ translateY: -20 }], { translateY: -20 }],
  ["translate-x-1/2", [{ translateX: "50%" }], undefined],
  ["translate-y-viewport", undefined, undefined],
  [
    "translate-x-invalid rotate-45",
    [{ rotate: "45deg" }],
    { rotate: Math.PI / 4 },
  ],
  ["skew-x-quarter", [{ skewX: "45deg" }], { skewX: Math.PI / 4 }],
  [
    "translate-x-4 -rotate-45 scale-110",
    [{ translateX: 16 }, { rotate: "-45deg" }, { scale: 1.1 }],
    { translateX: 16, rotate: -Math.PI / 4, scaleX: 1.1, scaleY: 1.1 },
  ],
];
const result = { mode, entries: {}, cases: [], mismatches: [], failure: null };
const check = (label, actual, expected) => {
  try {
    assert.deepEqual(actual, expected);
  } catch {
    result.mismatches.push({
      label,
      actual: actual ?? null,
      expected: expected ?? null,
    });
  }
};
try {
  const modules = {};
  for (const entry of [
    "@hua-labs/dot",
    "@hua-labs/dot/native",
    "@hua-labs/dot/flutter",
    "@hua-labs/dot/codegen",
  ]) {
    const path = await realpath(require.resolve(entry));
    assert.ok(
      path.startsWith((await realpath(consumer)) + sep),
      "physical package required",
    );
    result.entries[entry] = { path, sha256: sha(await readFile(path)) };
    modules[entry] = await import(pathToFileURL(path));
  }
  const root = modules["@hua-labs/dot"];
  const native = modules["@hua-labs/dot/native"];
  const flutter = modules["@hua-labs/dot/flutter"];
  for (const entry of [root, native, flutter]) entry.createDotConfig(config);
  for (const [input, rn, recipe] of cases) {
    const web = root.dot(input);
    const n = native.dot(input);
    const f = flutter.dot(input);
    const wire = flutter.serializeFlutterRecipeWire(
      flutter.createFlutterRecipeWire(input),
    );
    const parsed = JSON.parse(wire);
    result.cases.push({ input, web, native: n, flutter: f, wire });
    check(input + ":native", n.transform, rn);
    check(input + ":flutter", f.transform, recipe);
    check(input + ":root-native", root.dot(input, { target: "native" }), n);
    check(input + ":root-flutter", root.dot(input, { target: "flutter" }), f);
    check(input + ":wire", parsed.recipe, f);
    if (
      input.includes("viewport") ||
      input.includes("invalid") ||
      input.includes("1/2")
    ) {
      check(
        input + ":wire-dropped",
        parsed.metadata.dropped.includes("transform"),
        true,
      );
    }
  }
  // Changed adaptation also flows through state maps, variants and config/cache resets.
  const input = "translate-x-doubleRem hover:scale-half";
  result.stateMap = native.dotMap(input);
  check("map-base", result.stateMap.base.transform, [{ translateX: 40 }]);
  check("map-hover", result.stateMap.hover.transform, [{ scale: 0.5 }]);
  result.variant = native.dotVariants({
    base: "translate-x-doubleRem",
    variants: { small: { true: "scale-half" } },
  })({ small: true });
  check("variant", result.variant.transform, [{ scale: 0.5 }]);
  native.createDotConfig({ ...config, remBase: 10 });
  check("config-cache-reset", native.dot("translate-x-doubleRem").transform, [
    { translateX: 20 },
  ]);
  native.createDotConfig(config);
  const child = spawnSync(
    process.execPath,
    [
      "--conditions=react-native",
      "--input-type=module",
      "-e",
      `import{dot,createDotConfig}from'@hua-labs/dot';createDotConfig(${JSON.stringify(config)});console.log(JSON.stringify(dot('translate-x-doubleRem scale-half')))`,
    ],
    { cwd: consumer, encoding: "utf8", timeout: 10000 },
  );
  result.nativeCondition = {
    status: child.status,
    stdout: child.stdout,
    stderr: child.stderr,
  };
  assert.equal(child.status, 0, child.stderr);
  check("react-native-condition", JSON.parse(child.stdout).transform, [
    { translateX: 40 },
    { scale: 0.5 },
  ]);
  if (mode === "corrected") {
    const guide = await readFile(
      join(consumer, "node_modules/@hua-labs/dot/DETAILED_GUIDE.md"),
      "utf8",
    );
    const source = guide.match(
      /#### Adapter transform units\s+[\s\S]*?```ts\n([\s\S]*?)```/u,
    )?.[1];
    assert.ok(source, "exact packed Guide fence required");
    result.guideSHA256 = sha(source);
    const fixture = join(consumer, "adapter-transforms.mts");
    await writeFile(fixture, source, { flag: "wx" });
    const types = spawnSync(
      process.execPath,
      [
        require.resolve("typescript/bin/tsc"),
        "--strict",
        "--noEmit",
        "--skipLibCheck",
        "false",
        "--target",
        "ES2022",
        "--module",
        "NodeNext",
        "--moduleResolution",
        "NodeNext",
        "--types",
        "node",
        fixture,
      ],
      { cwd: consumer, encoding: "utf8", timeout: 30000 },
    );
    result.types = {
      status: types.status,
      stdout: types.stdout,
      stderr: types.stderr,
    };
    assert.equal(types.status, 0, types.stdout + types.stderr);
    // Reusing the extracted scalar helper must preserve the already accepted IR contract.
    result.ir = modules["@hua-labs/dot/codegen"].resolveToIR(
      [
        {
          name: "units",
          input: "rotate-quarter scale-half translate-x-doubleRem",
        },
      ],
      { remBase: 20 },
    );
    check("codegen-helper-reuse", result.ir[0].transform, {
      rotate: 90,
      scaleX: 0.5,
      scaleY: 0.5,
      translateX: 40,
    });
    assert.equal(
      result.mismatches.length,
      0,
      JSON.stringify(result.mismatches),
    );
  } else
    assert.ok(
      result.mismatches.length > 0,
      "baseline must retain actual defects",
    );
} catch (error) {
  result.failure = String(error.stack ?? error);
}
await writeFile(
  join(output, "result.json"),
  JSON.stringify(result, null, 2) + "\n",
  { flag: "wx" },
);
console.log(
  JSON.stringify({
    output,
    cases: result.cases.length,
    mismatches: result.mismatches.length,
    failure: result.failure,
  }),
);
if (result.failure) process.exitCode = 1;
