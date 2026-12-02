// Physical package shadow lengths → actual browser CSS and public numeric targets.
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
  {
    name: "px-positive",
    base: 16,
    shadow: "0 4px 8px 2px #112233",
    lengths: [0, 4, 8, 2],
  },
  {
    name: "rem-default",
    base: 16,
    shadow: "0 .25rem .5rem .125rem #112233",
    lengths: [0, 4, 8, 2],
  },
  {
    name: "rem-custom",
    base: 20,
    shadow: "-.5rem 1rem 1.5rem -.25rem #112233",
    lengths: [-10, 20, 30, -5],
  },
  {
    name: "em-convention",
    base: 20,
    shadow: "1em .5em .75em .25em #112233",
    lengths: [20, 10, 15, 5],
  },
  {
    name: "mixed-custom",
    base: 37,
    shadow: "2px -.5rem 1rem 0 #112233",
    lengths: [2, -18.5, 37, 0],
  },
  {
    name: "configured-token",
    base: 20,
    configured: true,
    shadow: ".5rem 1rem 2rem .25rem rgba(17,34,51,.5)",
    lengths: [10, 20, 40, 5],
  },
];
const result = {
  mode,
  node: process.version,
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
let browser, server;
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
  const root = modules["@hua-labs/dot"],
    native = modules["@hua-labs/dot/native"],
    flutter = modules["@hua-labs/dot/flutter"],
    cg = modules["@hua-labs/dot/codegen"];
  const dist = resolve(result.entries["@hua-labs/dot"].path, "..");
  const html = `<!doctype html><meta charset="utf-8"><title>DOT shadow lengths</title><style>body{font-family:sans-serif;margin:64px}#sample{width:240px;height:100px;background:white;border:1px solid #999}</style><h1>Public shadow length conversion</h1><p id="input"></p><div id="sample"></div><script type="module">import{dot,createDotConfig}from'/dot/index.mjs';window.observe=({input,config})=>{createDotConfig(config);document.documentElement.style.fontSize=config.remBase+'px';document.body.style.fontSize=config.remBase+'px';document.querySelector('#input').textContent=input;const el=document.querySelector('#sample');el.removeAttribute('style');Object.assign(el.style,dot(input));return getComputedStyle(el).boxShadow;};window.ready=true;</script>`;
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
  const page = await browser.newPage({ viewport: { width: 900, height: 650 } });
  page.on("pageerror", (error) => result.errors.push(String(error)));
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await page.waitForFunction(() => window.ready);
  for (const item of cases) {
    const { name, base, shadow, lengths } = item;
    const input = item.configured
      ? "shadow-proof"
      : `shadow-[${shadow.replaceAll(" ", "_")}]`;
    const config = { remBase: base, theme: { shadows: { proof: shadow } } };
    root.createDotConfig(config);
    native.createDotConfig(config);
    flutter.createDotConfig(config);
    const css = await page.evaluate((value) => window.observe(value), {
      input,
      config,
    });
    const cssLengths = [...css.matchAll(/([+-]?(?:\d*\.)?\d+)px/gu)].map((m) =>
      Number(m[1]),
    );
    assert.deepEqual(cssLengths, lengths, `browser CSS reference: ${name}`);
    const n = native.dot(input),
      f = flutter.dot(input);
    const wire = JSON.parse(
      flutter.serializeFlutterRecipeWire(
        flutter.createFlutterRecipeWire(input),
      ),
    );
    const definitions = [{ name: "sample", input }];
    const ir = cg.resolveToIR(definitions, { remBase: base })[0];
    const swift = cg.codegen(definitions, new cg.SwiftEmitter(), {
      remBase: base,
    }).content;
    const compose = cg.codegen(definitions, new cg.ComposeEmitter(), {
      remBase: base,
    }).content;
    const swiftLine = swift
      .split("\n")
      .find((line) => line.includes(".shadow(color:"));
    const composeLine = compose
      .split("\n")
      .find((line) => line.includes(".shadow(elevation"));
    result.observations.push({
      name,
      input,
      base,
      css,
      cssLengths,
      native: n,
      flutter: f,
      wire,
      shadows: ir.shadows,
      swiftLine,
      composeLine,
    });
    const [x, y, blur, spread] = lengths;
    check(
      name + ":native",
      [n.shadowOffset, n.shadowRadius, n.elevation],
      [
        { width: x, height: y },
        blur / 2,
        Math.min(Math.round(blur * 0.5 + Math.abs(y) * 0.5), 24),
      ],
    );
    const fs = f.decoration?.boxShadow?.[0];
    check(
      name + ":flutter",
      [fs?.offset, fs?.blurRadius, fs?.spreadRadius],
      [{ dx: x, dy: y }, blur, spread],
    );
    check(name + ":wire", wire.recipe, f);
    const s = ir.shadows?.[0];
    check(name + ":IR", [s?.offsetX, s?.offsetY, s?.blur, s?.spread], lengths);
    check(
      name + ":swift-source",
      swiftLine?.includes(`radius: ${blur / 2}, x: ${x}, y: ${y})`),
      true,
    );
    check(
      name + ":compose-source",
      composeLine?.includes(
        `elevation = ${Math.max(1, Math.round(blur / 2))}.dp`,
      ),
      true,
    );
    check(
      name + ":direct-native",
      root.adaptNative(root.dot(input), { remBase: base }),
      n,
    );
    check(
      name + ":direct-flutter",
      root.adaptFlutter(root.dot(input), { remBase: base }),
      f,
    );
  }
  if (mode === "corrected") {
    root.createDotConfig({ remBase: 20 });
    const input = "shadow-[0_1rem_2rem_#112233]";
    const ring = native.dot("ring-2 " + input);
    const states = native.dotMap("shadow-sm hover:" + input);
    result.boundaries = { ring, states };
    check(
      "ring-keeps-real-shadow",
      [ring.shadowOffset, ring.shadowRadius],
      [{ width: 0, height: 20 }, 20],
    );
    check(
      "independent-hover",
      [states.hover.shadowOffset, states.hover.shadowRadius],
      [{ width: 0, height: 20 }, 20],
    );
    // Direct adapters and each public subpath have already consumed the same remBase.
    const guide = await readFile(
      join(consumer, "node_modules/@hua-labs/dot/DETAILED_GUIDE.md"),
      "utf8",
    );
    const source = guide.match(
      /#### Shadow length units\s+[\s\S]*?```ts\n([\s\S]*?)```/u,
    )?.[1];
    assert.ok(source, "packed Guide fence required");
    result.guideSHA256 = sha(source);
    const file = join(consumer, "shadow-lengths.mts");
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
