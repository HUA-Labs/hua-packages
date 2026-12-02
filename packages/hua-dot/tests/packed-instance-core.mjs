// Public installed Dot -> strict declarations -> overlapping SSR -> native browser.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  copyFileSync,
  realpathSync,
} from "node:fs";
import { createServer } from "node:http";
import { spawnSync } from "node:child_process";
import { dirname, resolve, join } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { performance } from "node:perf_hooks";
const [consumerArg, outputArg] = process.argv.slice(2);
const consumer = realpathSync(resolve(consumerArg)),
  output = resolve(outputArg);
mkdirSync(output, { recursive: true });
const owner = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const tooling = createRequire(join(owner, "package.json"));
const installed = createRequire(join(consumer, "package.json"));
const entry = installed.resolve("@hua-labs/dot");
assert.ok(entry.startsWith(consumer + "/"));
const fixture = join(consumer, "instance-consumer.ts");
copyFileSync(
  resolve(
    dirname(fileURLToPath(import.meta.url)),
    "../test/packed-instance-consumer.ts",
  ),
  fixture,
);
const tsconfig = {
  compilerOptions: {
    target: "ES2022",
    module: "NodeNext",
    moduleResolution: "NodeNext",
    strict: true,
    skipLibCheck: false,
    lib: ["ES2022", "DOM"],
    types: [],
    outDir: "emitted",
  },
  files: ["instance-consumer.ts"],
};
writeFileSync(
  join(consumer, "tsconfig.json"),
  JSON.stringify(tsconfig, null, 2),
);
const tsc = spawnSync(
  process.execPath,
  [
    tooling.resolve("typescript/bin/tsc"),
    "-p",
    join(consumer, "tsconfig.json"),
  ],
  { encoding: "utf8" },
);
writeFileSync(join(output, "strict-dts.log"), tsc.stdout + tsc.stderr);
if (tsc.status !== 0)
  throw new Error("Installed strict DTS failed; see strict-dts.log");
