// Task-local combined-package witness, not a replacement family-wide matrix.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { realpath, writeFile, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { createServer } from "node:http";

const [root, output] = process.argv.slice(2);
const require = createRequire(resolve(root, "package.json"));
const entries = {};
async function entry(name) {
  const path = await realpath(require.resolve(name));
  assert.ok(path.startsWith(`${await realpath(root)}/node_modules/`));
  entries[name] = path;
  return import(pathToFileURL(path));
}
const result = {
  root,
  node: process.version,
  entries,
  observations: {},
  errors: [],
  failure: null,
  limits:
    "Combined installed tarballs/Node/HTTP/Chromium, not devices, Swift/Dart/Compose compilation, installed editor replay, full MCP matrix or published release.",
};
let browser, server, client;
try {
  const d = await entry("@hua-labs/dot");
  const n = await entry("@hua-labs/dot/native");
  const c = await entry("@hua-labs/dot/class");
  const a = await entry("@hua-labs/dot-aot");
  const parserManifest = createRequire(entries["@hua-labs/dot-aot"]).resolve(
    "@babel/parser/package.json",
  );
  const parserVersion = JSON.parse(
    await readFile(parserManifest, "utf8"),
  ).version;
  const [parserMajor, parserMinor, parserPatch] = parserVersion
    .split(".")
    .map(Number);
  assert.ok(
    parserMajor === 7 &&
      (parserMinor > 29 || (parserMinor === 29 && parserPatch >= 9)),
    "Use dot-aot's declared parser ^7.29.9, not a hoisted Babel8 parser",
  );
  result.observations.parser = { parserManifest, parserVersion };
  const g = await entry("@hua-labs/dot/codegen");
  const { chromium } = require("playwright");
  d.createDotConfig();
  const factory = n.dotVariants({
    base: "p-4 rotate-45 ring-2 ring-blue-500 shadow-sm cursor-pointer",
    variants: { active: { true: "m-2", false: "m-1" } },
    defaultVariants: { active: true },
    compoundVariants: [{ conditions: { active: true }, dot: "rounded-lg" }],
  });
  const native = factory();
  assert.equal(native.padding, 16);
  assert.equal(factory({ active: false }).margin, 4);
  assert.ok(Array.isArray(native.transform));
  assert.equal(native.cursor, undefined);
  assert.equal(d.dotVariants({ base: "p-4" })().padding, "16px");
  const state = d.dotMap("ring-2 shadow-sm focus:ring-blue-500");
  assert.ok(state.focus.boxShadow.includes("0 0 0 2px #0079b1"));
  assert.ok(state.focus.boxShadow.includes("0.05"));
  assert.equal(
    d.dot("ring-2 ring-blue-500").boxShadow,
    d.dot("ring-blue-500 ring-2").boxShadow,
  );
  assert.ok(!JSON.stringify([native, state]).match(/__dot_|--dot-c-/));
  const conditional = spawnSync(
    process.execPath,
    [
      "--conditions=react-native",
      "--input-type=module",
      "--eval",
      "import{dotVariants}from'@hua-labs/dot';console.log(JSON.stringify(dotVariants({base:'p-4'})()));",
    ],
    { cwd: root, encoding: "utf8", timeout: 10000 },
  );
  assert.equal(conditional.status, 0, conditional.stderr);
  assert.equal(JSON.parse(conditional.stdout).padding, 16);
  result.observations.entries = {
    native,
    state,
    conditional: JSON.parse(conditional.stdout),
  };

  const probe = resolve(root, "public-types.mts");
  await writeFile(
    probe,
    `import{dotVariants as native}from'@hua-labs/dot/native';import type{RNStyleObject}from'@hua-labs/dot/native';import{dotVariants as web}from'@hua-labs/dot';import{dotCSS}from'@hua-labs/dot/class';import{transformSource}from'@hua-labs/dot-aot';const n:RNStyleObject=native({base:'p-4'})();const w=web({base:'p-4'})();dotCSS('ring-2');transformSource("import{dot}from'@hua-labs/dot';dot('p-4')");void[n,w];`,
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
  assert.equal(types.status, 0, types.stdout + types.stderr);
  result.observations.strictPublicTypes = "pass, skipLibCheck=false";

  function execute(code) {
    const child = spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "--eval",
        `${code}\nconsole.log(JSON.stringify(styles));`,
      ],
      { cwd: root, encoding: "utf8", timeout: 10000 },
    );
    assert.equal(child.status, 0, child.stderr);
    return JSON.parse(child.stdout);
  }
  const configured =
    "import{dot,createDotConfig}from'@hua-labs/dot';createDotConfig({theme:{spacing:{4:'37px'}}});const styles=dot('p-4');";
  assert.equal(a.transformSource(configured), null);
  const configuredStyle = execute(configured);
  assert.equal(configuredStyle.padding, "37px");
  const transformed = a.transformSource(
    "import{dot}from'@hua-labs/dot';const styles=dot('ring-2 ring-blue-500');",
  );
  assert.equal(transformed.extractions, 1);
  const aotStyle = execute(transformed.code);
  assert.equal(aotStyle.boxShadow, "0 0 0 2px #0079b1");
  result.observations.aot = {
    configuredStyle,
    aotStyle,
    extractionCount: transformed.extractions,
  };
  const generated = g.codegen(
    [{ name: "card", input: "p-4 w-8 max-w-64 font-bold" }],
    new g.SwiftEmitter(),
  );
  assert.equal(generated.styleCount, 1);
  assert.ok(generated.content.includes("fontWeight"));
  result.observations.codegen = {
    styleCount: 1,
    sha256: createHash("sha256").update(generated.content).digest("hex"),
    compiled: false,
  };

  const { Client } = await import(
    pathToFileURL(require.resolve("@modelcontextprotocol/sdk/client/index.js"))
  );
  const { StdioClientTransport } = await import(
    pathToFileURL(require.resolve("@modelcontextprotocol/sdk/client/stdio.js"))
  );
  let stderr = "";
  const cli = resolve(root, "node_modules/@hua-labs/dot-mcp/dist/index.js");
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [cli],
    cwd: root,
    stderr: "pipe",
  });
  transport.stderr?.on("data", (data) => {
    stderr += data;
  });
  client = new Client({ name: "m1082-combined-consumer", version: "1.0.0" });
  client.onerror = (error) => result.errors.push(String(error));
  await client.connect(transport);
  const tools = (await client.listTools()).tools;
  assert.equal(tools.length, 9);
  const resolved = await client.callTool({
    name: "dot_resolve",
    arguments: { input: "ring-2 ring-blue-500" },
  });
  assert.equal(
    JSON.parse(resolved.content[0].text).boxShadow,
    aotStyle.boxShadow,
  );
  const cssReply = await client.callTool({
    name: "dot_css",
    arguments: { input: "ring-2 ring-blue-500 shadow-sm" },
  });
  const cssData = JSON.parse(cssReply.content[0].text).data;
  assert.ok(cssData.css.includes("--dot-c-"));
  const aotReply = await client.callTool({
    name: "dot_aot_transform",
    arguments: { source: configured },
  });
  assert.equal(JSON.parse(aotReply.content[0].text).data.extractions, 0);
  const refused = await client.callTool({
    name: "dot_css",
    arguments: { input: "x".repeat(8193) },
  });
  assert.equal(refused.isError, true);
  await client.close();
  client = undefined;
  assert.equal(stderr, "");
  result.observations.mcp = {
    tools: 9,
    calls: 4,
    fullMatrixReplayed: false,
    resolved: JSON.parse(resolved.content[0].text),
    configuredGuard: true,
    oversizedRefused: true,
    stderr,
  };

  const cases = {
    ring: "ring-2 ring-blue-500 shadow-sm",
    grid: "grid space-y-4",
    gradient: "bg-gradient-to-r from-red-500 to-blue-500",
    state: "ring-2 shadow-sm hover:ring-blue-500 focus:ring-4",
    media: "ring-2 ring-blue-500 md:ring-8",
    parent: "ring-8 ring-red-500 shadow-lg",
    child: "ring-blue-500",
    pseudo:
      "before:content-['x'] before:space-y-4 before:ring-2 before:ring-blue-500",
  };
  c.syncClassConfig();
  c.dotReset();
  const document = (naming) =>
    c.dotRunInScopeAsync(async () => {
      await Promise.resolve();
      const names = Object.fromEntries(
        Object.entries(cases).map(([key, text]) => [
          key,
          c.dotClass(text, { naming }),
        ]),
      );
      c.dotClass("ring-2 ring-blue-500", { naming }); // cache hit after responsive rule must not reinsert base.
      if (naming === "atomic")
        assert.ok(
          names.ring.includes("dot-ring-2") &&
            names.ring.includes("dot-ring-blue-500"),
        );
      return names;
    });
  const docs = [
    await document("atomic"),
    ...(await Promise.all([document("atomic"), document("hash")])),
  ];
  assert.equal(c.dotFlush(), "");
  server = createServer((request, response) => {
    const doc = docs[Number(request.url.slice(1))] ?? docs[0];
    const names = doc.result;
    const boxes = Object.keys(cases)
      .filter((id) => id !== "child")
      .map(
        (id) =>
          `<div tabindex="0" id="${id}" class="${names[id]}">${id}${id === "parent" ? `<div id="child" class="${names.child}">child</div>` : ""}</div>`,
      )
      .join("");
    response.setHeader("Content-Type", "text/html; charset=utf-8");
    response.end(
      `<!doctype html><style>:root{--color-ring:#123456}main>div{margin:12px;min-height:20px}${doc.css}${cssData.css}</style><main>${boxes}<div id="override" class="${names.ring}" style="box-shadow:1px 2px 3px rgb(1,2,3)">override</div><div id="aot" style="padding:${configuredStyle.padding};box-shadow:${aotStyle.boxShadow}">aot</div><div id="mcp" class="${cssData.className}">mcp</div></main>`,
    );
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width: 600, height: 1000 },
  });
  page.on("pageerror", (error) => result.errors.push(error.message));
  const observations = [];
  const read = (id, pseudo) =>
    page.locator(`#${id}`).evaluate((el, pseudo) => {
      const s = getComputedStyle(el, pseudo);
      return {
        shadow: s.boxShadow,
        image: s.backgroundImage,
        display: s.display,
        direction: s.flexDirection,
        gap: s.rowGap,
        padding: s.padding,
      };
    }, pseudo);
  for (let index = 0; index < docs.length; index++) {
    await page.setViewportSize({ width: 600, height: 1000 });
    await page.goto(`http://127.0.0.1:${server.address().port}/${index}`);
    const ring = await read("ring"),
      grid = await read("grid"),
      gradient = await read("gradient"),
      child = await read("child"),
      pseudo = await read("pseudo", "::before");
    assert.ok(ring.shadow.includes("rgb(0, 121, 177) 0px 0px 0px 2px"));
    assert.equal(grid.display, "grid");
    assert.equal(grid.gap, "16px");
    assert.ok(
      gradient.image.includes("to right") &&
        gradient.image.includes("rgb(202, 44, 34)"),
    );
    assert.ok(child.shadow.includes("3px") && !child.shadow.includes("0.1"));
    assert.equal(pseudo.display, "flex");
    assert.equal(pseudo.gap, "16px");
    assert.ok(pseudo.shadow.includes("2px"));
    await page.locator("#state").hover();
    const hover = await read("state");
    assert.ok(
      hover.shadow.includes("rgb(0, 121, 177) 0px 0px 0px 2px") &&
        hover.shadow.includes("0.05"),
    );
    await page.locator("#state").focus();
    const focus = await read("state");
    assert.ok(focus.shadow.includes("4px"));
    await page.setViewportSize({ width: 900, height: 1000 });
    const media = await read("media");
    assert.ok(media.shadow.includes("8px"));
    assert.equal(
      (await read("override")).shadow,
      "rgb(1, 2, 3) 1px 2px 3px 0px",
    );
    assert.equal((await read("aot")).padding, "37px");
    assert.ok((await read("mcp")).shadow.includes("2px"));
    observations.push({
      index,
      ring,
      grid,
      gradient,
      child,
      pseudo,
      hover,
      focus,
      media,
    });
  }
  result.observations.browser = observations;
  await page.screenshot({
    path: resolve(root, "combined.png"),
    fullPage: true,
  });
  assert.deepEqual(result.errors, []);
} catch (error) {
  result.failure = { message: error.message, stack: error.stack };
  process.exitCode = 1;
} finally {
  await client?.close();
  await browser?.close();
  if (server) await new Promise((done) => server.close(done));
  result.ownedChildrenClosed = true;
  await writeFile(output, JSON.stringify(result, null, 2) + "\n", {
    flag: "wx",
  });
  console.log(
    JSON.stringify({
      passed: result.failure === null,
      failure: result.failure?.message,
      errors: result.errors,
    }),
  );
}
