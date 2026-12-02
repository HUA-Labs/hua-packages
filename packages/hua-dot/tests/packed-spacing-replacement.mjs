// Actual public root/browser and native/Flutter/IR spacing data. No native renderer.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile, writeFile, mkdir, realpath } from "node:fs/promises";
import { resolve, join, dirname, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { createServer } from "node:http";

const [consumer, output, mode] = process.argv.slice(2);
assert.ok(consumer && output && ["baseline", "corrected"].includes(mode));
await mkdir(output);
await writeFile(
  join(output, "executed-runner.mjs"),
  await readFile(new URL(import.meta.url)),
  { flag: "wx" },
);
const require = createRequire(resolve(consumer, "package.json"));
const sha = (b) => createHash("sha256").update(b).digest("hex");
const config = {
  remBase: 16,
  theme: { spacing: { first: "10px 20px", last: "30px 40px" } },
};
const cases = [
  {
    name: "repeat-padding",
    input: "p-4 pl-0 p-8",
    property: "padding",
    expected: [32, 32, 32, 32],
  },
  {
    name: "repeat-margin",
    input: "m-4 mt-0 m-8",
    property: "margin",
    expected: [32, 32, 32, 32],
  },
  {
    name: "preceding-side",
    input: "pl-0 p-8",
    property: "padding",
    expected: [32, 32, 32, 32],
  },
  {
    name: "following-side",
    input: "p-8 pl-0",
    property: "padding",
    expected: [32, 32, 32, 0],
  },
  {
    name: "responsive",
    input: "p-4 pl-0 md:p-8",
    options: { breakpoint: "md" },
    property: "padding",
    expected: [32, 32, 32, 32],
  },
  {
    name: "dark",
    input: "p-4 pl-0 dark:p-8",
    options: { dark: true },
    property: "padding",
    expected: [32, 32, 32, 32],
  },
  {
    name: "dark-responsive",
    input: "dark:md:p-8 p-4 pl-0 md:p-6 dark:p-7",
    options: { dark: true, breakpoint: "md" },
    property: "padding",
    expected: [32, 32, 32, 32],
  },
  {
    name: "state",
    input: "hover:p-4 hover:pl-0 hover:p-8",
    state: "hover",
    property: "padding",
    expected: [32, 32, 32, 32],
  },
  {
    name: "state-responsive",
    input: "hover:p-4 hover:pl-0 md:hover:p-8",
    state: "hover",
    options: { breakpoint: "md" },
    property: "padding",
    expected: [32, 32, 32, 32],
  },
  {
    name: "compound",
    input: "p-first pl-0 p-last",
    property: "padding",
    expected: [30, 40, 30, 40],
  },
  {
    name: "unrelated-margin",
    input: "m-4 ml-0 p-4 pl-0 p-8",
    property: "padding",
    expected: [32, 32, 32, 32],
  },
];
const sides = ["Top", "Right", "Bottom", "Left"];
const inset = (object) => sides.map((side) => object?.[side.toLowerCase()]);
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
let browser, server;
try {
  const modules = {};
  for (const name of [
    "@hua-labs/dot",
    "@hua-labs/dot/native",
    "@hua-labs/dot/flutter",
    "@hua-labs/dot/codegen",
  ]) {
    const path = await realpath(require.resolve(name));
    assert.ok(path.startsWith((await realpath(consumer)) + sep));
    result.entries[name] = { path, sha256: sha(await readFile(path)) };
    modules[name] = await import(pathToFileURL(path));
  }
  const root = modules["@hua-labs/dot"],
    native = modules["@hua-labs/dot/native"],
    flutter = modules["@hua-labs/dot/flutter"],
    cg = modules["@hua-labs/dot/codegen"];
  for (const m of [root, native, flutter]) m.createDotConfig(config);
  const dist = dirname(result.entries["@hua-labs/dot"].path);
  const html = `<!doctype html><meta charset="utf-8"><style>body{font:14px sans-serif;margin:20px}.pair{display:flex;gap:12px;margin:8px}.box{width:100px;background:#bdf;outline:1px solid #345}h2{font-size:14px}</style><main></main><script type="module">import{dot,dotMap,createDotConfig}from'/dot/index.mjs';createDotConfig(${JSON.stringify(config)});window.sample=(c)=>{const style=c.state?dotMap(c.input,c.options)[c.state]:dot(c.input,c.options);const section=document.createElement('section');const title=document.createElement('h2');title.textContent=c.name;section.append(title);const pair=document.createElement('div');pair.className='pair';const actual=document.createElement('div'),reference=document.createElement('div');for(const el of [actual,reference]){el.className='box';el.textContent=c.name;pair.append(el)}Object.assign(actual.style,style);reference.style[c.property]=c.expected.map(n=>n+'px').join(' ');section.append(pair);document.querySelector('main').append(section);const read=(el)=>{const css=getComputedStyle(el);return ['Top','Right','Bottom','Left'].map(s=>parseFloat(css[c.property+s]))};return{style,actual:read(actual),reference:read(reference)}};window.ready=true;</script>`;
  await writeFile(join(output, "served.html"), html, { flag: "wx" });
  server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      if (url.pathname.startsWith("/dot/")) {
        const file = resolve(dist, url.pathname.slice(5));
        assert.ok(file.startsWith(dist + sep));
        res.setHeader("Content-Type", "text/javascript; charset=utf-8");
        res.end(await readFile(file));
      } else {
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.end(html);
      }
    } catch (e) {
      res.statusCode = 500;
      res.end(String(e));
    }
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  browser = await require("playwright").chromium.launch();
  result.browser = browser.version();
  const page = await browser.newPage({ viewport: { width: 700, height: 900 } });
  page.on("pageerror", (e) => result.errors.push(String(e)));
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await page.waitForFunction(() => window.ready);
  for (const c of cases) {
    const options = c.options ?? {};
    const web = c.state
      ? root.dotMap(c.input, options)[c.state]
      : root.dot(c.input, options);
    const n = c.state
      ? native.dotMap(c.input, options)[c.state]
      : native.dot(c.input, options);
    const f = c.state
      ? flutter.dotMap(c.input, options)[c.state]
      : flutter.dot(c.input, options);
    const ir = cg.toIR(c.name, c.input, web, { remBase: 16 });
    const nativeEdges = c.expected.map(() => 0);
    for (const [key, value] of Object.entries(n)) {
      if (key === c.property) nativeEdges.fill(value);
      else {
        const i = sides.findIndex((side) => key === c.property + side);
        if (i >= 0) nativeEdges[i] = value;
      }
    }
    const observed = await page.evaluate((c) => window.sample(c), c);
    check(c.name + ":browser", observed.actual, c.expected);
    check(c.name + ":reference", observed.reference, c.expected);
    check(c.name + ":native-data-order", nativeEdges, c.expected);
    check(c.name + ":flutter", inset(f[c.property]), c.expected);
    check(c.name + ":IR", inset(ir[c.property]), c.expected);
    check(c.name + ":browser-entry", observed.style, web);
    result.observations.push({
      name: c.name,
      web,
      native: n,
      flutter: f[c.property],
      IR: ir[c.property],
      browser: observed,
      expected: c.expected,
    });
  }
  const wire = flutter.createFlutterRecipeWire("p-4 pl-0 p-8");
  check(
    "wire-padding",
    JSON.parse(flutter.serializeFlutterRecipeWire(wire)).recipe.padding,
    { top: 32, right: 32, bottom: 32, left: 32 },
  );
  result.wire = wire;
  await page.screenshot({ path: join(output, "final.png"), fullPage: true });
  assert.deepEqual(result.errors, []);
  if (mode === "baseline") assert.ok(result.mismatches.length > 0);
  else assert.deepEqual(result.mismatches, []);
} catch (e) {
  result.failure = String(e.stack ?? e);
  process.exitCode = 1;
} finally {
  await browser?.close();
  if (server) await new Promise((done) => server.close(done));
  result.childrenClosed = true;
  await writeFile(
    join(output, "result.json"),
    JSON.stringify(result, null, 2) + "\n",
    { flag: "wx" },
  );
  console.log(
    JSON.stringify({
      observations: result.observations.length,
      mismatches: result.mismatches.length,
      errors: result.errors,
      failure: result.failure,
    }),
  );
}
