// Packed configured RGB → codegen colors. Swift executes against the available SDK;
// Compose validates emitted ARGB channels only, not a Kotlin/device runtime.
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
const require = createRequire(resolve(consumer, "package.json"));
const sha = (v) => createHash("sha256").update(v).digest("hex");
const entries = {};
async function entry(name) {
  const file = await realpath(require.resolve(name));
  assert.ok(file.startsWith(`${await realpath(consumer)}/node_modules/`));
  entries[name] = { path: file, sha256: sha(await readFile(file)) };
  return import(pathToFileURL(file));
}
const result = {
  mode,
  entries,
  observations: [],
  mismatches: [],
  errors: [],
  failure: null,
};
let browser, server;
try {
  const web = await entry("@hua-labs/dot");
  const api = await entry("@hua-labs/dot/codegen");
  const definitions = [
    { name: "legacy", css: "rgba(17,34,51,0.5)", rgba: [17, 34, 51, 127.5] },
    { name: "percent", css: "rgb(100%,20%,40%)", rgba: [255, 51, 102, 255] },
    { name: "slash", css: "rgb(17 34 51 / 25%)", rgba: [17, 34, 51, 63.75] },
    { name: "decimal", css: "rgb(17.4,34.4,51.4)", rgba: [17, 34, 51, 255] },
    { name: "clamped", css: "rgba(300,-20,51,2)", rgba: [255, 0, 51, 255] },
    {
      name: "mixed",
      css: "RGB(100% 34 20% / .25)",
      rgba: [255, 34, 51, 63.75],
    },
    {
      name: "exponent",
      css: "rgb(1e2 2e1 3e1 / 5e-1)",
      rgba: [100, 20, 30, 127.5],
    },
    { name: "zero", css: "rgb(17 34 51 / -20%)", rgba: [17, 34, 51, 0] },
  ].map((item) => ({ ...item, input: `bg-${item.name}` }));
  const config = {
    theme: {
      colors: Object.fromEntries(
        definitions.map((item) => [item.name, item.css]),
      ),
    },
  };
  web.createDotConfig(config);
  api.resolveToIR(definitions, { dotConfig: config });
  const outputs = {};
  for (const target of ["swift", "compose"]) {
    const emitter =
      target === "swift" ? new api.SwiftEmitter() : new api.ComposeEmitter();
    const generated = api.codegen(definitions, emitter, { target });
    outputs[target] = generated.content;
    await writeFile(join(output, generated.fileName), generated.content, {
      flag: "wx",
    });
  }
  const swiftExpressions = outputs.swift.split("\n").flatMap((line) => {
    const m = /^\s*\.background\((.*)\)$/u.exec(line);
    return m ? [m[1]] : [];
  });
  const composeExpressions = outputs.compose.split("\n").flatMap((line) => {
    const m = /^\s*\.background\((.*)\)$/u.exec(line);
    return m ? [m[1]] : [];
  });
  assert.equal(swiftExpressions.length, definitions.length);
  assert.equal(composeExpressions.length, definitions.length);
  const main = `import SwiftUI\nimport AppKit\nimport Foundation\nlet colors: [Color] = [${swiftExpressions.join(",")} ]\nlet values = colors.map { color -> [Double] in\n let c = NSColor(color).usingColorSpace(.sRGB)!\n return [Double(c.redComponent),Double(c.greenComponent),Double(c.blueComponent),Double(c.alphaComponent)]\n}\nlet data = try JSONSerialization.data(withJSONObject:values,options:[])\nprint(String(data:data,encoding:.utf8)!)\n`;
  await writeFile(join(output, "main.swift"), main, { flag: "wx" });
  const compiler = spawnSync(
    "swiftc",
    [
      join(output, "DotStyles.swift"),
      join(output, "main.swift"),
      "-o",
      join(output, "colors"),
    ],
    { encoding: "utf8", timeout: 60000 },
  );
  result.compiler = {
    status: compiler.status,
    stdout: compiler.stdout,
    stderr: compiler.stderr,
  };
  assert.equal(compiler.status, 0, compiler.stderr);
  const executed = spawnSync(join(output, "colors"), [], {
    encoding: "utf8",
    timeout: 10000,
  });
  assert.equal(executed.status, 0, executed.stderr);
  const swiftValues = JSON.parse(executed.stdout);
  const dist = resolve(entries["@hua-labs/dot"].path, "..");
  const html = `<!doctype html><meta charset="utf-8"><title>DOT codegen RGB</title><style>body{font:16px sans-serif;margin:24px}#sample{width:240px;height:100px;border:1px solid #888}</style><h1>Public CSS and codegen RGB channels</h1><div id="sample"></div><script type="module">import {dot,createDotConfig} from '/dot/index.mjs';createDotConfig(${JSON.stringify(config)});window.observe=(input)=>{const el=document.querySelector('#sample');el.removeAttribute('style');Object.assign(el.style,dot(input));return getComputedStyle(el).backgroundColor;};window.ready=true;</script>`;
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
  for (let i = 0; i < definitions.length; i++) {
    const item = definitions[i];
    const css = await page.evaluate(
      (input) => window.observe(input),
      item.input,
    );
    const numbers = css.match(/[\d.]+/gu).map(Number);
    const cssChannels = [
      ...numbers.slice(0, 3).map((n) => n / 255),
      numbers[3] ?? 1,
    ];
    const expected = item.rgba.map((n) => n / 255);
    // Chromium may serialize an 8-bit alpha such as128/255 as0.5. Keep that
    // observation separate; target channels use exact input alpha and the
    // emitter's four-decimal output precision, not that serialization rounding.
    assert.ok(
      cssChannels.every((v, j) => Math.abs(v - expected[j]) <= 1 / 255),
    );
    const expression = composeExpressions[i];
    const literal =
      /^Color\(0x([\da-f]+)\)(?:\.copy\(alpha = ([\d.]+)f\))?$/iu.exec(
        expression,
      );
    let compose = null;
    if (literal) {
      const color = BigInt("0x" + literal[1]);
      if (color <= 0xffffffffn)
        compose = [
          Number((color >> 16n) & 255n) / 255,
          Number((color >> 8n) & 255n) / 255,
          Number(color & 255n) / 255,
          literal[2] === undefined
            ? Number((color >> 24n) & 255n) / 255
            : Number(literal[2]),
        ];
    }
    for (const [target, actual] of [
      ["swift", swiftValues[i]],
      ["compose", compose],
    ]) {
      if (!actual || actual.some((v, j) => Math.abs(v - expected[j]) > 0.0001))
        result.mismatches.push({
          name: item.name,
          target,
          expected,
          actual,
          expression: target === "swift" ? swiftExpressions[i] : expression,
        });
    }
    result.observations.push({
      ...item,
      root: web.dot(item.input),
      css,
      expected,
      swift: swiftValues[i],
      compose,
      swiftExpression: swiftExpressions[i],
      composeExpression: expression,
    });
  }
  if (mode === "corrected") {
    const guide = await readFile(
      resolve(consumer, "node_modules/@hua-labs/dot/DETAILED_GUIDE.md"),
      "utf8",
    );
    const typeSource = guide.match(
      /#### Codegen RGB functions\s+[\s\S]*?```ts\n([\s\S]*?)```/u,
    )?.[1];
    assert.ok(typeSource, "exact packed Guide example is required");
    result.guideExampleSHA256 = sha(typeSource);
    await writeFile(join(consumer, "codegen-rgb.mts"), typeSource, {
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
        join(consumer, "codegen-rgb.mts"),
      ],
      { cwd: consumer, encoding: "utf8", timeout: 30000 },
    );
    result.types = {
      status: types.status,
      stdout: types.stdout,
      stderr: types.stderr,
    };
    assert.equal(types.status, 0, types.stdout + types.stderr);
    assert.equal(
      result.mismatches.length,
      0,
      JSON.stringify(result.mismatches),
    );
  } else
    assert.ok(
      result.mismatches.length > 0,
      "baseline must expose a real mismatch",
    );
  assert.deepEqual(result.errors, []);
  await page.screenshot({ path: join(output, "colors.png") });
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
      errors: result.errors,
      failure: result.failure,
      output,
    }),
  );
}
