import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile, writeFile, mkdir, realpath } from "node:fs/promises";
import { resolve, join, dirname, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { createHash } from "node:crypto";

const [consumer, output, mode, previousPath] = process.argv.slice(2);
assert.ok(consumer && output && ["baseline", "corrected"].includes(mode));
await mkdir(output);
const require = createRequire(resolve(consumer, "package.json"));
const sha = (b) => createHash("sha256").update(b).digest("hex");
const { symlink } = await import("node:fs/promises");
await symlink(
  join(consumer, "node_modules"),
  join(output, "node_modules"),
  "dir",
);
const fixture = await readFile(
  new URL("./percentage-leading-consumer.mts", import.meta.url),
);
await writeFile(join(output, "consumer.mts"), fixture, { flag: "wx" });
await writeFile(
  join(output, "executed-runner.mjs"),
  await readFile(new URL(import.meta.url)),
  { flag: "wx" },
);
const result = {
  mode,
  entries: {},
  fixtureSHA256: sha(fixture),
  observations: [],
  mismatches: [],
  errors: [],
  failure: null,
};
const close = (name, actual, expected) => {
  if (typeof actual !== "number" || Math.abs(actual - expected) > 0.011)
    result.mismatches.push({ name, actual, expected });
};
let server, browser;
try {
  const previousBytes = previousPath ? await readFile(previousPath) : null;
  const previous = previousBytes ? JSON.parse(previousBytes) : null;
  if (previous) {
    assert.equal(previous.fixtureSHA256, result.fixtureSHA256);
    assert.equal(previous.strictPublicDTS, "pass");
    assert.equal(previous.observations.length, 14);
    result.strictPublicDTS = "reused exact fixture/package witness";
    result.reusedWitness = { path: previousPath, sha256: sha(previousBytes) };
  } else {
    const tsc = require.resolve("typescript/bin/tsc");
    execFileSync(
      process.execPath,
      [
        tsc,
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
        join(output, "consumer.mts"),
      ],
      { cwd: consumer, stdio: "pipe" },
    );
    result.strictPublicDTS = "pass";
  }
  for (const name of [
    "@hua-labs/dot",
    "@hua-labs/dot/native",
    "@hua-labs/dot/flutter",
    "@hua-labs/dot/codegen",
  ]) {
    const path = await realpath(require.resolve(name));
    assert.ok(path.startsWith((await realpath(consumer)) + sep));
    result.entries[name] = { path, sha256: sha(await readFile(path)) };
    if (previous)
      assert.deepEqual(result.entries[name], previous.entries[name]);
  }
  const { config, cases, observe, wire } = await import(
    pathToFileURL(join(output, "consumer.mts"))
  );
  const dist = dirname(result.entries["@hua-labs/dot"].path);
  const html = `<!doctype html><meta charset="utf-8"><style>html{font-size:20px}body{font-family:sans-serif;margin:20px}.row{margin:8px}</style><main></main><script type="module">import{dot,dotMap,createDotConfig}from'/dot/index.mjs';createDotConfig(${JSON.stringify(config)});window.sample=c=>{const m=dotMap(c.input),style=c.state?{...m.base,...m[c.state]}:dot(c.input);const row=document.createElement('div');row.className='row';row.style.fontSize='20px';Object.assign(row.style,style);row.textContent=c.name+' — public percentage leading';document.querySelector('main').append(row);const css=getComputedStyle(row);let referenceLineHeight=null;if(c.name==='decimal'){const ref=document.createElement('div');ref.style.fontSize=css.fontSize;ref.style.lineHeight='1.255';ref.textContent='unitless reference 1.255';document.querySelector('main').append(ref);referenceLineHeight=parseFloat(getComputedStyle(ref).lineHeight);}return{style,fontSize:parseFloat(css.fontSize),lineHeight:parseFloat(css.lineHeight),referenceLineHeight}};window.ready=true;</script>`;
  await writeFile(join(output, "served.html"), html, { flag: "wx" });
  server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      if (url.pathname.startsWith("/dot/")) {
        const path = resolve(dist, url.pathname.slice(5));
        assert.ok(path.startsWith(dist + sep));
        res.setHeader("Content-Type", "text/javascript; charset=utf-8");
        res.end(await readFile(path));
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
    viewport: { width: 900, height: 1000 },
  });
  page.on("pageerror", (e) => result.errors.push(String(e)));
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await page.waitForFunction(() => window.ready);
  for (const c of previous
    ? cases.filter((c) => c.name === "decimal")
    : cases) {
    const data = observe(c);
    const web = await page.evaluate((c) => window.sample(c), c);
    // Chromium145 truncates fractional percentage values in ConvertLineHeight.
    // Keep that observed value; use the equivalent unitless CSS factor to
    // compare normalized target data, without accepting matching pixel geometry.
    const reference = web.referenceLineHeight ?? web.lineHeight;
    const factor = reference / web.fontSize;
    assert.deepEqual(web.style, data.web);
    close(c.name + ":native", data.native.lineHeight, reference);
    close(c.name + ":flutter", data.flutter.textStyle?.height, factor);
    close(c.name + ":IR", data.IR.typography?.lineHeight, factor);
    if (data.pipeline) assert.deepEqual(data.pipeline, data.IR);
    if (c.name === "sample" && mode === "corrected")
      assert.ok(data.Swift.includes(".lineSpacing(10)"));
    result.observations.push({ name: c.name, ...data, browser: web });
  }
  if (!previous) {
    result.wire = wire();
    close("wire", result.wire.recipe.textStyle.height, 1.5);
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
      cases: result.observations.length,
      mismatches: result.mismatches.length,
      errors: result.errors,
      failure: result.failure,
    }),
  );
}
