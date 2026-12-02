// Physical public opacity tokens → HTTP browser → native/Flutter/wire/codegen.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile, writeFile, mkdir, realpath } from "node:fs/promises";
import { resolve, join, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { createServer } from "node:http";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";

const [consumer, output, mode] = process.argv.slice(2);
assert.ok(consumer && output && ["baseline", "corrected"].includes(mode));
await mkdir(output);
await writeFile(
  join(output, "executed-runner.mjs"),
  await readFile(new URL(import.meta.url)),
  { flag: "wx" },
);
const require = createRequire(resolve(consumer, "package.json"));
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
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
const cases = [
  { value: "50%", expected: 0.5 },
  { value: "12.5%", expected: 0.125 },
  { value: "+1.25e1%", expected: 0.125 },
  { value: "150%", expected: 1 },
  { value: "-20%", expected: 0 },
  { value: "1.5", expected: 1 },
  { value: "-.25", expected: 0 },
  { value: ".35", expected: 0.35 },
  { value: "0%", expected: 0 },
  { value: "calc(25% + 25%)", expected: 0.5, omitted: true },
];
let browser, server;
try {
  const modules = {};
  for (const entry of [
    "@hua-labs/dot",
    "@hua-labs/dot/native",
    "@hua-labs/dot/flutter",
    "@hua-labs/dot/codegen",
  ]) {
    const file = await realpath(require.resolve(entry));
    assert.ok(file.startsWith((await realpath(consumer)) + sep));
    result.entries[entry] = { path: file, sha256: sha(await readFile(file)) };
    modules[entry] = await import(pathToFileURL(file));
  }
  const root = modules["@hua-labs/dot"],
    native = modules["@hua-labs/dot/native"],
    flutter = modules["@hua-labs/dot/flutter"],
    cg = modules["@hua-labs/dot/codegen"];
  const dist = resolve(result.entries["@hua-labs/dot"].path, "..");
  const html = `<!doctype html><meta charset="utf-8"><style>body{font:20px sans-serif;margin:40px;background:white}#sample{padding:32px;background:#123456;color:white}#description{white-space:pre-wrap}</style><h1>Public opacity token</h1><p id="description"></p><div id="sample">Configured opacity</div><script type="module">import{dot,createDotConfig}from'/dot/index.mjs';window.sample=(value)=>{createDotConfig({theme:{opacity:{policy:value}}});const el=document.querySelector('#sample');el.removeAttribute('style');Object.assign(el.style,dot('opacity-policy'));const opacity=Number(getComputedStyle(el).opacity);document.querySelector('#description').textContent=value+' → '+opacity;return{opacity,style:el.getAttribute('style')};};window.ready=true;</script>`;
  await writeFile(join(output, "served.html"), html, { flag: "wx" });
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
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
  page.on("pageerror", (error) => result.errors.push(String(error)));
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await page.waitForFunction(() => window.ready);
  for (const item of cases) {
    root.createDotConfig({ theme: { opacity: { policy: item.value } } });
    const input = "opacity-policy",
      web = root.dot(input),
      n = native.dot(input),
      f = flutter.dot(input);
    const ir = cg.resolveToIR([{ name: "sample", input }])[0];
    const wire = JSON.parse(
      flutter.serializeFlutterRecipeWire(
        flutter.createFlutterRecipeWire(input),
      ),
    );
    const css = await page.evaluate(
      (value) => window.sample(value),
      item.value,
    );
    assert.equal(
      css.opacity,
      item.expected,
      item.value + ": browser reference",
    );
    const expected = item.omitted ? undefined : css.opacity;
    for (const [name, actual] of Object.entries({
      native: n.opacity,
      flutter: f.opacity,
      wire: wire.recipe.opacity,
      IR: ir.opacity,
    }))
      check(item.value + ":" + name, actual, expected);
    const swift = new cg.SwiftEmitter().emit(ir),
      compose = new cg.ComposeEmitter().emit(ir);
    check(
      item.value + ":Swift",
      swift.includes(`.opacity(${item.expected})`),
      !item.omitted,
    );
    check(
      item.value + ":Compose",
      compose.includes(`.alpha(${item.expected}f)`),
      !item.omitted,
    );
    result.observations.push({
      ...item,
      web,
      native: n,
      flutter: f,
      wire,
      ir,
      css,
      swift,
      compose,
    });
  }
  root.createDotConfig();
  if (mode === "corrected") {
    const guide = await readFile(
      join(consumer, "node_modules/@hua-labs/dot/DETAILED_GUIDE.md"),
      "utf8",
    );
    const fence = guide.match(
      /#### Opacity scalars\s+[\s\S]*?```ts\n([\s\S]*?)```/u,
    )?.[1];
    assert.ok(fence);
    result.guideSha256 = sha(fence);
    const file = join(consumer, "opacity-scalars.mts");
    await writeFile(file, fence, { flag: "wx" });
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
    assert.deepEqual(result.mismatches, []);
  } else assert.ok(result.mismatches.length > 0);
  assert.deepEqual(result.errors, []);
  await page.evaluate(() => window.sample("50%"));
  await page.screenshot({ path: join(output, "opacity.png") });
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
