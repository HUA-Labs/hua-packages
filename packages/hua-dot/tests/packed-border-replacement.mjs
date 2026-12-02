// Actual packed public entries and Chromium; native/Flutter/IR are data evidence.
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
const families = {
  width: {
    key: "borderWidth",
    props: [
      "borderTopWidth",
      "borderRightWidth",
      "borderBottomWidth",
      "borderLeftWidth",
    ],
    web: "8px",
    native: 8,
    input: "border-2 border-l-4 border-8",
    layer: "border-2 border-l-4 md:border-8",
  },
  color: {
    key: "borderColor",
    props: [
      "borderTopColor",
      "borderRightColor",
      "borderBottomColor",
      "borderLeftColor",
    ],
    web: "#22c55e",
    native: "#22c55e",
    input: "border-[#ef4444] border-l-[#3b82f6] border-[#22c55e]",
    layer: "border-[#ef4444] border-l-[#3b82f6] md:border-[#22c55e]",
  },
  radius: {
    key: "borderRadius",
    props: [
      "borderTopLeftRadius",
      "borderTopRightRadius",
      "borderBottomRightRadius",
      "borderBottomLeftRadius",
    ],
    web: "16px",
    native: 16,
    input: "rounded rounded-tl-lg rounded-2xl",
    layer: "rounded rounded-tl-lg md:rounded-2xl",
  },
};
const cases = Object.entries(families).flatMap(([family, f]) => [
  { name: family + "-repeat", family, input: f.input },
  {
    name: family + "-responsive",
    family,
    input: f.layer,
    options: { breakpoint: "md" },
  },
  {
    name: family + "-state",
    family,
    input: f.input
      .split(" ")
      .map((s) => "hover:" + s)
      .join(" "),
    state: "hover",
  },
]);
cases.push(
  {
    name: "preceding-width",
    family: "width",
    input: "border-l-4 border-2",
    value: "2px",
    numeric: 2,
  },
  {
    name: "following-width",
    family: "width",
    input: "border-8 border-l-4",
    side: "borderLeftWidth",
    sideValue: "4px",
    sideNumeric: 4,
  },
  {
    name: "dark-color",
    family: "color",
    input: "border-[#ef4444] border-l-[#3b82f6] dark:border-[#22c55e]",
    options: { dark: true },
  },
);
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
  for (const m of [root, native, flutter]) m.createDotConfig();
  const dist = dirname(result.entries["@hua-labs/dot"].path);
  const html = `<!doctype html><meta charset="utf-8"><style>body{font:14px sans-serif;margin:20px}.pair{display:flex;gap:12px;margin:8px}.box{width:110px;height:45px;background:#def;box-sizing:border-box}h2{font-size:14px}</style><main></main><script type="module">import{dot,dotMap}from'/dot/index.mjs';window.sample=(c,f)=>{const style=c.state?dotMap(c.input,c.options)[c.state]:dot(c.input,c.options);const section=document.createElement('section');const title=document.createElement('h2');title.textContent=c.name;section.append(title);const pair=document.createElement('div');pair.className='pair';const actual=document.createElement('div'),reference=document.createElement('div');for(const el of [actual,reference]){el.className='box';el.textContent=c.name;el.style.borderStyle='solid';el.style.borderWidth='1px';pair.append(el)}Object.assign(actual.style,style);reference.style[f.key]=c.value??f.web;if(c.side)reference.style[c.side]=c.sideValue;section.append(pair);document.querySelector('main').append(section);const read=el=>{const css=getComputedStyle(el);return f.props.map(p=>css[p])};return{style,actual:read(actual),reference:read(reference)}};window.ready=true;</script>`;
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
  const page = await browser.newPage({
    viewport: { width: 800, height: 1000 },
  });
  page.on("pageerror", (e) => result.errors.push(String(e)));
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await page.waitForFunction(() => window.ready);
  for (const c of cases) {
    const f = families[c.family],
      options = c.options ?? {};
    const web = c.state
      ? root.dotMap(c.input, options)[c.state]
      : root.dot(c.input, options);
    const n = c.state
      ? native.dotMap(c.input, options)[c.state]
      : native.dot(c.input, options);
    const recipe = c.state
      ? flutter.dotMap(c.input, options)[c.state]
      : flutter.dot(c.input, options);
    const ir = cg.toIR(c.name, c.input, web, { remBase: 16 });
    const expectedNative = { [f.key]: c.numeric ?? f.native };
    if (c.side) expectedNative[c.side] = c.sideNumeric;
    const nativeFamily = Object.fromEntries(
      Object.entries(n).filter(([k]) => k === f.key || f.props.includes(k)),
    );
    const observed = await page.evaluate(({ c, f }) => window.sample(c, f), {
      c,
      f,
    });
    check(c.name + ":browser", observed.actual, observed.reference);
    check(c.name + ":browser-entry", observed.style, web);
    check(c.name + ":native-fields", nativeFamily, expectedNative);
    if (!c.side) {
      const expected = c.numeric ?? f.native;
      if (c.family === "radius") {
        const radius = {
          topLeft: expected,
          topRight: expected,
          bottomLeft: expected,
          bottomRight: expected,
        };
        check(c.name + ":flutter", recipe.decoration?.borderRadius, radius);
        check(c.name + ":IR", ir.border?.radius, radius);
      } else {
        const field = c.family;
        check(
          c.name + ":flutter",
          recipe.decoration?.border?.[field],
          expected,
        );
        check(c.name + ":IR", ir.border?.side?.[field], expected);
      }
    }
    result.observations.push({
      name: c.name,
      web,
      native: n,
      flutter: recipe,
      IR: ir,
      browser: observed,
      expectedNative,
    });
  }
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
