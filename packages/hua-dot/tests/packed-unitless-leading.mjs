// Public numeric leading conversion; actual browser CSS is the reference.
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
  const html = `<!doctype html><meta charset="utf-8"><style>body{font:16px sans-serif;margin:40px}#sample{border:1px solid #999;width:280px}</style><h1>Unitless leading</h1><p id="input"></p><div id="sample">First line<br>Second line</div><script type="module">import{dot,createDotConfig}from'/dot/index.mjs';window.sample=({input,spelling})=>{createDotConfig({theme:{lineHeight:{policy:spelling}}});const el=document.querySelector('#sample');el.removeAttribute('style');Object.assign(el.style,dot(input));document.querySelector('#input').textContent=input;return{fontSize:getComputedStyle(el).fontSize,lineHeight:getComputedStyle(el).lineHeight};};window.ready=true;</script>`;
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
  for (const spelling of ["1.5", "1.50", ".5", "+1.5", "15e-1", "0.0"]) {
    root.createDotConfig({ theme: { lineHeight: { policy: spelling } } });
    const input = "text-2xl leading-policy";
    const web = root.dot(input),
      n = native.dot(input),
      f = flutter.dot(input),
      ir = cg.resolveToIR([{ name: "sample", input }])[0];
    const css = await page.evaluate((value) => window.sample(value), {
      input,
      spelling,
    });
    assert.equal(css.fontSize, "24px");
    assert.equal(
      css.lineHeight,
      Number(spelling) * 24 + "px",
      "browser numeric reference: " + spelling,
    );
    check(spelling + ":native", n.lineHeight, Number(spelling) * 24);
    check(
      spelling + ":root-native",
      root.dot(input, { target: "native" }).lineHeight,
      Number(spelling) * 24,
    );
    check(spelling + ":flutter", f.textStyle.height, Number(spelling));
    check(spelling + ":IR", ir.typography.lineHeight, Number(spelling));
    result.observations.push({
      spelling,
      input,
      web,
      native: n,
      flutter: f,
      ir,
      css,
    });
  }
  root.createDotConfig({
    remBase: 20,
    theme: {
      fontSize: { policy: "1.5rem", large: "2rem" },
      lineHeight: { policy: "1.50" },
    },
  });
  result.configured = native.dot("text-policy leading-policy");
  check("configured", result.configured, { fontSize: 30, lineHeight: 45 });
  result.state = native.dotMap("text-policy leading-policy hover:text-large");
  check("state-base", result.state.base, { fontSize: 30, lineHeight: 45 });
  check("state-hover", result.state.hover, { fontSize: 40, lineHeight: 60 });
  result.fallback = root.adaptNative({ lineHeight: "+1.5" }, { remBase: 20 });
  check("missing-font", result.fallback.lineHeight, 30);
  root.createDotConfig();
  if (mode === "corrected") {
    const guide = await readFile(
      join(consumer, "node_modules/@hua-labs/dot/DETAILED_GUIDE.md"),
      "utf8",
    );
    const fence = guide.match(
      /#### Unitless leading spellings\s+[\s\S]*?```ts\n([\s\S]*?)```/u,
    )?.[1];
    assert.ok(fence);
    result.guideSha256 = sha(fence);
    const file = join(consumer, "unitless-leading.mts");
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
  await page.screenshot({ path: join(output, "leading.png") });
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
