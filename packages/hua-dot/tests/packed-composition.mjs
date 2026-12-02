// Independent tarball consumer -> real HTTP document -> Chromium computed CSS.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { writeFile } from "node:fs/promises";
import { createServer } from "node:http";
const [root, output] = process.argv.slice(2);
const require = createRequire(resolve(root, "package.json"));
const entry = require.resolve("@hua-labs/dot/class");
const c = await import(pathToFileURL(entry));
const d = await import(pathToFileURL(require.resolve("@hua-labs/dot")));
const n = await import(pathToFileURL(require.resolve("@hua-labs/dot/native")));
const { chromium } = require("playwright");
const cases = {
  forward: "ring-2 ring-blue-500",
  reverse: "ring-blue-500 ring-2",
  shadow: "ring-2 ring-blue-500 shadow-sm",
  none: "ring-2 ring-blue-500 shadow-none",
  gradient: "bg-gradient-to-r from-red-500 to-blue-500",
  reverseGradient: "to-blue-500 from-red-500 bg-gradient-to-r",
  via: "bg-gradient-to-r from-red-500 via-white via-25% to-blue-500",
  grid: "grid space-y-4",
  row: "flex-row space-y-4",
  flex: "flex space-y-4",
  implicitGrid: "grid-cols-2 space-y-4",
  loneSpace: "space-y-4",
  parent:
    "ring-8 ring-red-500 shadow-lg bg-gradient-to-r from-red-500 via-white to-blue-500",
  child: "ring-blue-500 bg-gradient-to-b from-blue-500 to-white",
  state: "ring-2 ring-blue-500 shadow-sm hover:ring-red-500 focus:ring-4",
  dark: "ring-2 ring-blue-500 dark:ring-4",
  media: "ring-2 ring-blue-500 md:ring-8",
  important: "!ring-4 ring-blue-500",
  override: "ring-2 ring-blue-500",
  stateSpace: "grid hover:space-y-4",
};
d.createDotConfig();
c.syncClassConfig();
c.dotReset();
async function document(naming, round) {
  return c.dotRunInScopeAsync(async () => {
    await Promise.resolve();
    const names = Object.fromEntries(
      Object.entries(cases).map(([id, text]) => [
        id,
        c.dotClass(text, { naming }),
      ]),
    );
    const boxes = Object.keys(cases)
      .filter((id) => id !== "child")
      .map(
        (id) =>
          `<div tabindex="0" id="${id}" class="${names[id]}" ${id === "override" ? 'style="box-shadow: 1px 2px 3px rgb(1, 2, 3); display:block"' : ""}>${id}${id === "parent" ? `<div id="child" class="${names.child}">child</div>` : ""}</div>`,
      )
      .join("");
    return { names, html: `<main>${boxes}</main>`, naming, round };
  });
}
const docs = [
  await document("atomic", 0),
  await document("atomic", 1),
  ...(await Promise.all([document("atomic", 2), document("hash", 3)])),
];
const globalLeak = c.dotFlush();
const server = createServer((req, res) => {
  const doc = docs[Number(req.url.slice(1))] ?? docs[0];
  res.setHeader("Content-Type", "text/html");
  res.end(
    `<!doctype html><style>:root{--color-ring:#123456}main>div{margin:12px;padding:4px;min-height:20px}${doc.css}</style>${doc.result.html}`,
  );
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const observations = [];
const failures = [];
const errors = [];
let browser;
function check(condition, label) {
  if (!condition) failures.push(label);
}
try {
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width: 600, height: 1200 },
  });
  page.on("pageerror", (e) => errors.push(e.message));
  for (let i = 0; i < docs.length; i++) {
    await page.setViewportSize({ width: 600, height: 1200 });
    await page.goto(`http://127.0.0.1:${server.address().port}/${i}`);
    const read = (id) =>
      page.locator(`#${id}`).evaluate((el) => {
        const s = getComputedStyle(el);
        return {
          shadow: s.boxShadow,
          image: s.backgroundImage,
          display: s.display,
          direction: s.flexDirection,
          gap: s.rowGap,
        };
      });
    const measured = {};
    for (const id of Object.keys(cases)) measured[id] = await read(id);
    for (const id of ["forward", "reverse", "none"])
      check(
        measured[id].shadow.includes("rgb(0, 121, 177) 0px 0px 0px 2px"),
        `${i}/${id}`,
      );
    check(
      measured.shadow.shadow.includes("2px") &&
        measured.shadow.shadow.includes("0.05"),
      `${i}/shadow-layer`,
    );
    for (const id of ["gradient", "reverseGradient"])
      check(
        measured[id].image.includes("to right") &&
          measured[id].image.includes("rgb(202, 44, 34)") &&
          measured[id].image.includes("rgb(0, 121, 177)"),
        `${i}/${id}`,
      );
    check(measured.via.image.includes("rgb(255, 255, 255) 25%"), `${i}/via`);
    check(
      measured.grid.display === "grid" && measured.grid.gap === "16px",
      `${i}/grid`,
    );
    check(measured.implicitGrid.display === "grid", `${i}/implicitGrid`);
    check(
      measured.row.direction === "row" && measured.row.display === "flex",
      `${i}/row`,
    );
    check(measured.flex.direction === "row", `${i}/explicitFlex`);
    check(measured.loneSpace.direction === "column", `${i}/spaceDefault`);
    check(
      measured.child.shadow.includes("rgb(0, 121, 177) 0px 0px 0px 3px") &&
        !measured.child.shadow.includes("0.1"),
      `${i}/child-ring-isolation`,
    );
    check(
      !measured.child.image.includes("202, 44, 34") &&
        !measured.child.image.includes("25%") &&
        !measured.child.image.includes("to right"),
      `${i}/child-gradient-isolation`,
    );
    check(
      measured.override.shadow === "rgb(1, 2, 3) 1px 2px 3px 0px",
      `${i}/inlineOverride`,
    );
    check(measured.important.shadow.includes("4px"), `${i}/important`);
    await page.locator("#state").hover();
    const hover = await read("state");
    check(
      hover.shadow.includes("rgb(202, 44, 34) 0px 0px 0px 2px") &&
        hover.shadow.includes("0.05"),
      `${i}/hover-ring-shadow`,
    );
    await page.locator("#state").focus();
    const focus = await read("state");
    check(focus.shadow.includes("4px"), `${i}/focusWidth`);
    await page.locator("#stateSpace").hover();
    const stateSpace = await read("stateSpace");
    check(
      stateSpace.display === "grid" && stateSpace.gap === "16px",
      `${i}/stateSpace`,
    );
    await page.evaluate(() => document.documentElement.classList.add("dark"));
    const dark = await read("dark");
    check(
      dark.shadow.includes("4px") && dark.shadow.includes("rgb(0, 121, 177)"),
      `${i}/dark`,
    );
    await page.setViewportSize({ width: 900, height: 1200 });
    const media = await read("media");
    check(media.shadow.includes("8px"), `${i}/responsive`);
    observations.push({
      naming: docs[i].result.naming,
      round: i,
      measured,
      hover,
      focus,
      stateSpace,
      dark,
      media,
    });
  }
} finally {
  await browser?.close();
  await new Promise((r) => server.close(r));
}
const rootResults = [
  d.dot(cases.forward),
  d.dot(cases.reverse),
  d.dotMap("ring-2 shadow-sm focus:ring-blue-500"),
  n.dot(cases.shadow),
];
check(
  !JSON.stringify(rootResults).includes("--dot-c-") &&
    !JSON.stringify(rootResults).includes("__dot_"),
  "ordinary-public-values",
);
check(globalLeak === "", "no-SSR-global-leak");
check(errors.length === 0, "browser-errors");
const result = {
  entry,
  sourceRoot: root,
  observations,
  rootResults,
  globalLeak,
  failures,
  errors,
  passed: failures.length === 0,
  ownedChildrenClosed: true,
  limits:
    "Actual installed tarball/Node async SSR/HTTP/Chromium. Not native device, other browsers, production or registry publish. Class property strings intentionally change; token names unchanged.",
};
await writeFile(output, JSON.stringify(result, null, 2) + "\n", { flag: "wx" });
console.log(JSON.stringify({ passed: result.passed, failures, errors }));
if (!result.passed) process.exitCode = 1;
