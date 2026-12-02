// State typography only: actual CSS event consumption vs public numeric recipes.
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
const result = {
  mode,
  root,
  node: process.version,
  entries: {},
  observations: [],
  mismatches: [],
  errors: [],
  failure: null,
  limits:
    "HTTP Chromium base/hover CSS and public native/Flutter values; recipe textStyle is merged field-wise. No RN/Flutter renderer/device, concurrent state composition, inherited external fonts, Swift/Dart/Compose compilation or whole-family claim.",
};
let browser, server;
async function entry(name) {
  const path = await realpath(require.resolve(name));
  assert.ok(path.startsWith(`${await realpath(root)}/node_modules/`));
  result.entries[name] = {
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
  const cases = [
    {
      name: "state-leading",
      input: "text-policy hover:leading-normal",
      expected: 36,
    },
    {
      name: "state-font",
      input: "text-policy leading-normal hover:text-large",
      expected: 48,
    },
    {
      name: "state-absolute-leading",
      input: "text-policy hover:leading-policy",
      expected: 32,
    },
    {
      name: "state-font-absolute",
      input: "text-policy leading-policy hover:text-large",
      expected: 32,
    },
    {
      name: "both",
      input: "text-policy leading-normal hover:text-large hover:leading-policy",
      expected: 32,
    },
    {
      name: "unrelated",
      input: "text-policy leading-normal hover:opacity-50",
      expected: 36,
    },
    {
      name: "cascade",
      input:
        "text-policy md:text-large dark:md:text-policy leading-normal dark:md:hover:text-large hover:text-policy",
      options: { dark: true, breakpoint: "md" },
      expected: 48,
    },
    {
      name: "rem20",
      input: "text-policy hover:leading-normal",
      remBase: 20,
      expected: 45,
    },
  ].map((item) => ({
    ...item,
    remBase: item.remBase ?? 16,
    options: item.options ?? {},
    config: {
      remBase: item.remBase ?? 16,
      theme: {
        fontSize: { policy: "1.5rem", large: "2rem" },
        lineHeight: { policy: "2rem" },
      },
    },
  }));
  for (const item of cases) {
    web.createDotConfig(item.config);
    const maps = {
      web: web.dotMap(item.input, item.options),
      native: native.dotMap(item.input, item.options),
      flutter: flutter.dotMap(item.input, item.options),
    };
    assert.deepEqual(
      web.dotMap(item.input, { ...item.options, target: "native" }),
      maps.native,
    );
    assert.deepEqual(
      web.dotMap(item.input, { ...item.options, target: "flutter" }),
      maps.flutter,
    );
    result.observations.push({ ...item, ...maps });
  }
  const probe = resolve(root, `state-typography-${mode}.mts`);
  let guideExample = "";
  if (mode === "corrected") {
    const guide = await readFile(
      resolve(root, "node_modules/@hua-labs/dot/DETAILED_GUIDE.md"),
      "utf8",
    );
    guideExample = guide.match(
      /#### Target state typography\s+```ts\n([\s\S]*?)```/,
    )?.[1];
    assert.ok(
      guideExample,
      "packed Guide must contain the exact executable example",
    );
    result.guideExampleSHA256 = createHash("sha256")
      .update(guideExample)
      .digest("hex");
  }
  await writeFile(
    probe,
    guideExample ||
      "import {dotMap,createDotConfig} from '@hua-labs/dot';import {dotMap as native} from '@hua-labs/dot/native';import {dotMap as flutter} from '@hua-labs/dot/flutter';createDotConfig({theme:{fontSize:{policy:'1.5rem'}}});const input='text-policy hover:leading-normal';const rn=native(input);const recipe=flutter(input);void [{...rn.base,...rn.hover},{...recipe.base.textStyle,...recipe.hover?.textStyle},dotMap(input)];",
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
  const dist = resolve(result.entries["@hua-labs/dot"].path, "..");
  const html = `<!doctype html><meta charset="utf-8"><title>DOT state typography</title><style>body{font-family:sans-serif;margin:24px}#sample{display:block;margin:50px 0;padding:16px;border:1px solid #ccc}</style><h1>Public base → hover → base</h1><p id="label"></p><div id="sample">State typography sample</div><script type="module">import {dotMap,createDotConfig} from '/dot/index.mjs';const cases=${JSON.stringify(cases)};const sample=document.querySelector('#sample');let maps;window.renderSample=(index)=>{const item=cases[index];document.documentElement.style.fontSize=item.remBase+'px';createDotConfig(item.config);maps=dotMap(item.input,item.options);sample.removeAttribute('style');Object.assign(sample.style,maps.base);document.querySelector('#label').textContent=item.name;};sample.addEventListener('mouseenter',()=>Object.assign(sample.style,maps.hover));sample.addEventListener('mouseleave',()=>{sample.removeAttribute('style');Object.assign(sample.style,maps.base);});window.ready=true;</script>`;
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
  browser = await require("playwright").chromium.launch();
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  page.on("pageerror", (error) => result.errors.push(String(error)));
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await page.waitForFunction(() => window.ready === true);
  result.browser = { version: browser.version(), rendered: [] };
  const readCSS = () =>
    page.locator("#sample").evaluate((el) => {
      const s = getComputedStyle(el);
      return {
        fontSize: s.fontSize,
        lineHeight: s.lineHeight,
        opacity: s.opacity,
      };
    });
  for (const [index, item] of result.observations.entries()) {
    await page.mouse.move(0, 0);
    await page.evaluate((index) => window.renderSample(index), index);
    const base = await readCSS();
    await page.locator("#sample").hover();
    const hover = await readCSS();
    assert.equal(parseFloat(hover.lineHeight), item.expected);
    await page.mouse.move(0, 0);
    const restored = await readCSS();
    assert.deepEqual(restored, base);
    result.browser.rendered.push({ name: item.name, base, hover, restored });
    const rn = { ...item.native.base, ...item.native.hover };
    const text = {
      ...item.flutter.base.textStyle,
      ...item.flutter.hover?.textStyle,
    };
    for (const [target, actual] of Object.entries({
      native: rn.lineHeight,
      flutter: text.height * text.fontSize,
    })) {
      if (Math.abs(actual - item.expected) > 1e-6 || !Number.isFinite(actual))
        result.mismatches.push({
          name: item.name,
          target,
          actual,
          expected: item.expected,
        });
    }
  }
  await page.screenshot({ path: `${output}.png` });
  assert.deepEqual(result.errors, []);
  if (mode === "baseline")
    assert.deepEqual(
      result.mismatches.map((x) => `${x.name}:${x.target}`),
      [
        "state-leading:native",
        "state-font:native",
        "state-absolute-leading:flutter",
        "state-font-absolute:flutter",
        "cascade:native",
        "rem20:native",
      ],
    );
  else assert.deepEqual(result.mismatches, []);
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
