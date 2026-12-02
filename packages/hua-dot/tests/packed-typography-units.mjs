// One affected public contract: configured font/leading units, not device parity.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile, realpath, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { createServer } from "node:http";
import { spawnSync } from "node:child_process";

const [root, output, mode = "corrected"] = process.argv.slice(2);
assert.ok(root && output && ["baseline", "corrected"].includes(mode));
const require = createRequire(resolve(root, "package.json"));
const entries = {};
const result = {
  mode,
  root,
  node: process.version,
  entries,
  observations: [],
  mismatches: [],
  errors: [],
  failure: null,
  limits:
    "Physical public package + HTTP Chromium CSS + emitted native/Flutter/IR/Swift values only. No RN/Flutter/device/Swift/Dart/Compose compilation, font metrics, CSS em inheritance or whole-family certification.",
};
let browser, server;
async function entry(name) {
  const path = await realpath(require.resolve(name));
  assert.ok(path.startsWith(`${await realpath(root)}/node_modules/`));
  entries[name] = {
    path,
    sha256: createHash("sha256")
      .update(await readFile(path))
      .digest("hex"),
  };
  return import(pathToFileURL(path));
}
try {
  const web = await entry("@hua-labs/dot");
  const native = await entry("@hua-labs/dot/native");
  const flutter = await entry("@hua-labs/dot/flutter");
  const codegen = await entry("@hua-labs/dot/codegen");
  const cases = [
    { name: "normal16", remBase: 16, leading: "1.5", expected: 36 },
    { name: "rem16", remBase: 16, leading: "2rem", expected: 32 },
    { name: "px16", remBase: 16, leading: "32px", expected: 32 },
    { name: "normal20", remBase: 20, leading: "1.5", expected: 45 },
    { name: "rem20", remBase: 20, leading: "2rem", expected: 40 },
  ].map((item) => ({
    ...item,
    input: "text-policy leading-policy",
    config: {
      remBase: item.remBase,
      theme: {
        fontSize: { policy: "1.5rem" },
        lineHeight: { policy: item.leading },
      },
    },
  }));
  for (const item of cases) {
    for (const api of [web, native, flutter]) api.createDotConfig(item.config);
    const definitions = [{ name: item.name, input: item.input }];
    const ir = codegen.resolveToIR(definitions, {
      dotConfig: item.config,
      remBase: item.remBase,
    })[0];
    const swift = codegen.codegen(definitions, new codegen.SwiftEmitter(), {
      target: "swift",
      remBase: item.remBase,
    });
    result.observations.push({
      ...item,
      web: web.dot(item.input),
      native: native.dot(item.input),
      flutter: flutter.dot(item.input),
      ir,
      swift: swift.content,
    });
  }

  const probe = resolve(root, `typography-${mode}.mts`);
  await writeFile(
    probe,
    `import {createDotConfig,dot} from '@hua-labs/dot';import {dot as native} from '@hua-labs/dot/native';import {dot as flutter} from '@hua-labs/dot/flutter';import {resolveToIR,codegen,SwiftEmitter} from '@hua-labs/dot/codegen';createDotConfig({theme:{fontSize:{policy:'1.5rem'},lineHeight:{policy:'2rem'}}});const input='text-policy leading-policy';const definitions=[{name:'policy',input}];void[dot(input),native(input),flutter(input),resolveToIR(definitions),codegen(definitions,new SwiftEmitter(),{target:'swift'})];`,
    { flag: "wx" },
  );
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
      probe,
    ],
    { cwd: root, encoding: "utf8", timeout: 30000 },
  );
  result.types = {
    status: types.status,
    stdout: types.stdout,
    stderr: types.stderr,
  };
  assert.equal(types.status, 0, types.stdout + types.stderr);

  const dist = resolve(entries["@hua-labs/dot"].path, "..");
  const html = `<!doctype html><meta charset="utf-8"><title>Public DOT typography units</title><style>body{font-family:sans-serif;margin:24px}p{margin:12px 0;border:1px solid #ccc}</style><h1>Configured font and leading</h1><script type="module">import {createDotConfig,dot} from '/dot/index.mjs';window.samples=[];for(const item of ${JSON.stringify(cases)}){document.documentElement.style.fontSize=item.remBase+'px';createDotConfig(item.config);const p=document.createElement('p');p.textContent=item.name+' — public DOT typography';Object.assign(p.style,dot(item.input));document.body.append(p);const s=getComputedStyle(p);window.samples.push({name:item.name,fontSize:s.fontSize,lineHeight:s.lineHeight});p.style.fontSize=s.fontSize;p.style.lineHeight=s.lineHeight;}window.ready=true;</script>`;
  server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url, "http://127.0.0.1");
      if (url.pathname.startsWith("/dot/")) {
        const file = resolve(dist, url.pathname.slice(5));
        assert.ok(file.startsWith(`${dist}${sep}`));
        response.setHeader("Content-Type", "text/javascript; charset=utf-8");
        response.end(await readFile(file));
      } else {
        response.setHeader("Content-Type", "text/html; charset=utf-8");
        response.end(html);
      }
    } catch (error) {
      response.statusCode = 500;
      response.end(String(error));
    }
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const { chromium } = require("playwright");
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  page.on("pageerror", (error) => result.errors.push(String(error)));
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await page.waitForFunction(() => window.ready === true);
  const rendered = await page.evaluate(() => window.samples);
  result.browser = { version: browser.version(), rendered };
  await page.screenshot({ path: `${output}.png`, fullPage: true });
  for (const observation of result.observations) {
    const css = rendered.find((item) => item.name === observation.name);
    assert.equal(parseFloat(css.fontSize), observation.remBase * 1.5);
    assert.equal(parseFloat(css.lineHeight), observation.expected);
    const values = {
      native: observation.native.lineHeight,
      flutter:
        observation.flutter.textStyle.height *
        observation.flutter.textStyle.fontSize,
      ir:
        observation.ir.typography.lineHeight *
        observation.ir.typography.fontSize,
    };
    for (const [target, actual] of Object.entries(values)) {
      if (Math.abs(actual - observation.expected) > 0.000001)
        result.mismatches.push({
          name: observation.name,
          target,
          actual,
          expected: observation.expected,
        });
    }
    if (mode === "corrected")
      assert.ok(
        observation.swift.includes(
          `.lineSpacing(${observation.expected - observation.remBase * 1.5})`,
        ),
      );
  }
  assert.deepEqual(result.errors, []);
  if (mode === "baseline") {
    assert.deepEqual(
      result.mismatches.map(({ name, target }) => `${name}:${target}`),
      [
        "normal16:native",
        "rem16:flutter",
        "rem16:ir",
        "px16:ir",
        "normal20:native",
        "rem20:flutter",
        "rem20:ir",
      ],
    );
  } else assert.deepEqual(result.mismatches, []);
} catch (error) {
  result.failure = String(error.stack ?? error);
  process.exitCode = 1;
} finally {
  await browser?.close();
  if (server) await new Promise((done) => server.close(done));
  await writeFile(output, JSON.stringify(result, null, 2) + "\n", {
    flag: "wx",
  });
  console.log(
    JSON.stringify({
      output,
      mode,
      mismatches: result.mismatches,
      errors: result.errors,
      failure: result.failure,
    }),
  );
}
