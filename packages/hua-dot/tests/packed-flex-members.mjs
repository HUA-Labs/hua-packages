// Installed public native flex members, with browser CSS as a data/layout reference.
// The RN scalar projection below follows RN's documented contract; it is NOT RN rendering.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile, writeFile, mkdir, realpath } from "node:fs/promises";
import { resolve, join, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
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
  { name: "auto-token", token: "flex-auto", width: 300 },
  { name: "initial-token", token: "flex-initial", width: 180 },
  { name: "one-token", token: "flex-1", width: 300 },
  { name: "none-token", token: "flex-none", width: 180 },
  { name: "explicit-members", style: { flex: "2 0 40px" }, width: 60 },
  { name: "rem-basis", style: { flex: "1 2 2rem" }, width: 60 },
  { name: "percent-basis", style: { flex: "0 1 25%" }, width: 300 },
  {
    name: "preceding-basis",
    style: { flexBasis: "40px", flex: "none" },
    width: 300,
  },
  {
    name: "following-basis",
    style: { flex: "1 1 auto", flexBasis: "40px" },
    width: 300,
  },
];
let server, browser;
try {
  const modules = {};
  for (const name of ["@hua-labs/dot", "@hua-labs/dot/native"]) {
    const file = await realpath(require.resolve(name));
    assert.ok(file.startsWith((await realpath(consumer)) + sep));
    result.entries[name] = { path: file, sha256: sha(await readFile(file)) };
    modules[name] = await import(pathToFileURL(file));
  }
  const root = modules["@hua-labs/dot"],
    native = modules["@hua-labs/dot/native"];
  root.createDotConfig({ remBase: 20 });
  native.createDotConfig({ remBase: 20 });
  const html =
    '<!doctype html><meta charset="utf-8"><style>html{font-size:20px}body{font:14px sans-serif}section{margin:12px}h2{font-size:14px}.row{display:flex}.item{min-width:0;height:30px;background:#acf;outline:1px solid #345}</style><main></main>';
  await writeFile(join(output, "page.html"), html);
  server = createServer((_req, res) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(html);
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  browser = await require("playwright").chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 640, height: 1000 },
  });
  page.on("pageerror", (e) => result.errors.push(String(e)));
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  result.browser = browser.version();
  for (const c of cases) {
    const web = c.token ? root.dot(c.token) : c.style;
    const actual = c.token
      ? native.dot(c.token)
      : root.adaptNative(web, { remBase: 20 });
    if (c.token)
      check(
        c.name + ":root-native",
        root.dot(c.token, { target: "native" }),
        actual,
      );
    // A number in RN's flex shorthand has a different meaning from web CSS flex.
    // Expand only that documented shorthand for the comparison, then apply longhands.
    const projected = {};
    if (typeof actual.flex === "number") {
      Object.assign(
        projected,
        actual.flex > 0
          ? { flexGrow: actual.flex, flexShrink: 1, flexBasis: 0 }
          : {
              flexGrow: 0,
              flexShrink: actual.flex < 0 ? 1 : 0,
              flexBasis: "auto",
            },
      );
    }
    for (const [key, value] of Object.entries(actual))
      if (key !== "flex") projected[key] = value;
    const observation = await page.evaluate(
      ({ c, web, projected }) => {
        const section = document.createElement("section");
        const title = document.createElement("h2");
        title.textContent = c.name;
        section.append(title);
        function row(style) {
          const row = document.createElement("div");
          row.className = "row";
          row.style.width = c.width + "px";
          const items = [80, 160].map((width) => {
            const item = document.createElement("div");
            item.className = "item";
            item.textContent = String(width);
            item.style.width = width + "px";
            for (const [key, value] of Object.entries(style))
              item.style[key] =
                typeof value === "number" && key === "flexBasis"
                  ? value + "px"
                  : String(value);
            row.append(item);
            return item;
          });
          section.append(row);
          return () =>
            items.map((item) => {
              const s = getComputedStyle(item);
              return {
                grow: s.flexGrow,
                shrink: s.flexShrink,
                basis: s.flexBasis,
                width: item.getBoundingClientRect().width,
              };
            });
        }
        const readWeb = row(web),
          readProjected = row(projected);
        document.querySelector("main").append(section);
        return { web: readWeb(), projected: readProjected() };
      },
      { c, web, projected },
    );
    check(
      c.name + ":members-and-layout",
      observation.projected,
      observation.web,
    );
    result.observations.push({ name: c.name, web, actual, ...observation });
  }
  const map = native.dotMap("flex-auto hover:flex-initial");
  check("state-base", map.base, native.dot("flex-auto"));
  check("state-hover", map.hover, native.dot("flex-initial"));
  const conditional = spawnSync(
    process.execPath,
    [
      "--conditions=react-native",
      "--input-type=module",
      "-e",
      "import {dot} from '@hua-labs/dot'; console.log(JSON.stringify(dot('flex-auto')));",
    ],
    { cwd: consumer, encoding: "utf8" },
  );
  assert.equal(conditional.status, 0, conditional.stderr);
  check(
    "conditional-export",
    JSON.parse(conditional.stdout),
    native.dot("flex-auto"),
  );
  result.state = map;
  result.conditional = JSON.parse(conditional.stdout);
  await page.screenshot({ path: join(output, "final.png"), fullPage: true });
  assert.deepEqual(result.errors, []);
  if (mode === "corrected") assert.deepEqual(result.mismatches, []);
  else assert.ok(result.mismatches.length > 0);
} catch (error) {
  result.failure = String(error.stack ?? error);
  process.exitCode = 1;
} finally {
  await browser?.close();
  if (server) await new Promise((done) => server.close(done));
  result.childrenClosed = true;
  await writeFile(
    join(output, "result.json"),
    JSON.stringify(result, null, 2) + "\n",
    { flag: "wx" },
  );
  console.log(
    JSON.stringify({
      observations: result.observations.length,
      mismatches: result.mismatches.length,
      errors: result.errors,
      failure: result.failure,
    }),
  );
}
