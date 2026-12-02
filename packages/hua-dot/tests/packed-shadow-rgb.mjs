// Physical public shadow input → browser CSS, adapter/wire data and emitted source.
// No native/device or target compiler acceptance is claimed by this consumer.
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
  ["rgba(17,34,51,0.5)", "#112233", 0.5],
  ["rgb(100% 20% 40% / 25%)", "#ff3366", 0.25],
  ["rgb(100%,20%,40%)", "#ff3366", 1],
  ["RGB(17 34 51 / .25)", "#112233", 0.25],
  ["rgb(17.4,34.4,51.4)", "#112233", 1],
  ["rgba(300,-20,51,2)", "#ff0033", 1],
  ["rgb(1e2 2e1 3e1 / 5e-1)", "#64141e", 0.5],
  ["rgb(17 34 51 / -20%)", "#112233", 0],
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
  const html = `<!doctype html><meta charset="utf-8"><title>DOT shadow RGB</title><style>body{font:16px sans-serif;margin:48px}#sample{width:240px;height:100px;background:white;border:1px solid #999}</style><h1>Public shadow color conversion</h1><p id="input"></p><div id="sample"></div><script type="module">import{dot}from'/dot/index.mjs';window.observe=input=>{document.querySelector('#input').textContent=input;const el=document.querySelector('#sample');el.removeAttribute('style');Object.assign(el.style,dot(input));return getComputedStyle(el).boxShadow;};window.ready=true;</script>`;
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
    const css = await page.evaluate((value) => window.observe(value), input);
    const cssColor = css.match(/rgba?\(([^)]+)\)/u)?.[1];
    assert.ok(cssColor, css);
    const numbers = cssColor.match(/[\d.]+/gu).map(Number);
    const rgb = [1, 3, 5].map((start) =>
      parseInt(hex.slice(start, start + 2), 16),
    );
    assert.ok(
      rgb.every((channel, index) => Math.abs(channel - numbers[index]) <= 0.5),
      css,
    );
    assert.ok(Math.abs((numbers[3] ?? 1) - alpha) < 0.0001, css);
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
    check(input + ":native", [n.shadowColor, n.shadowOpacity], [hex, alpha]);
    check(
      input + ":native-geometry",
      [n.shadowOffset, n.shadowRadius, n.elevation],
      [{ width: 0, height: 4 }, 3, 5],
    );
    const expectedColor = alpha < 1 ? `rgba(${rgb.join(", ")}, ${alpha})` : hex;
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
        color: hex,
        opacity: alpha,
        offsetX: 0,
        offsetY: 4,
        blur: 6,
        spread: 0,
      },
    ]);
    const swiftColor = `Color(hex: "${hex}")${alpha < 1 ? `.opacity(${alpha})` : ""}`;
    const composeColor = `Color(0xFF${hex.slice(1)})${alpha < 1 ? `.copy(alpha = ${alpha}f)` : ""}`;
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
    const input = "shadow-[0_4px_6px_rgb(100%_20%_40%_/_25%)]";
    result.ring = native.dot("ring-2 " + input);
    check(
      "native-ring-selection",
      [result.ring.shadowColor, result.ring.shadowOpacity],
      ["#ff3366", 0.25],
    );
    result.stateMap = native.dotMap("shadow-sm hover:" + input);
    check(
      "state-shadow",
      [result.stateMap.hover.shadowColor, result.stateMap.hover.shadowOpacity],
      ["#ff3366", 0.25],
    );
    const guide = await readFile(
      join(consumer, "node_modules/@hua-labs/dot/DETAILED_GUIDE.md"),
      "utf8",
    );
    const source = guide.match(
      /#### Absolute RGB shadow colors\s+[\s\S]*?```ts\n([\s\S]*?)```/u,
    )?.[1];
    assert.ok(source, "packed Guide fence required");
    result.guideSHA256 = sha(source);
    const file = join(consumer, "shadow-rgb.mts");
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
