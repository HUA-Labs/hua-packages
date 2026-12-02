// Public configured spacing → browser edges → native/Flutter/wire/IR.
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
  {
    name: "two-padding",
    input: "p-policy",
    property: "padding",
    value: "10px 20px",
    expected: [10, 20, 10, 20],
  },
  {
    name: "three-margin",
    input: "m-policy",
    property: "margin",
    value: "1rem 2rem 3rem",
    expected: [20, 40, 60, 40],
  },
  {
    name: "four-margin",
    input: "m-policy",
    property: "margin",
    value: "1rem -2px .5em 0",
    expected: [20, -2, 10, 0],
  },
  {
    name: "preceding-longhand",
    input: "pl-8 p-policy",
    property: "padding",
    value: "10px 20px",
    expected: [10, 20, 10, 20],
  },
  {
    name: "following-longhand",
    input: "p-policy pl-8",
    property: "padding",
    value: "10px 20px",
    expected: [10, 20, 10, 32],
  },
  {
    name: "single-positive",
    input: "p-4",
    property: "padding",
    value: "10px 20px",
    expected: [16, 16, 16, 16],
  },
  {
    name: "relative-omission",
    input: "p-policy",
    property: "padding",
    value: "10px 20%",
    expected: [10, 80, 10, 80],
    omitted: true,
  },
  {
    name: "expression-omission",
    input: "p-policy",
    property: "padding",
    value: "10px calc(5px + 1rem)",
    expected: [10, 25, 10, 25],
    omitted: true,
  },
];
const sides = ["Top", "Right", "Bottom", "Left"];
const edges = (object) =>
  object && sides.map((side) => object[side.toLowerCase()]);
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
  const html = `<!doctype html><meta charset="utf-8"><style>html{font-size:20px}body{font:20px sans-serif;margin:40px}.host{width:400px;display:flow-root;background:#e5edf5}#sample{border:2px solid #234;background:#fff}#description{white-space:pre-wrap}</style><h1>Spacing shorthand</h1><p id="description"></p><div class="host"><div id="sample">Public configured token</div></div><script type="module">import{dot,createDotConfig}from'/dot/index.mjs';window.sample=({input,value,property})=>{createDotConfig({remBase:20,theme:{spacing:{policy:value}}});const el=document.querySelector('#sample');el.removeAttribute('style');Object.assign(el.style,dot(input));const css=getComputedStyle(el);const edges=['Top','Right','Bottom','Left'].map(side=>parseFloat(css[property+side]));document.querySelector('#description').textContent=input+' / '+value+'\\n'+JSON.stringify(edges);return{edges,style:el.getAttribute('style')};};window.ready=true;</script>`;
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
  const page = await browser.newPage({ viewport: { width: 850, height: 650 } });
  page.on("pageerror", (error) => result.errors.push(String(error)));
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await page.waitForFunction(() => window.ready);
  for (const item of cases) {
    root.createDotConfig({
      remBase: 20,
      theme: { spacing: { policy: item.value } },
    });
    const web = root.dot(item.input),
      n = native.dot(item.input),
      f = flutter.dot(item.input),
      ir = cg.resolveToIR([{ name: "sample", input: item.input }], {
        remBase: 20,
      })[0];
    const wire = JSON.parse(
      flutter.serializeFlutterRecipeWire(
        flutter.createFlutterRecipeWire(item.input),
      ),
    );
    const css = await page.evaluate((item) => window.sample(item), item);
    assert.deepEqual(
      css.edges,
      item.expected,
      item.name + ": browser reference",
    );
    if (item.omitted) {
      check(
        item.name + ":native",
        Object.keys(n).filter((k) => k.startsWith(item.property)),
        [],
      );
      check(item.name + ":flutter", f[item.property], undefined);
      check(item.name + ":IR", ir[item.property], undefined);
      check(
        item.name + ":wire-dropped",
        wire.metadata.dropped.includes(item.property),
        true,
      );
    } else {
      check(
        item.name + ":native",
        sides.map((s) => n[item.property + s] ?? n[item.property]),
        css.edges,
      );
      check(item.name + ":flutter", edges(f[item.property]), css.edges);
      check(item.name + ":wire", edges(wire.recipe[item.property]), css.edges);
      check(item.name + ":IR", edges(ir[item.property]), css.edges);
    }
    result.observations.push({
      ...item,
      web,
      native: n,
      flutter: f,
      wire,
      ir,
      css,
      swift: new cg.SwiftEmitter().emit(ir),
      compose: new cg.ComposeEmitter().emit(ir),
    });
  }
  root.createDotConfig();
  if (mode === "corrected") {
    const guide = await readFile(
      join(consumer, "node_modules/@hua-labs/dot/DETAILED_GUIDE.md"),
      "utf8",
    );
    const fence = guide.match(
      /#### Absolute spacing shorthands\s+[\s\S]*?```ts\n([\s\S]*?)```/u,
    )?.[1];
    assert.ok(fence);
    result.guideSha256 = sha(fence);
    const file = join(consumer, "spacing-shorthand.mts");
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
  await page.screenshot({ path: join(output, "spacing.png") });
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
