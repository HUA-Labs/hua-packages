// Physical public targets and HTTP browser CSS: unit spelling, not device parity.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir, realpath } from "node:fs/promises";
import { resolve, join, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { createServer } from "node:http";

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
  { name: "positive", font: "1.5rem", leading: "2rem", padding: "1rem" },
  { name: "font-rem", font: "1.5REM", leading: "1.5", padding: "1rem" },
  { name: "absolute-px", font: "24PX", leading: "32PX", padding: "8PX" },
  { name: "mixed-rem", font: "1.5rEm", leading: "2ReM", padding: "1REM" },
  { name: "legacy-em", font: "1.5EM", leading: "2Em", padding: "1em" },
  {
    name: "viewport-vmin",
    font: "24px",
    leading: "32px",
    padding: "8px",
    width: "10VMIN",
  },
  {
    name: "viewport-vh",
    font: "24px",
    leading: "32px",
    padding: "8px",
    width: "10VH",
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
let server, browser;
try {
  const apis = {};
  for (const name of [
    "@hua-labs/dot",
    "@hua-labs/dot/native",
    "@hua-labs/dot/flutter",
    "@hua-labs/dot/codegen",
  ]) {
    const path = await realpath(require.resolve(name));
    assert.ok(path.startsWith((await realpath(consumer)) + sep));
    result.entries[name] = { path, sha256: sha(await readFile(path)) };
    apis[name] = await import(pathToFileURL(path));
  }
  const web = apis["@hua-labs/dot"],
    native = apis["@hua-labs/dot/native"],
    flutter = apis["@hua-labs/dot/flutter"],
    cg = apis["@hua-labs/dot/codegen"];
  const dist = resolve(result.entries["@hua-labs/dot"].path, "..");
  const html = `<!doctype html><meta charset="utf-8"><title>DOT unit case</title><style>html{font-size:20px}body{font:20px sans-serif;margin:20px}#sample{border:1px solid #aaa}</style><h1>Public unit spelling</h1><div id="sample">Unit case</div><script type="module">import{dot,createDotConfig}from'/dot/index.mjs';window.observe=({config,input})=>{createDotConfig(config);const el=document.querySelector('#sample');el.removeAttribute('style');Object.assign(el.style,dot(input));const s=getComputedStyle(el);return{fontSize:s.fontSize,lineHeight:s.lineHeight,padding:s.padding,width:s.width};};window.ready=true;</script>`;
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
  for (const item of cases) {
    const pair = [];
    for (const lower of [false, true]) {
      const value = (text) => (lower ? text.toLowerCase() : text);
      const config = {
        remBase: 20,
        theme: {
          fontSize: { policy: value(item.font) },
          lineHeight: { policy: value(item.leading) },
          spacing: { policy: value(item.padding) },
        },
      };
      const input =
        "text-policy leading-policy p-policy" +
        (item.width ? ` w-[${value(item.width)}]` : "");
      for (const api of [web, native, flutter]) api.createDotConfig(config);
      const css = await page.evaluate((v) => window.observe(v), {
        config,
        input,
      });
      const nativeStyle = native.dot(input),
        recipe = flutter.dot(input);
      const ir = {
        ...cg.resolveToIR([{ name: "sample", input }], {
          dotConfig: config,
          remBase: 20,
        })[0],
      };
      delete ir.input;
      const emitted = {
        swift: new cg.SwiftEmitter().emit({ ...ir, input: "" }),
        compose: new cg.ComposeEmitter().emit({ ...ir, input: "" }),
      };
      // Dropped metadata preserves original spelling; compare actual recipe fields only.
      const data = { ...recipe };
      delete data.dropped;
      pair.push({
        input,
        config,
        css,
        web: web.dot(input),
        native: nativeStyle,
        flutter: data,
        ir,
        ...emitted,
      });
    }
    assert.deepEqual(
      pair[0].css,
      pair[1].css,
      item.name + ": browser unit case equivalence",
    );
    // Native's existing vmin fallback preserves raw spelling, unlike numeric
    // target conversion. Do not turn this separate unsupported policy into RED.
    if (item.name === "viewport-vmin") {
      assert.deepEqual(pair[0].native, {
        ...pair[1].native,
        width: item.width,
      });
    } else check(`${item.name}:native`, pair[0].native, pair[1].native);
    for (const target of ["flutter", "ir", "swift", "compose"])
      check(`${item.name}:${target}`, pair[0][target], pair[1][target]);
    result.observations.push({
      name: item.name,
      actual: pair[0],
      lowercase: pair[1],
    });
  }
  await page.screenshot({ path: join(output, "units.png") });
  assert.deepEqual(result.errors, []);
  if (mode === "baseline")
    assert.ok(
      result.mismatches.length > 0,
      "expected concrete unit-case mismatch",
    );
  else assert.deepEqual(result.mismatches, []);
} catch (error) {
  result.failure = String(error.stack ?? error);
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
      mode,
      output,
      cases: result.observations.length,
      mismatches: result.mismatches.map((m) => m.name),
      errors: result.errors,
      failure: result.failure,
    }),
  );
}
