// Public configured radii → browser corners → native/Flutter/wire/IR.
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
    name: "two",
    input: "rounded-policy",
    value: "10px 20px",
    expected: [10, 20, 10, 20],
  },
  {
    name: "three",
    input: "rounded-policy",
    value: "1rem 2rem 3rem",
    expected: [20, 40, 60, 40],
  },
  {
    name: "four",
    input: "rounded-policy",
    value: ".5em 1rem 2px 0",
    expected: [10, 20, 2, 0],
  },
  {
    name: "preceding-corner",
    input: "rounded-tl-lg rounded-policy",
    value: "10px 20px",
    expected: [10, 20, 10, 20],
  },
  {
    name: "following-corner",
    input: "rounded-policy rounded-tl-lg",
    value: "10px 20px",
    expected: [8, 20, 10, 20],
  },
  {
    name: "single-positive",
    input: "rounded-lg",
    value: "10px 20px",
    expected: [8, 8, 8, 8],
  },
  {
    name: "ellipse-shorthand",
    input: "rounded-policy",
    value: "10px/20px",
    css: ["10px 20px", "10px 20px", "10px 20px", "10px 20px"],
    omitted: "borderRadius",
  },
  {
    name: "ellipse-corner",
    input: "rounded-tl-policy",
    value: "10px 20px",
    css: ["10px 20px", "0px", "0px", "0px"],
    omitted: "borderTopLeftRadius",
  },
  {
    name: "relative-omission",
    input: "rounded-policy",
    value: "10px 20%",
    css: ["10px", "20%", "10px", "20%"],
    omitted: "borderRadius",
  },
  {
    name: "expression-omission",
    input: "rounded-policy",
    value: "10px calc(5px + 1rem)",
    css: ["10px", "25px", "10px", "25px"],
    omitted: "borderRadius",
  },
];
cases.push(
  {
    name: "equal-slash",
    input: "rounded-policy",
    value: "10px/10px",
    expected: [10, 10, 10, 10],
  },
  {
    name: "equivalent-slash-units",
    input: "rounded-policy",
    value: "10px 20px / .5rem 1rem",
    expected: [10, 20, 10, 20],
  },
  {
    name: "equal-corner",
    input: "rounded-tl-policy",
    value: "1rem 20px",
    expected: [20, undefined, undefined, undefined],
    css: ["20px", "0px", "0px", "0px"],
  },
);
const corners = ["topLeft", "topRight", "bottomRight", "bottomLeft"];
const radii = (object) => object && corners.map((corner) => object[corner]);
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
  const html = `<!doctype html><meta charset="utf-8"><style>html{font-size:20px}body{font:20px sans-serif;margin:40px}.host{width:400px}#sample{height:220px;border:2px solid #234;background:#bcd7ee;display:grid;place-items:center}#description{white-space:pre-wrap}</style><h1>Configured corner radii</h1><p id="description"></p><div class="host"><div id="sample">Public configured token</div></div><script type="module">import{dot,createDotConfig}from'/dot/index.mjs';window.sample=({input,value})=>{createDotConfig({remBase:20,theme:{borderRadius:{policy:value}}});const el=document.querySelector('#sample');el.removeAttribute('style');Object.assign(el.style,dot(input));const css=getComputedStyle(el);const radii=['TopLeft','TopRight','BottomRight','BottomLeft'].map(corner=>css['border'+corner+'Radius']);document.querySelector('#description').textContent=input+' / '+value+'\\n'+JSON.stringify(radii);return{radii,style:el.getAttribute('style')};};window.ready=true;</script>`;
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
      theme: { borderRadius: { policy: item.value } },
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
      css.radii,
      item.css ?? item.expected.map((n) => `${n}px`),
      item.name + ": browser reference",
    );
    if (item.omitted) {
      check(
        item.name + ":native",
        Object.keys(n).filter((key) => key.endsWith("Radius")),
        [],
      );
      check(item.name + ":flutter", f.decoration?.borderRadius, undefined);
      check(item.name + ":IR", ir.border?.radius, undefined);
      check(
        item.name + ":wire-dropped",
        wire.metadata.dropped.includes(item.omitted),
        true,
      );
    } else {
      check(
        item.name + ":native",
        corners.map(
          (corner) =>
            n[`border${corner[0].toUpperCase()}${corner.slice(1)}Radius`] ??
            n.borderRadius,
        ),
        item.expected,
      );
      check(
        item.name + ":flutter",
        radii(f.decoration?.borderRadius),
        item.expected,
      );
      check(
        item.name + ":wire",
        radii(wire.recipe.decoration?.borderRadius),
        item.expected,
      );
      check(item.name + ":IR", radii(ir.border?.radius), item.expected);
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
      /#### Absolute corner radii\s+[\s\S]*?```ts\n([\s\S]*?)```/u,
    )?.[1];
    assert.ok(fence);
    result.guideSha256 = sha(fence);
    const file = join(consumer, "radius-corners.mts");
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
    window.sample({ input: "rounded-policy", value: "10px 20px 40px 60px" }),
  );
  await page.screenshot({ path: join(output, "radii.png") });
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
