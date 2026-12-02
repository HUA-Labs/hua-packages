// Physical public shadow input → browser CSS, adapter/wire data and emitted source.
// No native/device or target compiler acceptance is claimed by this consumer.
// Native/Flutter exact-field changes include canonicalization, not proven renderer failures.
// Compare CSS serialization with a same-browser literal control; do not infer numeric precision.
// Existing alpha-hex fields and emitter multiplication are positive controls, not defects.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile, writeFile, mkdir, realpath } from "node:fs/promises";
import { resolve, join, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { createServer } from "node:http";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";

const [consumer, output, mode = "corrected"] = process.argv.slice(2);
assert.ok(consumer && output && ["baseline", "corrected"].includes(mode));
await mkdir(output);
await writeFile(
  join(output, "executed-runner.mjs"),
  await readFile(new URL(import.meta.url)),
  { flag: "wx" },
);
const require = createRequire(resolve(consumer, "package.json"));
const sha = (value) => createHash("sha256").update(value).digest("hex");
const cases = [
  ["#ff336680", "#ff3366", 128 / 255],
  ["#f368", "#ff3366", 136 / 255],
  ["#ABC8", "#aabbcc", 136 / 255],
  ["#0000", "#000000", 0],
  ["transparent", "#000000", 0],
  ["TRANSPARENT", "#000000", 0],
  ["#ff3366", "#ff3366", 1],
  ["rgba(17,34,51,0.5)", "#112233", 0.5],
];
const result = {
  mode,
  entries: {},
  observations: [],
  mismatches: [],
  errors: [],
  failure: null,
};
const check = (name, actual, expected) => {
  try {
    assert.deepEqual(actual, expected);
  } catch {
    result.mismatches.push({ name, actual, expected });
  }
};
let browser;
let server;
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
  const cg = modules["@hua-labs/dot/codegen"];
  const dist = resolve(result.entries["@hua-labs/dot"].path, "..");
  const html = `<!doctype html><meta charset="utf-8"><title>DOT shadow alpha</title><style>body{font:16px sans-serif;margin:48px}#sample{width:240px;height:100px;background:white;border:1px solid #999}</style><h1>Public shadow alpha conversion</h1><p id="input"></p><div id="sample"></div><script type="module">import{dot}from'/dot/index.mjs';window.observe=({input,literal,recipe})=>{document.querySelector('#input').textContent=input;const el=document.querySelector('#sample');el.removeAttribute('style');Object.assign(el.style,dot(input));const rootCSS=getComputedStyle(el).boxShadow;const reference=document.createElement('div');document.body.append(reference);reference.style.boxShadow=literal;const literalCSS=getComputedStyle(reference).boxShadow;reference.style.boxShadow=recipe;const recipeCSS=getComputedStyle(reference).boxShadow;reference.remove();return{rootCSS,literalCSS,recipeCSS};};window.ready=true;</script>`;
  server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://127.0.0.1");
      if (url.pathname.startsWith("/dot/")) {
        const file = resolve(dist, url.pathname.slice(5));
        assert.ok(file.startsWith(dist + sep));
        res.setHeader("content-type", "text/javascript; charset=utf-8");
        res.end(await readFile(file));
      } else {
        res.setHeader("content-type", "text/html; charset=utf-8");
        res.end(html);
      }
    } catch (error) {
      res.statusCode = 500;
      res.end(String(error));
    }
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  browser = await require("playwright").chromium.launch();
  result.browser = browser.version();
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  page.on("pageerror", (error) => result.errors.push(String(error)));
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await page.waitForFunction(() => window.ready);
  for (const [color, hex, alpha] of cases) {
    const input = `shadow-[0_4px_6px_${color.replaceAll(" ", "_")}]`;
    const definition = [{ name: "sample", input }];
    const rgb = [1, 3, 5].map((start) =>
      parseInt(hex.slice(start, start + 2), 16),
    );
    const alphaHex = color.startsWith("#") && [5, 9].includes(color.length);
    // Preserve the existing hex representation; only transparent needs correction.
    const fieldColor = alphaHex ? color : hex;
    const fieldOpacity = alphaHex ? 1 : alpha;
    const n = native.dot(input);
    const f = flutter.dot(input);
    const wire = JSON.parse(
      flutter.serializeFlutterRecipeWire(
        flutter.createFlutterRecipeWire(input),
      ),
    );
    const ir = cg.resolveToIR(definition)[0];
    const swift = cg.codegen(definition, new cg.SwiftEmitter()).content;
    const compose = cg.codegen(definition, new cg.ComposeEmitter()).content;
    const swiftLine = swift
      .split("\n")
      .find((line) => line.includes(".shadow(color:"));
    const composeLine = compose
      .split("\n")
      .find((line) => line.includes("ambientColor ="));
    const recipeColor = f.decoration?.boxShadow?.[0]?.color;
    const css = await page.evaluate((value) => window.observe(value), {
      input,
      literal: `0 4px 6px ${color}`,
      recipe: `0 4px 6px ${recipeColor}`,
    });
    assert.notEqual(
      css.literalCSS,
      "none",
      "literal control must be valid CSS",
    );
    assert.equal(css.rootCSS, css.literalCSS, "root must preserve CSS color");
    check(input + ":recipe-css", css.recipeCSS, css.literalCSS);
    result.observations.push({
      input,
      css,
      native: n,
      flutter: f,
      wire,
      shadows: ir.shadows,
      swiftLine,
      composeLine,
    });
    check(
      input + ":native",
      [n.shadowColor, n.shadowOpacity],
      [fieldColor, fieldOpacity],
    );
    check(
      input + ":native-geometry",
      [n.shadowOffset, n.shadowRadius, n.elevation],
      [{ width: 0, height: 4 }, 3, 5],
    );
    const expectedColor = alphaHex
      ? color
      : alpha < 1
        ? `rgba(${rgb.join(", ")}, ${alpha})`
        : hex;
    check(input + ":flutter", f.decoration?.boxShadow, [
      {
        color: expectedColor,
        offset: { dx: 0, dy: 4 },
        blurRadius: 6,
        spreadRadius: 0,
      },
    ]);
    check(input + ":wire", wire.recipe, f);
    check(input + ":IR", ir.shadows, [
      {
        color: fieldColor,
        opacity: fieldOpacity,
        offsetX: 0,
        offsetY: 4,
        blur: 6,
        spread: 0,
      },
    ]);
    const emittedAlpha = Number(alpha.toFixed(4));
    const emittedHex = alphaHex ? (color === "#ABC8" ? "#AABBCC" : hex) : hex;
    const swiftColor = `Color(hex: "${emittedHex}")${alpha < 1 ? `.opacity(${emittedAlpha})` : ""}`;
    const composeColor = `Color(0xFF${emittedHex.slice(1)})${alpha < 1 ? `.copy(alpha = ${emittedAlpha}f)` : ""}`;
    check(
      input + ":swift-source",
      swiftLine?.includes(`color: ${swiftColor},`),
      true,
    );
    check(
      input + ":compose-source",
      composeLine?.includes(
        `ambientColor = ${composeColor}, spotColor = ${composeColor}`,
      ),
      true,
    );
    check(input + ":direct-native", root.adaptNative(root.dot(input)), n);
    check(input + ":direct-flutter", root.adaptFlutter(root.dot(input)), f);
  }
  if (mode === "corrected") {
    const input = "shadow-[0_4px_6px_transparent]";
    result.ring = native.dot("ring-2 " + input);
    check(
      "native-ring-selection",
      [result.ring.shadowColor, result.ring.shadowOpacity],
      ["#000000", 0],
    );
    result.stateMap = native.dotMap("shadow-sm hover:" + input);
    check(
      "state-shadow",
      [result.stateMap.hover.shadowColor, result.stateMap.hover.shadowOpacity],
      ["#000000", 0],
    );
    const guide = await readFile(
      join(consumer, "node_modules/@hua-labs/dot/DETAILED_GUIDE.md"),
      "utf8",
    );
    const source = guide.match(
      /#### Transparent shadow colors\s+[\s\S]*?```ts\n([\s\S]*?)```/u,
    )?.[1];
    assert.ok(source, "packed Guide fence required");
    result.guideSHA256 = sha(source);
    const file = join(consumer, "shadow-alpha.mts");
    await writeFile(file, source, { flag: "wx" });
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
        file,
      ],
      { cwd: consumer, encoding: "utf8", timeout: 30000 },
    );
    result.types = {
      status: types.status,
      stdout: types.stdout,
      stderr: types.stderr,
    };
    assert.equal(types.status, 0, types.stdout + types.stderr);
    assert.equal(
      result.mismatches.length,
      0,
      JSON.stringify(result.mismatches),
    );
  } else
    assert.ok(
      result.mismatches.length > 0,
      "baseline must expose actual mismatches",
    );
  assert.deepEqual(result.errors, []);
  await page.screenshot({ path: join(output, "shadow.png") });
} catch (error) {
  result.failure = String(error.stack ?? error);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  if (server) await new Promise((done) => server.close(done));
  result.ownedChildrenClosed = true;
  await writeFile(
    join(output, "result.json"),
    JSON.stringify(result, null, 2) + "\n",
    { flag: "wx" },
  );
  console.log(
    JSON.stringify({
      output,
      observations: result.observations.length,
      mismatches: result.mismatches.length,
      errors: result.errors,
      failure: result.failure,
    }),
  );
}
