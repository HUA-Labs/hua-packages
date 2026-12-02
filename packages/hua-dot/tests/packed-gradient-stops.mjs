// Public recipe data roundtrip back to CSS checks stop fidelity, not Dart rendering.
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
const { PNG } = require(process.env.HUA_PNGJS_MODULE ?? "pngjs");
const sha = (value) => createHash("sha256").update(value).digest("hex");
const cases = [
  {
    name: "reversed-then-auto",
    css: "linear-gradient(to right, #ff0000 80%, #00ff00 20%, #0000ff, #ffffff)",
    stops: [0.8, 0.8, 0.9, 1],
  },
  {
    name: "reversed-then-two-auto",
    css: "linear-gradient(to right, #ff0000 60%, #00ff00 20%, #0000ff, #00ffff, #ffffff)",
    stops: [0.6, 0.6, 0.6 + 0.4 / 3, 0.6 + 0.8 / 3, 1],
  },
  {
    name: "increasing-auto-positive",
    css: "linear-gradient(to right, #ff0000 20%, #00ff00, #0000ff, #ffffff)",
    stops: [0.2, 0.2 + 0.8 / 3, 0.2 + 1.6 / 3, 1],
  },
  {
    name: "all-auto-positive",
    css: "linear-gradient(to right, #ff0000, #00ff00, #0000ff, #ffffff)",
  },
  {
    name: "public-token-reversed",
    input:
      "bg-gradient-to-r from-[#ff0000] from-80% via-[#00ff00] via-20% to-[#0000ff]",
    stops: [0.8, 0.8, 1],
  },
  {
    name: "public-token-positive",
    input: "bg-gradient-to-r from-[#ff0000] via-[#00ff00] via-30% to-[#0000ff]",
    stops: [0, 0.3, 1],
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
let server, browser;
try {
  const modules = {};
  for (const entry of ["@hua-labs/dot", "@hua-labs/dot/flutter"]) {
    const path = await realpath(require.resolve(entry));
    assert.ok(path.startsWith((await realpath(consumer)) + sep));
    result.entries[entry] = { path, sha256: sha(await readFile(path)) };
    modules[entry] = await import(pathToFileURL(path));
  }
  const root = modules["@hua-labs/dot"],
    flutter = modules["@hua-labs/dot/flutter"];
  const dist = resolve(result.entries["@hua-labs/dot"].path, "..");
  const html = `<!doctype html><meta charset="utf-8"><title>DOT gradient stop data</title><style>body{margin:32px;font:16px sans-serif}.sample{width:200px;height:32px;margin-bottom:20px}pre{white-space:pre-wrap}</style><h1>CSS and public Flutter recipe data</h1><p>Original CSS</p><div class="sample" id="original"></div><p>Recipe colors/stops expressed as CSS (not Flutter)</p><div class="sample" id="recipe"></div><pre></pre><script type="module">import{dot,adaptFlutter}from'/dot/index.mjs';window.observe=item=>{const web=item.input?dot(item.input):{backgroundImage:item.css};const recipe=JSON.parse(JSON.stringify(adaptFlutter(web)));const g=recipe.decoration.gradient;if(g.begin!=='centerLeft'||g.end!=='centerRight')throw Error('unexpected direction');const encoded='linear-gradient(to right, '+g.colors.map((c,i)=>c+(g.stops?' '+g.stops[i]*100+'%':'')).join(', ')+')';document.querySelector('#original').style.backgroundImage=web.backgroundImage;document.querySelector('#recipe').style.backgroundImage=encoded;document.querySelector('pre').textContent=JSON.stringify({input:item.input,original:web.backgroundImage,recipe},null,2);return{web,recipe,encoded,computedOriginal:getComputedStyle(document.querySelector('#original')).backgroundImage,computedRecipe:getComputedStyle(document.querySelector('#recipe')).backgroundImage};};window.ready=true;</script>`;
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
  const page = await browser.newPage({
    viewport: { width: 900, height: 750 },
    deviceScaleFactor: 1,
  });
  page.on("pageerror", (error) => result.errors.push(String(error)));
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await page.waitForFunction(() => window.ready);
  for (const item of cases) {
    const observed = await page.evaluate((item) => window.observe(item), item);
    const nodeRecipe = root.adaptFlutter(observed.web);
    assert.deepEqual(observed.recipe, nodeRecipe);
    const actual = nodeRecipe.decoration.gradient.stops;
    const stopMatch = item.stops
      ? actual?.length === item.stops.length &&
        actual.every((v, i) => Math.abs(v - item.stops[i]) < 1e-12)
      : actual === undefined;
    if (!stopMatch)
      result.mismatches.push({
        name: item.name + ":stop-data",
        actual,
        expected: item.stops,
      });
    if (item.input) {
      const wire = JSON.parse(
        flutter.serializeFlutterRecipeWire(
          flutter.createFlutterRecipeWire(item.input),
        ),
      );
      assert.deepEqual(wire.recipe, nodeRecipe);
      observed.wire = wire;
    }
    const originals = await page
      .locator("#original")
      .screenshot({ path: join(output, item.name + "-original.png") });
    const recipes = await page
      .locator("#recipe")
      .screenshot({ path: join(output, item.name + "-recipe.png") });
    const a = PNG.sync.read(originals),
      b = PNG.sync.read(recipes);
    assert.equal(a.width, b.width);
    assert.equal(a.height, b.height);
    let maxDifference = 0,
      differentSamples = 0;
    const samples = [];
    for (let x = 0; x < a.width; x++) {
      const i = (16 * a.width + x) * 4;
      const ap = Array.from(a.data.subarray(i, i + 3)),
        bp = Array.from(b.data.subarray(i, i + 3));
      const d = Math.max(...ap.map((v, c) => Math.abs(v - bp[c])));
      maxDifference = Math.max(maxDifference, d);
      if (d > 2) differentSamples++;
      if ([10, 100, 150, 165, 170, 180, 195].includes(x))
        samples.push({ x, original: ap, recipe: bp, difference: d });
    }
    if (differentSamples)
      result.mismatches.push({
        name: item.name + ":browser-data-roundtrip",
        maxDifference,
        differentSamples,
      });
    result.observations.push({
      name: item.name,
      ...observed,
      expectedStops: item.stops,
      stopMatch,
      maxDifference,
      differentSamples,
      samples,
      originalPNG: sha(originals),
      recipePNG: sha(recipes),
    });
    if (item.name === "reversed-then-auto")
      await page.screenshot({ path: join(output, "gradient.png") });
  }
  if (mode === "corrected") {
    const guide = await readFile(
      join(consumer, "node_modules/@hua-labs/dot/DETAILED_GUIDE.md"),
      "utf8",
    );
    const source = guide.match(
      /#### Gradient stop positions\s+[\s\S]*?```ts\n([\s\S]*?)```/u,
    )?.[1];
    assert.ok(source);
    result.guideSHA256 = sha(source);
    const file = join(consumer, "gradient-stops.mts");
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
    assert.ok(result.mismatches.length > 0, "baseline must expose mismatch");
  assert.deepEqual(result.errors, []);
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