const f = await import(
  pathToFileURL(join(consumer, "emitted/instance-consumer.js"))
);
const d = await import(pathToFileURL(entry));
const cl = await import(
  pathToFileURL(installed.resolve("@hua-labs/dot/class"))
);
const n = await import(
  pathToFileURL(installed.resolve("@hua-labs/dot/native"))
);
const fl = await import(
  pathToFileURL(installed.resolve("@hua-labs/dot/flutter"))
);
const result = {
  entry,
  observations: [],
  errors: [],
  failure: null,
  childrenClosed: false,
};
function check(name, pass, detail) {
  result.observations.push({ name, pass, detail });
  if (!pass) throw new Error(name);
}
let browser, server;
async function verifyPlainCopies() {
  const engine = d.createDot();
  const variant = engine.dotVariants({ base: "p-4" });
  const boundNative = d
    .createDot({ runtime: "native" })
    .dotVariants({ base: "rotate-45" });
  const legacyVariant = d.dotVariants({ base: "p-4" });
  const nativeEntryVariant = n.dotVariants({ base: "rotate-45" });
  const cases = [
    ["root", () => d.dot("p-4"), ["padding"], true],
    ["instance root", () => engine.dot("p-4"), ["padding"], true],
    ["map", () => engine.dotMap("p-4 hover:p-8"), ["hover", "padding"], true],
    ["class", () => engine.dotCSS("p-4"), ["css"], true],
    ["legacy class", () => cl.dotCSS("p-4"), ["css"], true],
    ["native", () => n.dot("rotate-45"), ["transform", 0, "rotate"], true],
    [
      "Flutter",
      () => fl.dot("bg-gradient-to-r from-red-500 to-blue-500"),
      ["decoration", "gradient", "colors", 0],
      true,
    ],
    [
      "instance native",
      () => engine.dot("rotate-45", { target: "native" }),
      ["transform", 0, "rotate"],
      true,
    ],
    [
      "instance Flutter",
      () => engine.dot("p-4", { target: "flutter" }),
      ["padding", "left"],
      true,
    ],
    ["variant", variant, ["padding"], false],
    ["legacy variant", legacyVariant, ["padding"], false],
    ["native variant", boundNative, ["transform", 0, "rotate"], false],
    [
      "native entry variant",
      nativeEntryVariant,
      ["transform", 0, "rotate"],
      false,
    ],
  ];
  function frozenPlain(value) {
    if (!value || typeof value !== "object") return true;
    return (
      Object.isFrozen(value) &&
      Object.getPrototypeOf(value) ===
        (Array.isArray(value) ? Array.prototype : Object.prototype) &&
      Object.values(value).every(frozenPlain)
    );
  }
  function parent(value, path) {
    return path.slice(0, -1).reduce((v, k) => v[k], value);
  }
  for (const [name, get, path, cached] of cases) {
    const value = get(),
      before = JSON.stringify(value),
      key = path.at(-1);
    const clone = structuredClone(value),
      jsonCopy = JSON.parse(before);
    assert.deepEqual(clone, value);
    assert.deepEqual(jsonCopy, value);
    assert.ok(frozenPlain(value));
    assert.equal(Object.isFrozen(clone), false);
    parent(clone, path)[key] = "owned-copy";
    parent(jsonCopy, path)[key] = "json-copy";
    const target = parent(value, path);
    assert.throws(
      () =>
        Function("v", "k", '"use strict"; v[k]="strict-mutation"')(target, key),
      TypeError,
    );
    Function("v", "k", 'v[k]="sloppy-mutation"')(target, key);
    assert.equal(Reflect.set(target, key, "reflect-mutation"), false);
    assert.equal(Reflect.deleteProperty(target, key), false);
    assert.equal(JSON.stringify(get()), before);
    assert.equal(Object.freeze(value), value);
    assert.equal(get() === value, cached);
    check("Plain copy + mutation isolation: " + name, true, {
      path,
      cached,
      strictThrows: true,
      sloppyUnchanged: true,
      writableCopies: true,
    });
  }
  // This host supplies an existing React development closure; never a product alias.
  const reactHost = createRequire(
    realpathSync(process.env.DOT_REACT_DOM_MANIFEST),
  );
  const React = reactHost("react"),
    { renderToString } = reactHost("./server.node.js");
  assert.notEqual(process.env.NODE_ENV, "production");
  const style = engine.dot("p-4");
  const html = renderToString(
    React.createElement(
      "div",
      { style: Object.freeze(style) },
      "frozen plain style",
    ),
  );
  check(
    "React development frozen style consumption",
    html.includes("padding:16px") && style === engine.dot("p-4"),
    { html, react: React.version, nodeEnv: process.env.NODE_ENV ?? "unset" },
  );
  check(
    "Caller source remains mutable",
    (() => {
      const source = { theme: { spacing: { 4: "18px" } } };
      const captured = d.createDot(source);
      source.theme.spacing[4] = "27px";
      return (
        !Object.isFrozen(source.theme.spacing) &&
        captured.dot("p-4").padding === "18px"
      );
    })(),
  );
  check(
    "No-cache and variant plain fresh results",
    engine.dotVariants({ base: "p-4" })() !== variant() &&
      frozenPlain(d.createDot({ cache: false }).dot("p-4")),
  );
  result.mode = "plain-result-copies-only";
  result.environment = { node: process.version, react: React.version };
}
try {
  if (process.env.DOT_RESULT_COPY_ONLY === "1") {
    await verifyPlainCopies();
  } else {
    const ssr = await f.render();
    check(
      "Overlapping A/B SSR config and collectors",
      ssr.ssr.A.css.includes("#123456") &&
        !ssr.ssr.A.css.includes("#654321") &&
        ssr.ssr.B.css.includes("#654321") &&
        !ssr.ssr.B.css.includes("#123456"),
      ssr.ssr,
    );
    const a = d.createDot(f.definitions.A),
      b = d.createDot(f.definitions.B);
    const [one, two] = await Promise.all([
      a.dotRunInScopeAsync(async () => {
        a.dotCSS("p-4");
        await Promise.resolve();
        return "one";
      }),
      a.dotRunInScopeAsync(async () => {
        a.dotCSS("bg-brand-500");
        return "two";
      }),
    ]);
    check(
      "Same engine overlapping request scopes",
      !one.css.includes("background-color") && !two.css.includes("padding:"),
      { one, two },
    );
    const source = { theme: { colors: { brand: { 500: "#010203" } } } };
    const captured = d.createDot(source);
    source.theme.colors.brand[500] = "#ffffff";
    check(
      "Caller nested config remains writable but engine detached",
      captured.dot("bg-brand-500").backgroundColor === "#010203" &&
        !Object.isFrozen(source.theme.colors.brand),
    );
    const variant = a.dotVariants({
      base: "p-4",
      variants: { tone: { brand: "bg-brand-500" } },
    });
    d.createDotConfig({ theme: { colors: { brand: { 500: "#ff0000" } } } });
    cl.syncClassConfig();
    check(
      "Bound lazy variant independent of global setup",
      variant({ tone: "brand" }).backgroundColor === "#123456" &&
        cl.dotCSS("bg-brand-500").css.includes("#ff0000"),
    );
    const mutations = [
      [
        "root",
        () => {
          a.dot("p-4").padding = "999px";
        },
      ],
      [
        "map",
        () => {
          a.dotMap("hover:p-4").hover.padding = "999px";
        },
      ],
      [
        "native transform",
        () => n.dot("rotate-45").transform.push({ rotate: "0deg" }),
      ],
      [
        "Flutter array",
        () =>
          fl
            .dot("bg-gradient-to-r from-red-500 to-blue-500")
            .decoration.gradient.colors.push("red"),
      ],
      [
        "variant",
        () => {
          variant().padding = "999px";
        },
      ],
      [
        "class",
        () => {
          a.dotCSS("p-4").css = "poison";
        },
      ],
    ];
    for (const [name, mutate] of mutations) {
      let threw = false;
      try {
        mutate();
      } catch (e) {
        threw = e instanceof TypeError;
      }
      check("Mutation refused: " + name, threw);
    }
    Function("v", 'v.padding="999px"')(a.dot("p-4"));
    check(
      "Second consumer, sloppy write and idempotent freeze remain safe",
      a.dot("p-4").padding === "18px" &&
        Object.freeze(a.dot("p-4")) === a.dot("p-4") &&
        b.dot("p-4").padding === "26px",
    );
    // Bounded mechanism measurement: warm cached access versus uncached protected output.
    const uncached = d.createDot({ cache: false });
    const iterations = 10000;
    let t = performance.now();
    for (let i = 0; i < iterations; i++) a.dot("p-4");
    const cachedMs = performance.now() - t;
    t = performance.now();
    for (let i = 0; i < iterations; i++) uncached.dot("p-4");
    result.cost = {
      iterations,
      cachedMs,
      uncachedProtectedMs: performance.now() - t,
      identity: a.dot("p-4") === a.dot("p-4"),
      claim:
        "local mechanism observation, not cross-machine performance benchmark",
    };
    writeFileSync(join(output, "ssr.json"), JSON.stringify(ssr, null, 2));
    const browserEntry = join(consumer, "browser-entry.ts");
    writeFileSync(
      browserEntry,
      'import {mount} from "./instance-consumer"; (window as any).dotDemo=mount();',
    );
    await tooling("esbuild").build({
      entryPoints: [browserEntry],
      bundle: true,
      platform: "browser",
      format: "esm",
      outfile: join(output, "app.js"),
      sourcemap: true,
      logLevel: "silent",
    });
    const html = `<!doctype html><html lang="ko"><meta charset="utf-8"><style>body{font:16px system-ui;margin:24px;max-width:1000px}section{background:#eef2f5;margin:20px 0;padding:12px;border-radius:12px}.sample{margin:10px;border:1px solid #999;border-radius:6px;min-width:150px}button{cursor:pointer}output{display:block;margin:12px;color:#174}pre{white-space:pre-wrap}${ssr.css}</style>${ssr.html}<details><summary>실제 실행 예제 코드</summary><pre>${readFileSync(fixture, "utf8").replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</pre></details><script type="module" src="/app.js"></script></html>`;
    writeFileSync(join(output, "index.html"), html);
    server = createServer((req, res) => {
      res.setHeader(
        "Content-Type",
        req.url === "/app.js" ? "text/javascript" : "text/html; charset=utf-8",
      );
      res.end(
        req.url === "/app.js" ? readFileSync(join(output, "app.js")) : html,
      );
    });
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    const { chromium } = tooling("@playwright/test");
    browser = await chromium.launch();
    result.environment = {
      node: process.version,
      chromium: browser.version(),
      playwright: tooling("@playwright/test/package.json").version,
    };
    const url = "http://127.0.0.1:" + server.address().port;
    const nojs = await browser.newContext({ javaScriptEnabled: false });
    const initial = await nojs.newPage();
    await initial.goto(url);
    const read = (page, id) =>
      page.locator("#" + id).evaluate((e) => {
        const s = getComputedStyle(e);
        return {
          background: s.backgroundColor,
          color: s.color,
          padding: s.paddingTop,
          hover: e.matches(":hover"),
          focus: e.matches(":focus"),
        };
      });
    for (const [id, color, padding] of [
      ["A", "rgb(18, 52, 86)", "18px"],
      ["B", "rgb(101, 67, 33)", "26px"],
    ])
      for (const route of ["inline", "class", "atomic", "variant"]) {
        const actual = await read(initial, id + "-" + route);
        check(
          "No-JS A/B " + id + "/" + route,
          actual.background === color && actual.padding === padding,
          actual,
        );
      }
    await nojs.close();
    const page = await browser.newPage({
      viewport: { width: 1100, height: 900 },
    });
    page.on("pageerror", (e) => result.errors.push(e.message));
    await page.goto(url);
    await page.waitForFunction(() => !!window.dotDemo);
    for (const [id, color, padding, primary, foreground] of [
      ["A", "rgb(18, 52, 86)", "18px", "rgb(17, 119, 68)", "rgb(16, 32, 48)"],
      [
        "B",
        "rgb(101, 67, 33)",
        "26px",
        "rgb(136, 85, 187)",
        "rgb(241, 226, 211)",
      ],
    ])
      for (const route of ["inline", "class", "atomic"]) {
        const target = page.locator("#" + id + "-" + route);
        await page.locator("#outside").click();
        let actual = await read(page, id + "-" + route);
        check(
          "Client independent " + id + "/" + route,
          actual.background === color && actual.padding === padding,
          actual,
        );
        await target.click();
        actual = await read(page, id + "-" + route);
        check(
          "Concurrent hover/focus " + id + "/" + route,
          actual.background === primary &&
            actual.color === foreground &&
            actual.hover &&
            actual.focus,
          actual,
        );
        await page.evaluate(() =>
          window.dotDemo.override({
            backgroundColor: "#010203",
            color: "#ffffff",
          }),
        );
        actual = await read(page, id + "-" + route);
        check(
          "Caller override " + id + "/" + route,
          actual.background === "rgb(1, 2, 3)" &&
            actual.color === "rgb(255, 255, 255)",
          actual,
        );
        await page.evaluate(() => window.dotDemo.override({}));
        actual = await read(page, id + "-" + route);
        check(
          "Caller withdrawal " + id + "/" + route,
          actual.background === primary && actual.color === foreground,
          actual,
        );
      }
    await page.locator("#theme").click();
    for (const [id, primary] of [
      ["A", "rgb(34, 85, 136)"],
      ["B", "rgb(153, 102, 34)"],
    ]) {
      await page.locator("#" + id + "-class").hover();
      const actual = await read(page, id + "-class");
      check(
        "Semantic theme without engine recreation " + id,
        actual.background === primary,
        actual,
      );
    }
    await page.locator("#mutation").click();
    check(
      "Browser mutation then second consumer",
      (await page.locator("#mutation-result").textContent()) ===
        "쓰기 거부 · 다음 소비자 정상",
    );
    check(
      "Browser cached maps unchanged",
      await page.evaluate(() => window.dotDemo.cacheUnchanged()),
    );
    check(
      "Browser legacy setup remains separate",
      await page.evaluate(
        () => window.dotDemo.legacy.root.backgroundColor === "#ff0000",
      ),
    );
    await page.screenshot({ path: join(output, "paired.png"), fullPage: true });
    check("No browser errors", result.errors.length === 0, result.errors);
  }
} catch (e) {
  result.failure = e.stack || String(e);
} finally {
  await browser?.close();
  if (server) await new Promise((r) => server.close(r));
  result.childrenClosed = true;
  writeFileSync(
    join(output, "result.json"),
    JSON.stringify(result, null, 2) + "\n",
  );
  console.log(
    JSON.stringify({
      observations: result.observations.length,
      failed: result.observations.filter((x) => !x.pass),
      errors: result.errors,
      failure: result.failure,
      childrenClosed: result.childrenClosed,
    }),
  );
  if (result.failure || result.errors.length) process.exitCode = 1;
}
