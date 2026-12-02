// Equivalent shadow member orders through physical public entries.
// Actual browser CSS owns equivalence; native/Flutter/IR/emitted text are data evidence, not target rendering.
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
const sha = (value) => createHash("sha256").update(value).digest("hex");
const orderCases = [
  ["trailing-positive", "0 4px 6px #112233", "0 4px 6px #112233"],
  ["leading-hex", "#112233 0 4px 6px", "0 4px 6px #112233"],
  [
    "leading-rgb",
    "rgba(17, 34, 51, 0.5) 0 4px 6px",
    "0 4px 6px rgba(17, 34, 51, 0.5)",
  ],
  ["leading-transparent", "transparent 0 4px 6px", "0 4px 6px transparent"],
  ["trailing-inset", "0 4px 6px #112233 inset", "inset 0 4px 6px #112233"],
  [
    "inset-after-rgb",
    "rgb(17 34 51 / 50%) inset 0 4px 6px",
    "inset 0 4px 6px rgb(17 34 51 / 50%)",
  ],
  ["uppercase-inset", "0 4px 6px INSET #112233", "inset 0 4px 6px #112233"],
  [
    "mixed-layers",
    "#112233 0 4px 6px inset, rgba(51, 68, 85, 0.5) 1px 8px 12px",
    "inset 0 4px 6px #112233, 1px 8px 12px rgba(51, 68, 85, 0.5)",
  ],
];
const compactOnly = process.env.DOT_SHADOW_COMPACT_ONLY === "1";
const cases = compactOnly
  ? [
      ...["#123", "#1234", "#112233", "#11223344"].map((color) => [
        "compact-" + color,
        "0 4px 6px" + color,
        "0 4px 6px " + color,
      ]),
      ["compact-inset", "0 4px 6px#112233 inset", "inset 0 4px 6px #112233"],
      ...orderCases.filter(([name]) =>
        ["leading-rgb", "leading-transparent"].includes(name),
      ),
    ]
  : orderCases;
