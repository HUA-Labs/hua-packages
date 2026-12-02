// Public configured gap → browser row/column spacing → native/IR data.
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
    name: "two-px",
    input: "gap-policy",
    value: "10px 20px",
    expected: [10, 20],
  },
  {
    name: "rem-em",
    input: "gap-policy",
    value: ".5REM 2em",
    expected: [10, 40],
  },
  {
    name: "zero-column",
    input: "gap-policy",
    value: "8px 0",
    expected: [8, 0],
  },
  {
    name: "preceding-row",
    input: "gap-y-4 gap-policy",
    value: "10px 20px",
    expected: [10, 20],
  },
  {
    name: "following-column",
    input: "gap-policy gap-x-4",
    value: "10px 20px",
    expected: [10, 16],
  },
  {
    name: "scalar-control",
    input: "gap-4",
    value: "10px 20px",
    expected: [16, 16],
  },
  {
    name: "relative-omission",
    input: "gap-policy",
    value: "10px 20%",
    css: ["10px", "20%"],
    omitted: true,
  },
  {
    name: "expression-omission",
    input: "gap-policy",
    value: "calc(10px + 1px) 20px",
    css: ["11px", "20px"],
    omitted: true,
  },
  {
    name: "normal-omission",
    input: "gap-policy",
    value: "normal 20px",
    css: ["normal", "20px"],
    omitted: true,
  },
];
const axes = (object) => [
  object?.rowGap ?? object?.gap,
  object?.columnGap ?? object?.gap,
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
  const html = `<!doctype html><meta charset="utf-8"><style>html{font-size:20px}body{font:20px sans-serif;margin:40px}#sample{display:grid;grid-template-columns:100px 100px;width:400px;height:220px}#sample>div{background:#bcd7ee;border:1px solid #234}#description{white-space:pre-wrap}</style><h1>Configured gap axes</h1><p id="description"></p><div id="sample"><div>A</div><div>B</div><div>C</div><div>D</div></div><script type="module">import{dot,createDotConfig}from'/dot/index.mjs';window.sample=({input,value})=>{createDotConfig({remBase:20,theme:{spacing:{policy:value}}});const el=document.querySelector('#sample');el.removeAttribute('style');Object.assign(el.style,dot(input));const css=getComputedStyle(el);const gaps=[css.rowGap,css.columnGap];document.querySelector('#description').textContent=input+' / '+value+'\\n'+JSON.stringify(gaps);return{gaps,style:el.getAttribute('style')};};window.ready=true;</script>`;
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
    const css = await page.evaluate((item) => window.sample(item), item);
    assert.deepEqual(
      css.gaps,
      item.css ?? item.expected.map((n) => `${n}px`),
      item.name + ": browser reference",
    );
    if (item.omitted) {
      check(
        item.name + ":native",
        Object.keys(n).filter((key) => /gap/i.test(key)),
        [],
      );
      check(item.name + ":IR", ir.layout, undefined);
    } else {
      check(item.name + ":native", axes(n), item.expected);
      check(item.name + ":IR", axes(ir.layout), item.expected);
    }
    result.observations.push({
      ...item,
      web,
      native: n,
      flutter: f,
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
      /#### Absolute gap axes\s+[\s\S]*?```ts\n([\s\S]*?)```/u,
    )?.[1];
    assert.ok(fence);
    result.guideSha256 = sha(fence);
    const file = join(consumer, "gap-axes.mts");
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
  await page.evaluate(() =>
    window.sample({ input: "gap-policy", value: "10px 40px" }),
  );
  await page.screenshot({ path: join(output, "gaps.png") });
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
