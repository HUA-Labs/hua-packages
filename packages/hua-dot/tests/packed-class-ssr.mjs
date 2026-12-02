// Run with an independent installed package root and an evidence output path.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { writeFile } from "node:fs/promises";
import { createServer } from "node:http";

const [root, output] = process.argv.slice(2);
if (!root || !output)
  throw new Error("usage: packed-class-ssr.mjs <consumer-root> <result.json>");
const require = createRequire(resolve(root, "package.json"));
const entry = require.resolve("@hua-labs/dot/class");
const c = await import(pathToFileURL(entry).href);
const { chromium } = require("playwright");
c.dotReset();
const first = await c.dotRunInScopeAsync(async () =>
  c.dotClass("p-4", { naming: "atomic" }),
);
const second = await c.dotRunInScopeAsync(async () =>
  c.dotClass("p-4 m-2", { naming: "atomic" }),
);
const cached = await c.dotRunInScopeAsync(async () =>
  c.dotClass("p-4", { naming: "atomic" }),
);
const concurrent = await Promise.all([
  c.dotRunInScopeAsync(async () => {
    await Promise.resolve();
    return c.dotClass("p-6 m-1", { naming: "atomic" });
  }),
  c.dotRunInScopeAsync(async () => {
    await Promise.resolve();
    return c.dotClass("p-6 m-3", { naming: "atomic" });
  }),
]);
const globalLeak = c.dotFlush();
const documents = [first, second, cached, ...concurrent];
const server = createServer((req, res) => {
  const doc = documents[Number(req.url.slice(1))] ?? first;
  res.setHeader("Content-Type", "text/html");
  res.end(
    `<!doctype html><style>${doc.css}</style><div id="sample" class="${doc.result}">SSR output</div>`,
  );
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
let browser;
const errors = [];
const measured = [];
try {
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  for (let i = 0; i < documents.length; i++) {
    await page.goto(`http://127.0.0.1:${server.address().port}/${i}`);
    measured.push(
      await page.locator("#sample").evaluate((element) => {
        const style = getComputedStyle(element);
        return { padding: style.paddingTop, margin: style.marginTop };
      }),
    );
  }
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
}
const expected = [
  { padding: "16px", margin: "0px" },
  { padding: "16px", margin: "8px" },
  { padding: "16px", margin: "0px" },
  { padding: "24px", margin: "4px" },
  { padding: "24px", margin: "12px" },
];
const result = {
  entry,
  documents,
  measured,
  expected,
  globalLeak,
  errors,
  ownedChildrenClosed: true,
  passed:
    JSON.stringify(measured) === JSON.stringify(expected) &&
    globalLeak === "" &&
    errors.length === 0,
};
await writeFile(output, JSON.stringify(result, null, 2) + "\n", { flag: "wx" });
console.log(JSON.stringify({ passed: result.passed, measured, errors }));
if (!result.passed) process.exitCode = 1;