const result = {
  mode,
  scope: compactOnly ? "compact-hex-correction" : "member-order",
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
let browser;
let server;
try {
  const modules = {};
  for (const entry of [
    "@hua-labs/dot",
    "@hua-labs/dot/native",
    "@hua-labs/dot/flutter",
    "@hua-labs/dot/codegen",
  ]) {
    const path = await realpath(require.resolve(entry));
    assert.ok(
      path.startsWith((await realpath(consumer)) + sep),
      "physical package required",
    );
    result.entries[entry] = { path, sha256: sha(await readFile(path)) };
    modules[entry] = await import(pathToFileURL(path));
  }
  const root = modules["@hua-labs/dot"];
  const native = modules["@hua-labs/dot/native"];
  const flutter = modules["@hua-labs/dot/flutter"];
  const cg = modules["@hua-labs/dot/codegen"];
  const dist = resolve(result.entries["@hua-labs/dot"].path, "..");
  const html = `<!doctype html><meta charset="utf-8"><title>DOT shadow member order</title><style>body{font:16px sans-serif;margin:48px}#sample{width:240px;height:100px;background:white;border:1px solid #999}</style><h1>Public shadow member order</h1><p id="input"></p><div id="sample"></div><script type="module">import{dot}from'/dot/index.mjs';window.observe=({input,literal,recipe})=>{document.querySelector('#input').textContent=input;const el=document.querySelector('#sample');el.removeAttribute('style');Object.assign(el.style,dot(input));const rootCSS=getComputedStyle(el).boxShadow;const reference=document.createElement('div');document.body.append(reference);reference.style.boxShadow=literal;const literalCSS=getComputedStyle(reference).boxShadow;reference.style.boxShadow=recipe;const recipeCSS=getComputedStyle(reference).boxShadow;reference.remove();return{rootCSS,literalCSS,recipeCSS};};window.ready=true;</script>`;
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
  const inputFor = (value) => `shadow-[${value.replaceAll(" ", "_")}]`;
  const emitted = (input, emitter) =>
    cg
      .codegen([{ name: "sample", input }], emitter)
      .content.split("\n")
      .filter(
        (line) => line.includes(".shadow(") || line.includes("ambientColor ="),
      );
  for (const [name, raw, canonical] of cases) {
    const input = inputFor(raw);
    const control = inputFor(canonical);
    const n = native.dot(input),
      expectedNative = native.dot(control);
    const f = flutter.dot(input),
      expectedFlutter = flutter.dot(control);
    const wire = JSON.parse(
      flutter.serializeFlutterRecipeWire(
        flutter.createFlutterRecipeWire(input),
      ),
    );
    const shadows = cg.resolveToIR([{ name: "sample", input }])[0].shadows;
    const expectedShadows = cg.resolveToIR([
      { name: "sample", input: control },
    ])[0].shadows;
    const swift = emitted(input, new cg.SwiftEmitter()),
      expectedSwift = emitted(control, new cg.SwiftEmitter());
    const compose = emitted(input, new cg.ComposeEmitter()),
      expectedCompose = emitted(control, new cg.ComposeEmitter());
    const css = await page.evaluate((value) => window.observe(value), {
      input,
      literal: raw,
      recipe: canonical,
    });
    assert.notEqual(css.literalCSS, "none", name + ": valid raw CSS");
    assert.equal(
      css.rootCSS,
      css.literalCSS,
      name + ": root preserves raw CSS",
    );
    assert.equal(
      css.recipeCSS,
      css.literalCSS,
      name + ": browser confirms order equivalence",
    );
    check(name + ":native", n, expectedNative);
    check(name + ":flutter", f, expectedFlutter);
    check(name + ":wire", wire.recipe, expectedFlutter);
    check(name + ":IR", shadows, expectedShadows);
    check(name + ":swift-source", swift, expectedSwift);
    check(name + ":compose-source", compose, expectedCompose);
    check(name + ":direct-native", root.adaptNative(root.dot(input)), n);
    check(name + ":direct-flutter", root.adaptFlutter(root.dot(input)), f);
    result.observations.push({
      name,
      input,
      control,
      css,
      native: n,
      expectedNative,
      flutter: f,
      expectedFlutter,
      wire,
      shadows,
      expectedShadows,
      swift,
      expectedSwift,
      compose,
      expectedCompose,
    });
  }
  if (mode === "corrected") {
    const input = "shadow-[#112233_0_4px_6px]";
    result.ring = native.dot("ring-2 " + input);
    check("ring-color", result.ring.shadowColor, "#112233");
    result.stateMap = native.dotMap("shadow-sm hover:" + input);
    check("state-color", result.stateMap.hover.shadowColor, "#112233");
    root.createDotConfig({ remBase: 20 });
    result.configured = root.dot("shadow-[#112233_0_1rem_2rem]", {
      target: "native",
    });
    check(
      "configured-root",
      [
        result.configured.shadowColor,
        result.configured.shadowOffset,
        result.configured.shadowRadius,
      ],
      ["#112233", { width: 0, height: 20 }, 20],
    );
    root.createDotConfig();
    if (!compactOnly) {
      const guide = await readFile(
        join(consumer, "node_modules/@hua-labs/dot/DETAILED_GUIDE.md"),
        "utf8",
      );
      const source = guide.match(
        /#### Shadow color and inset order\s+[\s\S]*?```ts\n([\s\S]*?)```/u,
      )?.[1];
      assert.ok(source, "packed Guide fence required");
      result.guideSHA256 = sha(source);
      const file = join(consumer, "shadow-order.mts");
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
    }
    assert.equal(
      result.mismatches.length,
      0,
      JSON.stringify(result.mismatches),
    );
  } else
    assert.ok(
      result.mismatches.length > 0,
      "baseline must expose actual mismatches",
    );
  assert.deepEqual(result.errors, []);
  await page.screenshot({ path: join(output, "shadow.png") });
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
