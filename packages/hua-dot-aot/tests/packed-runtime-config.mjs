// Usage: node tests/packed-runtime-config.mjs <independent-installed-root> <evidence-dir>
// Install the named Dot/AOT tarballs and declared Babel/Vite dependencies first.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const [rootArg, outArg] = process.argv.slice(2);
assert(rootArg && outArg);
const root = resolve(rootArg),
  out = resolve(outArg);
const require = createRequire(join(root, "package.json"));
const load = (name) => import(pathToFileURL(require.resolve(name)).href);
const { transformSource } = await load("@hua-labs/dot-aot");
const { default: aotVite } = await load("@hua-labs/dot-aot/vite");
const { default: aotBabel } = await load("@hua-labs/dot-aot/babel");
const { transformAsync } = await load("@babel/core");
const { build } = await load("vite");
const { chromium } = require("playwright");
mkdirSync(out, { recursive: true });
const source = `import {dot,createDotConfig} from '@hua-labs/dot';
createDotConfig({theme:{spacing:{'4':'37px'}}});
export const styles=dot('p-4');`;
const transformed = transformSource(source);
assert.equal(
  transformed,
  null,
  "configuration-bearing module must stay runtime",
);
const babel = await transformAsync(source, {
  plugins: [aotBabel],
  configFile: false,
  babelrc: false,
});
const files = [];
for (const mode of ["runtime", "core", "babel", "vite"]) {
  const dir = mkdtempSync(join(root, `configured-${mode}-`));
  const code = mode === "babel" ? babel.code : source;
  writeFileSync(
    join(dir, "entry.js"),
    code +
      `\nconst el=document.createElement('div');el.id='sample';el.textContent='${mode}';Object.assign(el.style,styles);document.body.append(el);window.ready=true;`,
  );
  await build({
    root: dir,
    configFile: false,
    plugins: mode === "vite" ? [aotVite()] : [],
    logLevel: "error",
    build: {
      emptyOutDir: false,
      minify: false,
      lib: { entry: join(dir, "entry.js"), formats: ["es"], fileName: "entry" },
      outDir: join(dir, "dist"),
    },
  });
  const path = join(dir, "dist/entry.js");
  files.push({
    mode,
    path,
    sha256: createHash("sha256").update(readFileSync(path)).digest("hex"),
  });
}
const server = createServer((req, res) => {
  const file = files.find((f) => req.url === `/${f.mode}.js`);
  if (file) {
    res.setHeader("Content-Type", "text/javascript");
    res.end(readFileSync(file.path));
    return;
  }
  const page = files.find((f) => req.url === `/${f.mode}`);
  if (page) {
    res.setHeader("Content-Type", "text/html");
    res.end(
      `<!doctype html><script type="module" src="/${page.mode}.js"></script>`,
    );
    return;
  }
  res.writeHead(404).end();
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
let browser;
const observations = [],
  errors = [];
try {
  browser = await chromium.launch({ headless: true });
  for (const file of files) {
    const page = await browser.newPage();
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(`http://127.0.0.1:${server.address().port}/${file.mode}`);
    await page.waitForFunction(() => window.ready === true);
    const padding = await page
      .locator("#sample")
      .evaluate((e) => getComputedStyle(e).padding);
    observations.push({ ...file, padding });
    assert.equal(
      padding,
      "37px",
      `${file.mode} must preserve runtime configuration`,
    );
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await new Promise((r) => server.close(r));
}
const result = {
  root,
  node: process.version,
  packageEntry: require.resolve("@hua-labs/dot-aot"),
  source,
  observations,
  errors,
  ownedChildrenClosed: true,
  scope:
    "Actual packed public core/Babel/Vite → executed build outputs → Chromium computed padding; not whole-program configuration analysis",
};
writeFileSync(join(out, "result.json"), JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify(result, null, 2));
