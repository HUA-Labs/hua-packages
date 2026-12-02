import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { dirname, join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const consumer = realpathSync(process.argv[2]);
const output = process.argv[3];
const html = readFileSync(process.argv[4]);
const mode = process.argv[5] ?? "corrected";
const require = createRequire(join(consumer, "package.json"));
const entries = {};
const modules = [];
for (const name of [
  "@hua-labs/dot",
  "@hua-labs/dot/native",
  "@hua-labs/dot/flutter",
  "@hua-labs/dot/codegen",
]) {
  const path = realpathSync(require.resolve(name));
  assert.ok(path.startsWith(consumer + sep));
  entries[name] = {
    path,
    sha256: createHash("sha256").update(readFileSync(path)).digest("hex"),
  };
  modules.push(await import(pathToFileURL(path)));
}
const [root, native, flutter, codegen] = modules;
const cases = [
  {
    name: "roundoff shorthand",
    input: "rounded-policy",
    value: "0.28rem / 5.6px",
    css: ["5.6px", "5.6px", "5.6px", "5.6px"],
    radius: 5.6,
    present: true,
    uniform: true,
  },
  {
    name: "roundoff longhand",
    input: "rounded-tl-policy",
    value: "0.28rem 5.6px",
    css: ["5.6px", "0px", "0px", "0px"],
    radius: 5.6,
    present: true,
    uniform: false,
  },
  {
    name: "unequal ellipse control",
    input: "rounded-policy",
    value: "5.6px / 5.7px",
    css: Array(4).fill("5.6px 5.7px"),
    present: false,
    uniform: false,
  },
  {
    name: "equivalent uniform corners",
    input: "rounded-policy",
    value: "0.28rem 5.6px",
    css: Array(4).fill("5.6px"),
    radius: 5.6,
    present: true,
    uniform: true,
  },
  {
    name: "exact conversion control",
    input: "rounded-policy",
    value: "1rem / 20px",
    css: Array(4).fill("20px"),
    radius: 20,
    present: true,
    uniform: true,
  },
];
const result = {
  mode,
  consumer,
  node: process.version,
  entries,
  servedHTMLSha256: createHash("sha256").update(html).digest("hex"),
  observations: [],
  errors: [],
  failure: null,
  baselineBrowserReused: mode === "baseline",
  sourceAlias: false,
};
let browser, server;
try {
  let page;
  if (mode !== "baseline") {
    const dist = dirname(entries["@hua-labs/dot"].path);
    server = createServer((request, response) => {
      try {
        const url = new URL(request.url, "http://127.0.0.1");
        if (url.pathname.startsWith("/dot/")) {
          const path = resolve(dist, url.pathname.slice(5));
          assert.ok(path.startsWith(dist + sep));
          response.setHeader("Content-Type", "text/javascript; charset=utf-8");
          response.end(readFileSync(path));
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
    result.browser = browser.version();
    page = await browser.newPage();
    page.on("pageerror", (error) => result.errors.push(String(error)));
    await page.goto("http://127.0.0.1:" + server.address().port);
    await page.waitForFunction(() => window.ready);
  }
  for (const item of cases) {
    root.createDotConfig({
      remBase: 20,
      theme: { borderRadius: { policy: item.value } },
    });
    const web = root.dot(item.input);
    const n = native.dot(item.input);
    const f = flutter.dot(item.input);
    const ir = codegen.resolveToIR([{ name: "sample", input: item.input }], {
      remBase: 20,
    })[0];
    const swift = new codegen.SwiftEmitter().emit(ir);
    const actualPresent = {
      native: Object.keys(n).some((key) => key.endsWith("Radius")),
      flutter: !!f.decoration?.borderRadius,
      IR: !!ir.border?.radius,
    };
    const fields = item.input.startsWith("rounded-tl-")
      ? ["TopLeft"]
      : ["TopLeft", "TopRight", "BottomRight", "BottomLeft"];
    const dataPass =
      Object.values(actualPresent).every((value) => value === item.present) &&
      (!item.present ||
        fields.every((corner) => {
          const key = corner[0].toLowerCase() + corner.slice(1);
          return [
            n["border" + corner + "Radius"],
            f.decoration?.borderRadius?.[key],
            ir.border?.radius?.[key],
          ].every(
            (value) =>
              typeof value === "number" &&
              Math.abs(value - item.radius) < 1e-12,
          );
        }));
    const hasUniformSwiftShape = swift.includes(
      "RoundedRectangle(cornerRadius:",
    );
    const css = page
      ? await page.evaluate((item) => window.sample(item), item)
      : null;
    if (css) assert.deepEqual(css.radii, item.css);
    result.observations.push({
      ...item,
      web,
      native: n,
      flutter: f,
      ir,
      swift,
      css,
      actualPresent,
      hasUniformSwiftShape,
      pass: dataPass && hasUniformSwiftShape === item.uniform,
    });
  }
  result.mismatches = result.observations.filter((item) => !item.pass).length;
  assert.deepEqual(result.errors, []);
  if (mode === "baseline") assert.equal(result.mismatches, 3);
  else assert.equal(result.mismatches, 0);
} catch (error) {
  result.failure = error.stack;
  process.exitCode = 1;
} finally {
  root.createDotConfig();
  await browser?.close();
  if (server) await new Promise((done) => server.close(done));
  result.childrenClosed = true;
  writeFileSync(output, JSON.stringify(result, null, 2) + "\n", { flag: "wx" });
  console.log(
    JSON.stringify({
      mode,
      observations: result.observations.length,
      mismatches: result.mismatches,
      failure: result.failure,
    }),
  );
}
