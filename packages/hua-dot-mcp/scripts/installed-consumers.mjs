import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  readdirSync,
  copyFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(scriptDir, "../../..");
const pnpmCli = join(join(repoRoot, "node_modules", "pnpm"), "bin/pnpm.cjs");
const evidenceRoot = process.env.HUA_MCP_EVIDENCE_DIR || tmpdir();
mkdirSync(evidenceRoot, { recursive: true });
const fixture = mkdtempSync(join(evidenceRoot, "hua-mcp-consumer-"));
const packs = join(fixture, "tarballs");
mkdirSync(packs);
const consumer = join(fixture, "consumer");
mkdirSync(consumer);
const commands = [];
function run(args, cwd = repoRoot) {
  const started = new Date().toISOString();
  try {
    const output = execFileSync(process.execPath, [pnpmCli, ...args], {
      cwd,
      encoding: "utf8",
      timeout: 300000,
      env: { ...process.env, npm_config_loglevel: "info" },
      stdio: ["ignore", "pipe", "pipe"],
    });
    commands.push({
      executable: process.execPath,
      args: [pnpmCli, ...args],
      cwd,
      started,
      status: 0,
      output,
    });
    return output;
  } catch (error) {
    commands.push({
      executable: process.execPath,
      args: [pnpmCli, ...args],
      cwd,
      started,
      status: error.status,
      stdout: String(error.stdout),
      stderr: String(error.stderr),
    });
    throw error;
  } finally {
    writeFileSync(
      join(fixture, "commands.json"),
      JSON.stringify(commands, null, 2),
    );
  }
}
const packageDirs = [
  "hua-dot",
  "hua-dot-aot",
  "hua-dot-mcp",
  "hua-i18n-core",
  "hua-i18n-formatters",
  "hua-i18n-loaders",
  "eslint-plugin-i18n",
  "hua-i18n-mcp",
  "hua-motion-core",
  "hua-motion-mcp",
  "hua-ui",
  "hua-ui-mcp",
];
const dependencies = {
  "@modelcontextprotocol/sdk": "1.30.0",
  react: "19.2.4",
  "react-dom": "19.2.4",
  typescript: "5.9.3",
  "@types/react": "19.2.14",
  "@types/node": "26.1.0",
};
const overrides = {
  "@modelcontextprotocol/sdk": "1.30.0",
  zod: "4.4.3",
  eslint: "10.0.3",
};
const inventory = [];
for (const directory of packageDirs) {
  const packageRoot = join(repoRoot, "packages", directory);
  const manifest = JSON.parse(
    readFileSync(join(packageRoot, "package.json"), "utf8"),
  );
  const before = new Set(readdirSync(packs));
  run(["--dir", packageRoot, "pack", "--pack-destination", packs]);
  const added = readdirSync(packs).filter((name) => !before.has(name));
  assert.equal(added.length, 1);
  const tarball = join(packs, added[0]);
  dependencies[manifest.name] = `file:${tarball.replaceAll("\\", "/")}`;
  overrides[manifest.name] = dependencies[manifest.name];
  const listing = execFileSync("tar", ["-tzf", tarball], { encoding: "utf8" });
  const packedManifest = JSON.parse(
    execFileSync("tar", ["-xOf", tarball, "package/package.json"], {
      encoding: "utf8",
    }),
  );
  assert.equal(JSON.stringify(packedManifest).includes("workspace:"), false);
  if (!directory.endsWith("-mcp"))
    assert.equal(
      Object.keys(packedManifest.dependencies ?? {}).some(
        (name) =>
          name.includes("modelcontextprotocol") || name.endsWith("-mcp"),
      ),
      false,
    );
  if (directory.endsWith("-mcp")) {
    assert.ok(listing.includes("package/dist/index.js"));
    const cli = execFileSync(
      "tar",
      ["-xOf", tarball, "package/dist/index.js"],
      { encoding: "utf8" },
    );
    assert.doesNotMatch(
      cli,
      /(?:from|import)\s*["'][^"']*(?:scripts\/lib|src\/)/u,
    );
  }
  inventory.push({
    name: manifest.name,
    version: manifest.version,
    path: tarball,
    sha256: createHash("sha256").update(readFileSync(tarball)).digest("hex"),
    files: listing.trim().split(/\r?\n/u),
    manifest: packedManifest,
  });
}
writeFileSync(
  join(fixture, "pack-inventory.json"),
  JSON.stringify(inventory, null, 2),
);
writeFileSync(
  join(consumer, "package.json"),
  JSON.stringify(
    {
      name: "hua-mcp-clean-consumer",
      private: true,
      type: "module",
      dependencies,
      pnpm: { overrides },
    },
    null,
    2,
  ),
);
const store = process.env.HUA_MCP_PNPM_STORE;
run(
  [
    "install",
    "--ignore-scripts",
    "--offline=false",
    ...(store ? ["--store-dir", store] : []),
  ],
  consumer,
);
writeFileSync(
  join(fixture, "dependency-graph.json"),
  run(["list", "--depth", "4", "--json"], consumer),
);
const authoritySource = readFileSync(
  join(repoRoot, "packages/hua-ui-mcp/src/generated/ui-authority.generated.ts"),
  "utf8",
);
const authority = JSON.parse(
  authoritySource.match(/const authority = (.+) as const;/u)[1],
);
const seal = readFileSync(
  join(consumer, "node_modules/@hua-labs/ui-mcp/dist/installed-authority.json"),
);
writeFileSync(
  join(consumer, "probe-config.json"),
  JSON.stringify({
    uiVersion: authority.sourcePackage.version,
    catalogDigest: authority.catalogDigest,
    designAuthorityDigest: authority.designAuthorityDigest,
    uiSealDigest: createHash("sha256").update(seal).digest("hex"),
  }),
);
copyFileSync(
  join(scriptDir, "stdio-probe.mjs"),
  join(consumer, "stdio-probe.mjs"),
);
const output = execFileSync(
  process.execPath,
  [join(consumer, "stdio-probe.mjs")],
  { cwd: consumer, encoding: "utf8", timeout: 120000 },
);
writeFileSync(join(fixture, "stdio-results.json"), output);
// The supplied-source lint boundary must hold in the actual installed CLI too.
const lintProbe = join(consumer, "lint-boundary-probe.mjs");
copyFileSync(
  join(repoRoot, "packages/hua-i18n-mcp/scripts/lint-boundary-probe.mjs"),
  lintProbe,
);
const lintArgs = [
  lintProbe,
  join(consumer, "node_modules/@hua-labs/i18n-mcp/dist/index.js"),
  join(fixture, "lint-boundary"),
];
const lintStarted = new Date().toISOString();
const lintOutput = execFileSync(process.execPath, lintArgs, {
  cwd: consumer,
  encoding: "utf8",
  timeout: 120000,
});
commands.push({
  executable: process.execPath,
  args: lintArgs,
  cwd: consumer,
  started: lintStarted,
  status: 0,
  output: lintOutput,
});
writeFileSync(
  join(fixture, "commands.json"),
  JSON.stringify(commands, null, 2),
);
writeFileSync(join(fixture, "lint-boundary-results.json"), lintOutput);

writeFileSync(
  join(consumer, "consumer-types.ts"),
  `import { dotCSS } from '@hua-labs/dot/class';
import { transformSource } from '@hua-labs/dot-aot';
import { ssrTranslate } from '@hua-labs/i18n-core/server';
import { formatDateLocalized } from '@hua-labs/i18n-formatters/date';
import { withDefaultTranslations } from '@hua-labs/i18n-loaders';
import { createSequenceTimeline, applyEasing } from '@hua-labs/motion-core';
const css: string = dotCSS('p-4').css;
const code: string | undefined = transformSource('dot(x)')?.code;
const text: string = ssrTranslate({ translations: {}, key: 'x' });
const date: string = formatDateLocalized(new Date(0), 'en', {timeZone:'UTC'});
const loader = withDefaultTranslations(async () => ({}), {});
const steps = createSequenceTimeline(['a']);
const eased: number = applyEasing(0.5, 'easeIn');
void [css, code, text, date, loader, steps, eased];
`,
);
for (const [module, moduleResolution] of [
  ["NodeNext", "NodeNext"],
  ["ESNext", "Bundler"],
]) {
  writeFileSync(
    join(consumer, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        module,
        moduleResolution,
        target: "ES2022",
        strict: true,
        skipLibCheck: true,
        noEmit: true,
      },
      files: ["consumer-types.ts"],
    }),
  );
  run(["exec", "tsc", "--noEmit"], consumer);
}
writeFileSync(
  join(fixture, "result.json"),
  JSON.stringify(
    {
      status: "passed",
      fixture,
      consumer,
      node: process.version,
      sourceBase: execFileSync("git", ["rev-parse", "HEAD"], {
        cwd: repoRoot,
        encoding: "utf8",
      }).trim(),
      warning:
        "Local built tarballs only; dirty source revision captured separately. No published or device proof.",
    },
    null,
    2,
  ),
);
console.log(JSON.stringify({ status: "passed", fixture, consumer }));
