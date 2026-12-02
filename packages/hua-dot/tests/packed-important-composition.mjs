import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { join, sep } from "node:path";
import { pathToFileURL } from "node:url";

const consumer = realpathSync(process.argv[2]);
const output = process.argv[3];
const owner = realpathSync(process.argv[4]);
const mode = process.argv[5] ?? "corrected";
const require = createRequire(join(consumer, "package.json"));
const tools = createRequire(join(owner, "package.json"));
const entries = {};
const modules = [];
for (const name of [
  "@hua-labs/dot",
  "@hua-labs/dot/class",
  "@hua-labs/dot/native",
  "@hua-labs/dot/flutter",
]) {
  const path = realpathSync(require.resolve(name));
  assert.ok(path.startsWith(consumer + sep));
  entries[name] = {
    path,
    sha256: createHash("sha256").update(readFileSync(path)).digest("hex"),
  };
  modules.push(await import(pathToFileURL(path)));
}
const [root, classes, native, flutter] = modules;
const cases = [
  {
    input: "!rotate-45 translate-x-4",
    property: "transform",
    value: "rotate(45deg) translateX(16px) !important",
  },
  {
    input: "!rotate-45 !translate-x-4",
    property: "transform",
    value: "rotate(45deg) translateX(16px) !important",
  },
  {
    input: "rotate-45 !translate-x-4",
    property: "transform",
    value: "rotate(45deg) translateX(16px) !important",
  },
  {
    input: "!blur-sm brightness-110",
    property: "filter",
    value: "blur(4px) brightness(1.1) !important",
  },
  {
    input: "!backdrop-blur-sm backdrop-brightness-110",
    property: "backdropFilter",
    value: "blur(4px) brightness(1.1) !important",
  },
  {
    input: "!bg-gradient-to-r from-[#ff0000] to-[#0000ff]",
    property: "backgroundImage",
    value: "linear-gradient(to right, #ff0000, #0000ff) !important",
    atomic: true,
  },
  {
    input:
      "bg-gradient-to-r from-[#ff0000] !from-25% via-[#00ff00] !via-50% to-[#0000ff] !to-90%",
    property: "backgroundImage",
    value:
      "linear-gradient(to right, #ff0000 25%, #00ff00 50%, #0000ff 90%) !important",
    atomic: true,
  },
  {
    input: "bg-gradient-to-r !from-[#ff0000] to-[#0000ff]",
    property: "backgroundImage",
    value: "linear-gradient(to right, #ff0000, #0000ff) !important",
  },
  {
    input: "rotate-45 md:!translate-x-4 md:scale-110",
    property: "transform",
    value: "translateX(16px) scale(1.1) !important",
    options: { breakpoint: "md" },
  },
  {
    input: "rotate-45 hover:!translate-x-4 hover:scale-110",
    property: "transform",
    value: "translateX(16px) scale(1.1) !important",
    state: "hover",
  },
  {
    input: "bg-gradient-to-r from-[#ff0000] to-[#0000ff] hover:!from-25%",
    property: "backgroundImage",
    value: "linear-gradient(to right, #ff0000 25%, #0000ff) !important",
    state: "hover",
  },
  {
    input: "rotate-45 translate-x-4",
    property: "transform",
    value: "rotate(45deg) translateX(16px)",
  },
];
const result = {
  mode,
  consumer,
  node: process.version,
  entries,
  observations: [],
  browser: [],
  mismatches: [],
  errors: [],
  failure: null,
};
let browser, server;
try {
  root.createDotConfig();
  classes.syncClassConfig();
  classes.dotReset();
  const rows = [];
  const styles = [];
  const escape = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll('"', "&quot;")
      .replaceAll("<", "&lt;");
  for (const [i, c] of cases.entries()) {
    const web = c.state
      ? root.dotMap(c.input, c.options)[c.state]
      : root.dot(c.input, c.options);
    const n = c.state
      ? native.dotMap(c.input, c.options)[c.state]
      : native.dot(c.input, c.options);
    const f = c.state
      ? flutter.dotMap(c.input, c.options)[c.state]
      : flutter.dot(c.input, c.options);
    const expected = { [c.property]: c.value };
    const expectedNative = root.adaptNative(expected, { warnDropped: false });
    const expectedFlutter = root.adaptFlutter(expected);
    const passes = {
      webValue: web[c.property] === c.value,
      nativeData: JSON.stringify(n) === JSON.stringify(expectedNative),
      flutterData: JSON.stringify(f) === JSON.stringify(expectedFlutter),
    };
    result.observations.push({
      input: c.input,
      expected,
      web,
      native: n,
      flutter: f,
      passes,
    });
    for (const [k, pass] of Object.entries(passes))
      if (!pass) result.mismatches.push(`${i}:${k}`);
    const property = c.property.replace(/[A-Z]/g, (s) => "-" + s.toLowerCase());
    const value = web[c.property];
    const conflict =
      c.property === "backgroundImage"
        ? "linear-gradient(black, black)"
        : c.property === "transform"
          ? "translateX(0px)"
          : "blur(9px)";
    const hash = classes.dotCSS(c.input);
    styles.push(hash.css);
    rows.push(
      `<section><div id="web-${i}" style="${escape(property + ":" + value)}"></div><div id="reference-${i}" style="${escape(property + ":" + c.value)}"></div><div id="hash-${i}" class="${escape(hash.className)}" style="${c.value.endsWith(" !important") ? escape(property + ":" + conflict) : ""}"></div></section>`,
    );
    if (c.atomic) {
      const atomic = classes.dotCSS(c.input, { naming: "atomic" });
      styles.push(atomic.css);
      rows.push(
        `<div id="atomic-${i}" class="${escape(atomic.className)}" style="${escape(property + ":" + conflict)}"></div>`,
      );
    }
  }
  const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0}section{display:flex;gap:40px;margin:40px}section>div{width:100px;height:30px}${styles.join("\n")}</style>${rows.join("\n")}`;
  writeFileSync(output + ".html", html, { flag: "wx" });
  server = createServer((_q, s) => {
    s.setHeader("Content-Type", "text/html; charset=utf-8");
    s.end(html);
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  browser = await tools("@playwright/test").chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 1200, height: 900 },
  });
  page.on("pageerror", (e) => result.errors.push(String(e)));
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  for (const [i, c] of cases.entries()) {
    if (c.state) await page.locator(`#hash-${i}`).hover();
    const observation = await page.evaluate(
      ({ i, property, atomic }) => {
        const read = (kind) =>
          getComputedStyle(document.getElementById(`${kind}-${i}`))[property];
        return {
          index: i,
          reference: read("reference"),
          web: read("web"),
          hash: read("hash"),
          ...(atomic ? { atomic: read("atomic") } : {}),
        };
      },
      { i, property: c.property, atomic: c.atomic },
    );
    for (const kind of ["web", "hash", ...(c.atomic ? ["atomic"] : [])]) {
      if (observation[kind] !== observation.reference)
        result.mismatches.push(`${i}:browser-${kind}`);
    }
    result.browser.push(observation);
  }
  await page.screenshot({ path: output + ".png", fullPage: true });
  assert.deepEqual(result.errors, []);
  if (mode === "corrected") assert.deepEqual(result.mismatches, []);
  else
    assert.ok(
      result.mismatches.includes("0:webValue") &&
        result.mismatches.includes("0:browser-hash"),
    );
} catch (e) {
  result.failure = e.stack;
  process.exitCode = 1;
} finally {
  await browser?.close();
  if (server) await new Promise((done) => server.close(done));
  result.childrenClosed = true;
  writeFileSync(output, JSON.stringify(result, null, 2) + "\n", { flag: "wx" });
  console.log(
    JSON.stringify({
      mode,
      cases: result.observations.length,
      browserCases: result.browser.length,
      mismatches: result.mismatches,
      errors: result.errors,
      failure: result.failure,
      childrenClosed: result.childrenClosed,
    }),
  );
}
