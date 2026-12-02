// Existing public tokens → actual CSS matrices → bounded codegen units.
// Swift compiles generated modifiers and executes their numeric arguments;
// Compose is source-only. Neither is native/device rendering acceptance.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile, writeFile, mkdir, realpath } from "node:fs/promises";
import { resolve, join, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { createServer } from "node:http";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";

const [consumer, output, mode = "corrected"] = process.argv.slice(2);
assert.ok(
  consumer && output && ["baseline", "corrected", "types-only"].includes(mode),
);
await mkdir(output);
const require = createRequire(resolve(consumer, "package.json"));
const sha = (v) => createHash("sha256").update(v).digest("hex");
const result = {
  mode,
  entries: {},
  observations: [],
  mismatches: [],
  errors: [],
  failure: null,
};
async function checkGuide() {
  const guide = await readFile(
    resolve(consumer, "node_modules/@hua-labs/dot/DETAILED_GUIDE.md"),
    "utf8",
  );
  const source = guide.match(
    /#### Codegen transform units\s+[\s\S]*?```ts\n([\s\S]*?)```/u,
  )?.[1];
  assert.ok(source, "exact packed Guide fence required");
  result.guideSHA256 = sha(source);
  await writeFile(join(consumer, "codegen-transforms.mts"), source, {
    flag: "wx",
  });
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
      join(consumer, "codegen-transforms.mts"),
    ],
    { cwd: consumer, encoding: "utf8", timeout: 30000 },
  );
  result.types = {
    status: types.status,
    stdout: types.stdout,
    stderr: types.stderr,
  };
  assert.equal(types.status, 0, types.stdout + types.stderr);
}
// Continue a documentation-only fix against preserved product bytes without
// replaying a completed compiler/browser prefix or relabeling that run's exit.
if (mode === "types-only") {
  try {
    await checkGuide();
  } catch (error) {
    result.failure = String(error.stack ?? error);
  }
  await writeFile(
    join(output, "result.json"),
    JSON.stringify(result, null, 2) + "\n",
    { flag: "wx" },
  );
  console.log(
    JSON.stringify({
      mode,
      types: result.types,
      failure: result.failure,
      output,
    }),
  );
  process.exit(result.failure ? 1 : 0);
}
const config = {
  theme: {
    rotate: {
      quarter: "0.25turn",
      radian: "1.5707963267948966rad",
      gradian: "100grad",
    },
    scale: { half: "50%" },
    spacing: { viewport: "10vh", doubleRem: "2rem" },
  },
};
const cases = [
  {
    name: "quarter",
    input: "rotate-quarter",
    transform: { rotate: 90 },
    matrix: [0, 1, -1, 0, 0, 0],
  },
  {
    name: "radian",
    input: "rotate-radian",
    transform: { rotate: 90 },
    matrix: [0, 1, -1, 0, 0, 0],
  },
  {
    name: "gradian",
    input: "rotate-gradian",
    transform: { rotate: 90 },
    matrix: [0, 1, -1, 0, 0, 0],
  },
  {
    name: "half",
    input: "scale-half",
    transform: { scaleX: 0.5, scaleY: 0.5 },
    matrix: [0.5, 0, 0, 0.5, 0, 0],
  },
  {
    name: "percent",
    input: "translate-x-1/2",
    transform: {},
    matrix: [1, 0, 0, 1, 120, 0],
    unresolved: true,
  },
  {
    name: "viewport",
    input: "translate-y-viewport",
    transform: {},
    matrix: [1, 0, 0, 1, 0, 60],
    unresolved: true,
  },
  {
    name: "rem",
    input: "translate-x-doubleRem",
    transform: { translateX: 40 },
    matrix: [1, 0, 0, 1, 40, 0],
  },
  {
    name: "fixed",
    input: "-translate-y-4",
    transform: { translateY: -16 },
    matrix: [1, 0, 0, 1, 0, -16],
  },
  {
    name: "degrees",
    input: "rotate-90",
    transform: { rotate: 90 },
    matrix: [0, 1, -1, 0, 0, 0],
  },
];
let browser, server;
try {
  async function entry(name) {
    const file = await realpath(require.resolve(name));
    assert.ok(file.startsWith(`${await realpath(consumer)}/node_modules/`));
    result.entries[name] = { path: file, sha256: sha(await readFile(file)) };
    return import(pathToFileURL(file));
  }
  const web = await entry("@hua-labs/dot");
  const api = await entry("@hua-labs/dot/codegen");
  web.createDotConfig(config);
  const definitions = cases.map(({ name, input }) => ({ name, input }));
  const ir = api.resolveToIR(definitions, { remBase: 20 });
  const outputs = {};
  for (const target of ["swift", "compose"]) {
    const emitter =
      target === "swift" ? new api.SwiftEmitter() : new api.ComposeEmitter();
    const generated = api.codegen(definitions, emitter, {
      target,
      remBase: 20,
    });
    outputs[target] = generated.content;
    await writeFile(join(output, generated.fileName), generated.content, {
      flag: "wx",
    });
  }
  const swiftFragments = outputs.swift.match(
    / {4}func dot\w+\(\) -> some View \{[\s\S]*?\n {4}\}/gu,
  );
  const composeFragments = outputs.compose.match(
    / {4}fun Modifier\.dot\w+\(\): Modifier = this[\s\S]*?(?=\n\n|\n\})/gu,
  );
  assert.equal(swiftFragments.length, cases.length);
  assert.equal(composeFragments.length, cases.length);
  const expressions = swiftFragments.map((fragment) => {
    const angle =
      fragment.match(/\.rotationEffect\(\.degrees\(([^)]+)\)\)/u)?.[1] ?? "0";
    const scale = fragment.match(/\.scaleEffect\(([^)]+)\)/u)?.[1] ?? "1";
    const offset = fragment.match(/\.offset\(x: ([^,]+), y: ([^)]+)\)/u);
    return `[Angle.degrees(${angle}).degrees, Double(${scale}), Double(${offset?.[1] ?? 0}), Double(${offset?.[2] ?? 0})]`;
  });
  const calls = cases.map(
    ({ name }) =>
      `AnyView(Rectangle().dot${name[0].toUpperCase() + name.slice(1)}())`,
  );
  const main = `import SwiftUI\nimport Foundation\nlet views: [AnyView] = [${calls.join(",")} ]\nlet values: [[Double]] = [${expressions.join(",")} ]\nlet data = try JSONSerialization.data(withJSONObject:values,options:[])\nprint(String(data:data,encoding:.utf8)!)\n`;
  await writeFile(join(output, "main.swift"), main, { flag: "wx" });
  const compiler = spawnSync(
    "swiftc",
    [
      join(output, "DotStyles.swift"),
      join(output, "main.swift"),
      "-o",
      join(output, "transforms"),
    ],
    { encoding: "utf8", timeout: 60000 },
  );
  result.compiler = {
    status: compiler.status,
    stdout: compiler.stdout,
    stderr: compiler.stderr,
  };
  assert.equal(compiler.status, 0, compiler.stderr);
  const run = spawnSync(join(output, "transforms"), [], {
    encoding: "utf8",
    timeout: 10000,
  });
  assert.equal(run.status, 0, run.stderr);
  const swiftValues = JSON.parse(run.stdout);
  const dist = resolve(result.entries["@hua-labs/dot"].path, "..");
  const html = `<!doctype html><meta charset="utf-8"><title>DOT transform units</title><style>html{font-size:20px}body{font-family:sans-serif;margin:32px}#sample{width:240px;height:80px;background:#63a0d8;transform-origin:center}</style><h1>Public transform unit consumption</h1><p id="input"></p><div id="sample"></div><script type="module">import{dot,createDotConfig}from'/dot/index.mjs';createDotConfig(${JSON.stringify(config)});window.observe=input=>{document.querySelector('#input').textContent=input;const e=document.querySelector('#sample');e.removeAttribute('style');Object.assign(e.style,dot(input));const raw=getComputedStyle(e).transform;const m=new DOMMatrix(raw);return{raw,matrix:[m.a,m.b,m.c,m.d,m.e,m.f]};};window.ready=true;</script>`;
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
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  page.on("pageerror", (error) => result.errors.push(String(error)));
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await page.waitForFunction(() => window.ready);
  result.browser = browser.version();
  for (let i = 0; i < cases.length; i++) {
    const item = cases[i];
    const css = await page.evaluate(
      (input) => window.observe(input),
      item.input,
    );
    assert.ok(
      css.matrix.every((n, j) => Math.abs(n - item.matrix[j]) < 0.0001),
    );
    const expected = item.transform;
    const actual = ir[i].transform ?? {};
    if (JSON.stringify(actual) !== JSON.stringify(expected))
      result.mismatches.push({
        name: item.name,
        target: "ir",
        expected,
        actual,
      });
    const nativeExpected = [
      expected.rotate ?? 0,
      expected.scaleX ?? 1,
      expected.translateX ?? 0,
      expected.translateY ?? 0,
    ];
    if (swiftValues[i].some((n, j) => Math.abs(n - nativeExpected[j]) > 0.0001))
      result.mismatches.push({
        name: item.name,
        target: "swift",
        expected: nativeExpected,
        actual: swiftValues[i],
      });
    const fragment = composeFragments[i];
    const rotation = Number(fragment.match(/\.rotate\(([^f]+)f\)/u)?.[1] ?? 0);
    const scale = Number(fragment.match(/\.scale\(([^f]+)f\)/u)?.[1] ?? 1);
    const offset = fragment.match(
      /\.offset\(x = ([^.]+(?:\.[\d]+)?)\.dp, y = ([^.]+(?:\.[\d]+)?)\.dp\)/u,
    );
    const composeValues = [
      rotation,
      scale,
      Number(offset?.[1] ?? 0),
      Number(offset?.[2] ?? 0),
    ];
    if (composeValues.some((n, j) => Math.abs(n - nativeExpected[j]) > 0.0001))
      result.mismatches.push({
        name: item.name,
        target: "compose-source",
        expected: nativeExpected,
        actual: composeValues,
      });
    result.observations.push({
      ...item,
      web: web.dot(item.input),
      css,
      ir: ir[i],
      swiftValues: swiftValues[i],
      swift: swiftFragments[i],
      compose: fragment,
    });
  }
  if (mode === "corrected") {
    await checkGuide();
    assert.deepEqual(result.mismatches, []);
  } else assert.ok(result.mismatches.length > 0);
  assert.deepEqual(result.errors, []);
  await page.screenshot({ path: join(output, "transforms.png") });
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
      mode,
      mismatches: result.mismatches.length,
      failure: result.failure,
      output,
    }),
  );
}
