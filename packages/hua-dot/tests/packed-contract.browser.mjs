// Independent packed public-entry consumer. No monorepo source aliases.
// node tests/packed-contract.browser.mjs <tgz> <theme.css> <playwright/index.mjs> <evidence-dir> [baseline]
import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  realpathSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { createRequire } from "node:module";

const [tarballArg, themeArg, playwrightArg, outputArg, mode] =
  process.argv.slice(2);
assert(tarballArg && themeArg && playwrightArg && outputArg);
const [tarball, theme, output] = [tarballArg, themeArg, outputArg].map((p) =>
  resolve(p),
);
const { chromium } = await import(pathToFileURL(resolve(playwrightArg)).href);
const root = realpathSync(mkdtempSync(join(tmpdir(), "dot-packed-consumer-")));
mkdirSync(output, { recursive: true });
writeFileSync(
  join(root, "package.json"),
  JSON.stringify({ private: true, type: "module" }),
);
const install = execFileSync(
  "npm",
  [
    "install",
    "--offline",
    "--ignore-scripts",
    "--no-audit",
    "--no-fund",
    tarball,
  ],
  { cwd: root, encoding: "utf8" },
);
writeFileSync(join(output, "install.log"), install);
const entry = execFileSync(
  process.execPath,
  [
    "--input-type=module",
    "-e",
    'console.log(import.meta.resolve("@hua-labs/dot"))',
  ],
  { cwd: root, encoding: "utf8" },
).trim();
assert(entry.startsWith(pathToFileURL(root).href));
const dist = join(root, "node_modules/@hua-labs/dot/dist");
const themeBytes = readFileSync(theme);
// recommended-theme is a Tailwind input, not raw browser CSS. Use its actual
// installed processor, with scanning disabled and the consumed semantic token named.
const require = createRequire(import.meta.url);
const tailwindPath = require.resolve("@tailwindcss/postcss");
const toolRequire = createRequire(tailwindPath);
const postcss = toolRequire("postcss");
const tailwind = toolRequire("@tailwindcss/postcss");
const tailwindCss = toolRequire.resolve("tailwindcss/index.css");
const compiledTheme = await postcss([tailwind({ base: root })]).process(
  `@import "${tailwindCss}" source(none);\n@import "${theme}";\n@source inline("border-input");`,
  { from: join(root, "consumer-theme.css") },
);
writeFileSync(join(output, "compiled-theme.css"), compiledTheme.css);
const app = `import {dot,dotMap} from '/dist/index.mjs';
window.outputs={};
window.render=(dark)=>{
 document.documentElement.className=dark?'dark':'';
 document.body.replaceChildren();
 const add=(id,tokens,options={},override={})=>{
  const el=document.createElement('button'); el.id=id;el.textContent=id;
  const style=dot(tokens,options);window.outputs[id]=style;
  Object.assign(el.style,{display:'block',margin:'8px',color:'rgb(1, 2, 3)'},style,override);
  document.body.append(el);return el;
 };
 add('semantic','border border-solid border-input');
 add('ambiguous','border border-solid border-[var(--color-input)]');
 add('length','border-solid border-[var(--stroke-size)] border-input');
 add('explicit','border-solid border-width-[var(--stroke-size)] border-color-[var(--stroke-tone)]');
 add('override','border border-solid border-input',{}, {borderColor:'rgb(11, 22, 33)',borderWidth:'7px'});
 const precedence=dotMap('border border-solid border-input focus:border-red-500');
 const layered=add('layered','border border-solid border-input');
 layered.onfocus=()=>Object.assign(layered.style,precedence.base,precedence.focus,
  dot('border-color-[var(--stroke-tone)]'),{borderWidth:'7px'});
 const inputs=[
  'md:hover:p-8 hover:p-4', 'hover:p-4 md:hover:p-8',
  'dark:hover:p-10 hover:p-4','hover:p-4 dark:hover:p-10',
  'dark:md:focus:border-red-500 focus:border-blue-500 md:focus:border-green-500 dark:focus:border-yellow-500',
  'focus:border-blue-500 md:focus:border-green-500 dark:focus:border-yellow-500 dark:md:focus:border-red-500'
 ];
 inputs.forEach((input,i)=>{
  const map=dotMap('border border-solid border-input '+input,{breakpoint:'md',dark});
  const el=add('state'+i,'border border-solid border-input');window.outputs['state'+i]=map;
  const apply=(state)=>{el.style.cssText='display:block;margin:8px';Object.assign(el.style,map.base,state||{});};
  el.onmouseenter=()=>apply(map.hover);el.onmouseleave=()=>apply();
  el.onfocus=()=>apply(map.focus);el.onblur=()=>apply();
 });
};
window.render(false);window.ready=true;`;
const server = createServer((req, res) => {
  if (req.url === "/") {
    res.setHeader("Content-Type", "text/html");
    res.end(
      '<!doctype html><link rel="stylesheet" href="/theme.css"><style>:root{--stroke-size:5px;--stroke-tone:rgb(21,42,63)}</style><script type="module" src="/app.mjs"></script>',
    );
  } else if (req.url === "/app.mjs") {
    res.setHeader("Content-Type", "text/javascript");
    res.end(app);
  } else if (req.url === "/theme.css") {
    res.setHeader("Content-Type", "text/css");
    res.end(compiledTheme.css);
  } else if (req.url?.startsWith("/dist/")) {
    const file = resolve(dist, req.url.slice(6));
    if (!file.startsWith(dist + sep)) {
      res.writeHead(403).end();
      return;
    }
    try {
      res.setHeader("Content-Type", "text/javascript");
      res.end(readFileSync(file));
    } catch {
      res.writeHead(404).end();
    }
  } else res.writeHead(404).end();
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
let browser;
const errors = [],
  samples = [],
  failures = [];
const check = (name, actual, expected) => {
  if (JSON.stringify(actual) !== JSON.stringify(expected))
    failures.push({ name, actual, expected });
};
try {
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width: 900, height: 1000 },
    colorScheme: "light",
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:" + server.address().port);
  await page.waitForFunction(() => window.ready);
  const measure = (id) =>
    page.locator("#" + id).evaluate((el) => {
      const s = getComputedStyle(el);
      return {
        color: s.borderTopColor,
        width: s.borderTopWidth,
        padding: s.paddingTop,
        inline: el.getAttribute("style"),
      };
    });
  for (const dark of [false, true]) {
    await page.evaluate((d) => window.render(d), dark);
    const sample = {
      dark,
      values: {},
      outputs: await page.evaluate(() => window.outputs),
    };
    for (const id of [
      "semantic",
      "ambiguous",
      "length",
      "explicit",
      "override",
    ])
      sample.values[id] = await measure(id);
    await page.locator("#layered").focus();
    sample.values.layered = await measure("layered");
    for (let i = 0; i < 6; i++) {
      if (i < 4) await page.locator("#state" + i).hover();
      else await page.locator("#state" + i).focus();
      sample.values["state" + i] = await measure("state" + i);
      await page.mouse.move(880, 990);
    }
    samples.push(sample);
    check("semantic-width-" + dark, sample.values.semantic.width, "1px");
    check("length-var-" + dark, sample.values.length.width, "5px");
    check(
      "explicit-color-" + dark,
      sample.values.explicit.color,
      "rgb(21, 42, 63)",
    );
    check("explicit-width-" + dark, sample.values.explicit.width, "5px");
    check(
      "style-override-" + dark,
      [sample.values.override.color, sample.values.override.width],
      ["rgb(11, 22, 33)", "7px"],
    );
    check(
      "state-dot-style-override-" + dark,
      [sample.values.layered.color, sample.values.layered.width],
      ["rgb(21, 42, 63)", "7px"],
    );
    check(
      "responsive-hover-forward-" + dark,
      sample.values.state0.padding,
      "32px",
    );
    check(
      "responsive-hover-reverse-" + dark,
      sample.values.state1.padding,
      "32px",
    );
    check(
      "dark-hover-forward-" + dark,
      sample.values.state2.padding,
      dark ? "40px" : "16px",
    );
    check(
      "dark-hover-reverse-" + dark,
      sample.values.state3.padding,
      dark ? "40px" : "16px",
    );
    check(
      "focus-order-" + dark,
      sample.values.state4.color,
      sample.values.state5.color,
    );
  }
  check(
    "semantic-light",
    samples[0].values.semantic.color,
    "rgb(186, 198, 202)",
  );
  if (samples[0].values.semantic.color === samples[1].values.semantic.color)
    failures.push({
      name: "semantic-dark-differs",
      samples: samples.map((s) => s.values.semantic),
    });
  check("browser-errors", errors, []);
  await page.screenshot({ path: join(output, "dark.png"), fullPage: true });
  const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
  const result = {
    outcome: failures.length ? "reproduced-contract-gaps" : "passed",
    mode: mode || "corrected",
    tarball,
    tarballSha256: sha(readFileSync(tarball)),
    installedEntry: entry,
    consumerRoot: root,
    node: process.version,
    themeSha256: sha(themeBytes),
    errors,
    failures,
    samples,
    limits:
      "Actual packed public DOT entry installed offline outside repo, real Chromium hover/focus/computedStyle. Theme is unchanged hua-ui recommended-theme.css; no Input/Select behavior claim, native/provider/live effects or physical-device proof.",
  };
  writeFileSync(
    join(output, "result.json"),
    JSON.stringify(result, null, 2) + "\n",
  );
  console.log(JSON.stringify({ outcome: result.outcome, failures, output }));
  if (mode !== "baseline") assert.equal(failures.length, 0);
} finally {
  await browser?.close();
  await new Promise((done) => server.close(done));
  // Retain this task-owned installed consumer and immutable evidence; no cleanup sweep.
}
