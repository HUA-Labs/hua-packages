import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { parse } from "yaml";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test, { after } from "node:test";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const TSX = join(REPO_ROOT, "node_modules", ".bin", "tsx");
const TEMP_ROOTS = new Set();

after(() => {
  for (const root of TEMP_ROOTS) rmSync(root, { recursive: true, force: true });
});

function makeRoot() {
  const root = mkdtempSync(join(tmpdir(), "hua-public-doc-writer-"));
  TEMP_ROOTS.add(root);
  mkdirSync(join(root, "scripts", "templates"), { recursive: true });
  mkdirSync(join(root, "packages"), { recursive: true });
  mkdirSync(join(root, "ai-docs"), { recursive: true });
  copyFileSync(
    join(REPO_ROOT, "scripts", "generate-docs.ts"),
    join(root, "scripts", "generate-docs.ts"),
  );
  copyFileSync(
    join(REPO_ROOT, "scripts", "templates", "readme.hbs"),
    join(root, "scripts", "templates", "readme.hbs"),
  );
  copyFileSync(
    join(REPO_ROOT, "scripts", "templates", "ai-yaml.hbs"),
    join(root, "scripts", "templates", "ai-yaml.hbs"),
  );
  const packageAx = join(REPO_ROOT, "scripts", "package-ax.mjs");
  if (existsSync(packageAx)) {
    copyFileSync(packageAx, join(root, "scripts", "package-ax.mjs"));
  }
  symlinkSync(join(REPO_ROOT, "node_modules"), join(root, "node_modules"));
  return root;
}

function writePackage(root, name, options = {}) {
  const packageDir = join(root, "packages", name);
  mkdirSync(join(packageDir, "src"), { recursive: true });
  const guide = options.guide;
  const guidePath = (guide?.path ?? "./GUIDE.md").replace(/^\.\//, "");
  const files = options.files ?? ["dist"];
  if (options.files === undefined && guide?.distribution === "packed") {
    files.unshift(guidePath);
  }
  writeFileSync(
    join(packageDir, "package.json"),
    `${JSON.stringify(
      {
        name: options.fullName ?? `@hua-labs/${name.replace(/^hua-/, "")}`,
        version: "1.2.3",
        description: `${name} package`,
        files,
        ...(options.exports === undefined ? {} : { exports: options.exports }),
        ...(options.nodeEngine === undefined
          ? {}
          : { engines: { node: options.nodeEngine } }),
      },
      null,
      2,
    )}\n`,
  );
  writeFileSync(
    join(packageDir, "src", "index.ts"),
    "export function example() { return true; }\n",
  );
  if (guide && options.writeGuide !== false) {
    const guideFile = join(packageDir, guidePath);
    mkdirSync(dirname(guideFile), { recursive: true });
    writeFileSync(guideFile, `# ${name} Guide\n`);
  }
  const guideYaml = guide
    ? `\ndetailedGuide:\n  path: ${JSON.stringify(guide.path ?? "./GUIDE.md")}\n  distribution: ${JSON.stringify(guide.distribution)}\n  description: ${JSON.stringify(guide.description ?? "Usage details")}\n${options.guideExtra ?? ""}`
    : "";
  writeFileSync(
    join(packageDir, "doc.yaml"),
    options.docContent ??
      `overview: ${JSON.stringify(`${name} overview`)}\nfeatures:\n  - ${JSON.stringify("Feature")}\nquickStart: ${JSON.stringify("example();")}\n${guideYaml}${options.docExtra ?? ""}`,
  );
  if (options.publicProfile !== undefined) {
    writeFileSync(
      join(packageDir, "public-core-profile.json"),
      `${JSON.stringify(options.publicProfile, null, 2)}\n`,
    );
  }
}

function runWriter(root, args = []) {
  return spawnSync(TSX, ["scripts/generate-docs.ts", ...args], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, NO_COLOR: "1" },
  });
}

function output(root, name) {
  return {
    readme: readFileSync(join(root, "packages", name, "README.md"), "utf8"),
    ai: readFileSync(
      join(root, "ai-docs", `${name.replace(/^hua-/, "")}.ai.yaml`),
      "utf8",
    ),
  };
}

test("rejects a non-string installation before writing or validating output", () => {
  const root = makeRoot();
  const name = "hua-install";
  writePackage(root, name);
  const first = runWriter(root);
  assert.equal(first.status, 0, first.stderr || first.stdout);
  const original = output(root, name);
  assert.match(original.readme, /pnpm add @hua-labs\/install/);

  writePackage(root, name, {
    docExtra:
      "installation:\n  command: npm install --save-exact chosen-version\n",
  });
  for (const args of [[], ["--validate"]]) {
    const result = runWriter(root, args);
    assert.equal(result.status, 1);
    assert.match(
      result.stderr + result.stdout,
      /hua-install: installation must be a string/,
    );
    assert.deepEqual(output(root, name), original);
  }
});

test("renders shipped, repository-only, and absent guide authority deterministically", () => {
  const root = makeRoot();
  writePackage(root, "hua-shipped", {
    guide: { distribution: "packed", description: "Packed details" },
  });
  writePackage(root, "hua-repository", {
    guide: { distribution: "repository", description: "Repository details" },
  });
  writePackage(root, "hua-plain");

  const first = runWriter(root);
  assert.equal(first.status, 0, first.stderr || first.stdout);
  const firstOutputs = {
    shipped: output(root, "hua-shipped"),
    repository: output(root, "hua-repository"),
    plain: output(root, "hua-plain"),
  };
  const second = runWriter(root);
  assert.equal(second.status, 0, second.stderr || second.stdout);
  assert.deepEqual(
    {
      shipped: output(root, "hua-shipped"),
      repository: output(root, "hua-repository"),
      plain: output(root, "hua-plain"),
    },
    firstOutputs,
  );

  assert.match(firstOutputs.shipped.readme, /Packed details/);
  assert.match(firstOutputs.shipped.readme, /included in the package tarball/);
  assert.match(firstOutputs.shipped.ai, /state: "shipped"/);
  assert.match(firstOutputs.repository.readme, /Repository details/);
  assert.match(
    firstOutputs.repository.readme,
    /https:\/\/github\.com\/HUA-Labs\/hua-packages\/blob\/main\/packages\/hua-repository\/GUIDE\.md/,
  );
  assert.match(
    firstOutputs.repository.readme,
    /not included in the package tarball/,
  );
  assert.match(firstOutputs.repository.ai, /state: "repository-only"/);
  assert.doesNotMatch(firstOutputs.plain.readme, /Detailed Guide/);
  assert.doesNotMatch(firstOutputs.plain.ai, /detailedGuide:/);

  const validate = runWriter(root, ["--validate"]);
  assert.equal(validate.status, 0, validate.stderr || validate.stdout);
  const templatePath = join(root, "scripts", "templates", "readme.hbs");
  const template = readFileSync(templatePath, "utf8");
  writeFileSync(templatePath, `${template}x`);
  const staleTemplate = runWriter(root, ["--validate"]);
  assert.equal(staleTemplate.status, 1);
  assert.match(staleTemplate.stdout, /README\.md/);
  writeFileSync(templatePath, template);
  writeFileSync(
    join(root, "packages", "hua-shipped", "README.md"),
    `${firstOutputs.shipped.readme}x`,
  );
  const stale = runWriter(root, ["--validate"]);
  assert.equal(stale.status, 1);
  assert.match(stale.stdout, /hua-shipped\/README\.md/);
});

test("adapts the exact platform README API projection without weakening defaults", () => {
  const root = makeRoot();
  writePackage(root, "hua-default");
  writePackage(root, "hua-omit", {
    docExtra: "\nreadmeApiProjection: omit\n",
  });

  const result = runWriter(root);
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(output(root, "hua-default").readme, /^## API$/mu);
  assert.doesNotMatch(output(root, "hua-omit").readme, /^## API$/mu);

  const invalidRoot = makeRoot();
  writePackage(invalidRoot, "hua-invalid", {
    docExtra: "\nreadmeApiProjection: hidden\n",
  });
  const invalid = runWriter(invalidRoot);
  assert.equal(invalid.status, 1);
  assert.match(
    invalid.stderr + invalid.stdout,
    /readmeApiProjection must be include or omit/u,
  );

  const contradictoryRoot = makeRoot();
  writePackage(contradictoryRoot, "hua-contradictory", {
    docExtra: "\nreadmeApiProjection: omit\nreadme:\n  hideApi: false\n",
  });
  const contradictory = runWriter(contradictoryRoot);
  assert.equal(contradictory.status, 1);
  assert.match(
    contradictory.stderr + contradictory.stdout,
    /readme API projection conflicts with readme\.hideApi/u,
  );
});

test("projects the exact package Node engine with the platform fallback", () => {
  const root = makeRoot();
  writePackage(root, "hua-node-20", { nodeEngine: ">=20.16.0" });
  writePackage(root, "hua-node-22", { nodeEngine: ">=22.0.0" });
  writePackage(root, "hua-node-fallback");

  const result = runWriter(root);
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(output(root, "hua-node-20").ai, /node: ">=20\.16\.0"/);
  assert.match(output(root, "hua-node-22").ai, /node: ">=22\.0\.0"/);
  assert.match(output(root, "hua-node-fallback").ai, /node: ">=20\.0\.0"/);
});

test("projects the exact UI public-core profile and filters deferred API authority", async (t) => {
  const sourceProfile = JSON.parse(
    readFileSync(
      join(REPO_ROOT, "packages", "hua-ui", "public-core-profile.json"),
      "utf8",
    ),
  );
  const retainedEntries = sourceProfile.entries.filter(
    (entry) => entry.disposition === "retained",
  );
  const docContent = `overview: "Profile projection"\nfeatures:\n  - "Profile-aware exports"\nquickStart: "example();"\ndetailedGuide:\n  path: "./DETAILED_GUIDE.md"\n  distribution: "packed"\n  description: "Complete usage, API, styling, accessibility, and public-surface guidance"\napiFilter: notes-only\napiNotes:\n  retainedRoot:\n    description: "Retained root API"\n    kind: "function"\n  deferredAx:\n    description: "Deferred AX API"\n    kind: "function"\n    importFrom: "@hua-labs/ui/ax"\n`;
  const exports = Object.fromEntries(
    retainedEntries.map((entry) => [entry.subpath, entry.manifestTarget]),
  );

  function writeFixture(root, profile = sourceProfile) {
    writePackage(root, "hua-profile", {
      fullName: "@hua-labs/ui",
      nodeEngine: ">=20.16.0",
      files: ["dist", "DETAILED_GUIDE.md"],
      guide: {
        path: "./DETAILED_GUIDE.md",
        distribution: "packed",
        description:
          "Complete usage, API, styling, accessibility, and public-surface guidance",
      },
      exports,
      publicProfile: profile,
      docContent,
    });
    for (const entry of profile.entries) {
      if (entry.kind !== "javascript") continue;
      const sourcePath = join(
        root,
        "packages",
        "hua-profile",
        entry.tsup.source,
      );
      mkdirSync(dirname(sourcePath), { recursive: true });
      writeFileSync(sourcePath, "export {};\n");
    }
  }

  const root = makeRoot();
  writeFixture(root);
  const result = runWriter(root, ["--package", "hua-profile"]);
  assert.equal(result.status, 0, result.stderr || result.stdout);
  const generated = output(root, "hua-profile");
  assert.match(generated.readme, /Retained root API/u);
  assert.doesNotMatch(generated.readme, /Deferred AX API/u);
  assert.doesNotMatch(generated.ai, /name: "deferredAx"/u);
  assert.match(generated.ai, /public_core_profile:/u);
  assert.doesNotMatch(generated.ai, /candidate_status:/u);
  assert.match(generated.ai, /release_selection: null/u);
  assert.match(generated.ai, /entry_count: 37/u);
  assert.match(generated.ai, /retained_count: 27/u);
  assert.match(generated.ai, /deferred_count: 10/u);
  assert.match(generated.ai, /javascript_count: 30/u);
  assert.match(generated.ai, /asset_count: 7/u);

  await t.test("missing profile", () => {
    const missingRoot = makeRoot();
    writePackage(missingRoot, "hua-profile", {
      fullName: "@hua-labs/ui",
      nodeEngine: ">=20.16.0",
      files: ["dist", "DETAILED_GUIDE.md"],
      guide: { distribution: "packed" },
      exports,
      docContent,
    });
    const missing = runWriter(missingRoot, ["--package", "hua-profile"]);
    assert.notEqual(missing.status, 0);
    assert.match(
      `${missing.stdout}\n${missing.stderr}`,
      /requires public-core-profile/u,
    );
  });

  const invalidCases = [
    ["release selection", (profile) => (profile.releaseSelection = {})],
    [
      "padded engine",
      (profile) => (profile.installedEngineRange = " >=20.16.0"),
    ],
    [
      "duplicate subpath",
      (profile) => (profile.entries[1].subpath = profile.entries[0].subpath),
    ],
    ["path escape", (profile) => (profile.entries[1].subpath = "./../escape")],
    [
      "reclassified entry",
      (profile) => (profile.entries[0].disposition = "deferred"),
    ],
    [
      "stale tsup output",
      (profile) => (profile.entries[0].tsup.output = "dist/foreign.mjs"),
    ],
  ];
  for (const [name, mutate] of invalidCases) {
    await t.test(name, () => {
      const invalidRoot = makeRoot();
      const profile = structuredClone(sourceProfile);
      mutate(profile);
      writeFixture(invalidRoot, profile);
      const invalid = runWriter(invalidRoot, ["--package", "hua-profile"]);
      assert.notEqual(invalid.status, 0, name);
    });
  }
});

test("writer derives both guide claims from the effective npm tarball roster", async (t) => {
  const cases = [
    {
      name: "packed directory",
      guide: { path: "./docs/GUIDE.md", distribution: "packed" },
      files: ["docs"],
      accepted: true,
    },
    {
      name: "packed glob",
      guide: { path: "./docs/GUIDE.md", distribution: "packed" },
      files: ["docs/*.md"],
      accepted: true,
    },
    {
      name: "repository directory mismatch",
      guide: { path: "./docs/GUIDE.md", distribution: "repository" },
      files: ["docs"],
      accepted: false,
    },
    {
      name: "repository glob mismatch",
      guide: { path: "./docs/GUIDE.md", distribution: "repository" },
      files: ["docs/*.md"],
      accepted: false,
    },
    {
      name: "packed mandatory inclusion",
      guide: { path: "./LICENSE", distribution: "packed" },
      files: ["dist"],
      accepted: true,
    },
    {
      name: "repository mandatory-inclusion mismatch",
      guide: { path: "./LICENSE", distribution: "repository" },
      files: ["dist"],
      accepted: false,
    },
    {
      name: "repository excluded guide",
      guide: { path: "./GUIDE.md", distribution: "repository" },
      files: ["dist"],
      accepted: true,
    },
    {
      name: "packed excluded-guide mismatch",
      guide: { path: "./GUIDE.md", distribution: "packed" },
      files: ["dist"],
      accepted: false,
    },
  ];

  for (const fixture of cases) {
    await t.test(fixture.name, () => {
      const root = makeRoot();
      writePackage(root, "hua-packlist", {
        guide: {
          ...fixture.guide,
          description: fixture.name,
        },
        files: fixture.files,
      });
      const result = runWriter(root, ["--package", "hua-packlist"]);
      if (!fixture.accepted) {
        assert.notEqual(result.status, 0);
        assert.match(
          `${result.stdout}\n${result.stderr}`,
          new RegExp(`${fixture.guide.distribution}.*tarball`),
        );
        return;
      }

      assert.equal(result.status, 0, result.stderr || result.stdout);
      const generated = output(root, "hua-packlist");
      assert.match(generated.readme, new RegExp(fixture.name));
      assert.match(
        generated.ai,
        new RegExp(
          fixture.guide.distribution === "packed"
            ? 'state: "shipped"'
            : 'state: "repository-only"',
        ),
      );
    });
  }
});

test("fails closed on malformed guide and package-root authority", async (t) => {
  const cases = [
    [
      "unknown top-level field",
      { docExtra: "unknownAuthority: true\n" },
      /unknown doc\.yaml key/,
    ],
    [
      "duplicate yaml key",
      { docExtra: "overview: duplicate\n" },
      /Map keys must be unique/,
    ],
    [
      "duplicate guide authority",
      {
        guide: { distribution: "packed" },
        docExtra: "readme:\n  detailedGuide: ./GUIDE.md\n",
      },
      /cannot be declared twice/,
    ],
    [
      "unknown guide field",
      {
        guide: { distribution: "packed" },
        guideExtra: "  unknownAuthority: true\n",
      },
      /unknown key/,
    ],
    [
      "path escape",
      { guide: { distribution: "packed", path: "../GUIDE.md" } },
      /safe/,
    ],
    [
      "missing guide",
      { guide: { distribution: "packed" }, writeGuide: false },
      /regular file/,
    ],
    [
      "distribution mismatch",
      { guide: { distribution: "repository" }, docExtra: "" },
      null,
    ],
  ];

  for (const [name, options, pattern] of cases) {
    await t.test(name, () => {
      const root = makeRoot();
      writePackage(root, "hua-invalid", options);
      if (name === "distribution mismatch") {
        const packagePath = join(
          root,
          "packages",
          "hua-invalid",
          "package.json",
        );
        const pkg = JSON.parse(readFileSync(packagePath, "utf8"));
        pkg.files.unshift("GUIDE.md");
        writeFileSync(packagePath, `${JSON.stringify(pkg, null, 2)}\n`);
      }
      const result = runWriter(root, [
        "--validate",
        "--package",
        "hua-invalid",
      ]);
      assert.notEqual(result.status, 0);
      if (pattern) assert.match(`${result.stdout}\n${result.stderr}`, pattern);
    });
  }

  const escaped = runWriter(makeRoot(), [
    "--validate",
    "--package",
    "../escape",
  ]);
  assert.notEqual(escaped.status, 0);
  assert.match(
    `${escaped.stdout}\n${escaped.stderr}`,
    /package.*safe|invalid package/i,
  );

  const linkedPackageRoot = makeRoot();
  writePackage(linkedPackageRoot, "hua-linked");
  renameSync(
    join(linkedPackageRoot, "packages", "hua-linked"),
    join(linkedPackageRoot, "foreign-package"),
  );
  symlinkSync(
    join(linkedPackageRoot, "foreign-package"),
    join(linkedPackageRoot, "packages", "hua-linked"),
  );
  const linkedPackage = runWriter(linkedPackageRoot, [
    "--validate",
    "--package",
    "hua-linked",
  ]);
  assert.notEqual(linkedPackage.status, 0);
  assert.match(
    `${linkedPackage.stdout}\n${linkedPackage.stderr}`,
    /package root.*regular directory/,
  );

  const linkedOutputRoot = makeRoot();
  writePackage(linkedOutputRoot, "hua-output");
  rmSync(join(linkedOutputRoot, "ai-docs"), { recursive: true });
  mkdirSync(join(linkedOutputRoot, "foreign-ai"));
  symlinkSync(
    join(linkedOutputRoot, "foreign-ai"),
    join(linkedOutputRoot, "ai-docs"),
  );
  const linkedOutput = runWriter(linkedOutputRoot, ["--validate"]);
  assert.notEqual(linkedOutput.status, 0);
  assert.match(
    `${linkedOutput.stdout}\n${linkedOutput.stderr}`,
    /AI output root.*regular directory/,
  );
});

test("UI 27- and 28-entry profiles reject each other's manifest", () => {
  const root = makeRoot();
  const dir = join(root, "packages", "hua-ui");
  const real = join(REPO_ROOT, "packages", "hua-ui");
  writePackage(root, "hua-ui");
  const motionDir = join(root, "packages", "hua-motion-core");
  mkdirSync(motionDir);
  copyFileSync(
    join(REPO_ROOT, "packages", "hua-motion-core", "package.json"),
    join(motionDir, "package.json"),
  );
  const manifest = JSON.parse(readFileSync(join(real, "package.json"), "utf8"));
  const legacy = JSON.parse(
    readFileSync(join(real, "public-core-profile.json"), "utf8"),
  );
  for (const file of [
    "AI_GUIDE.md",
    "DETAILED_GUIDE.md",
    "PUBLIC_GUIDE.md",
    "doc.yaml",
    "public-core-profile.json",
  ]) {
    copyFileSync(join(real, file), join(dir, file));
  }
  mkdirSync(join(root, "config"));
  copyFileSync(
    join(REPO_ROOT, "config", "ai-export-paths.json"),
    join(root, "config", "ai-export-paths.json"),
  );
  copyFileSync(
    join(REPO_ROOT, "scripts", "templates", "ui-public-web-28-readme.md"),
    join(root, "scripts", "templates", "ui-public-web-28-readme.md"),
  );
  copyFileSync(
    join(REPO_ROOT, "config", "ui-public-web-28.json"),
    join(root, "config", "ui-public-web-28.json"),
  );
  for (const entry of legacy.entries) {
    if (entry.kind !== "javascript" || entry.disposition !== "retained")
      continue;
    const path = join(dir, entry.tsup.source);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, "export {};\n");
  }
  const writeManifest = (value) =>
    writeFileSync(join(dir, "package.json"), JSON.stringify(value));
  writeManifest(manifest);
  const valid = runWriter(root, ["--package", "hua-ui"]);
  assert.equal(valid.status, 0, valid.stdout + valid.stderr);
  const docs = output(root, "hua-ui");
  assert.match(docs.ai, /retained_count: 28/u);
  const guide = parse(docs.ai).documentation.detailedGuide;
  assert.equal(guide.path, "./PUBLIC_GUIDE.md");
  assert.equal(
    guide.link,
    "https://github.com/HUA-Labs/hua-packages/blob/main/packages/hua-ui/PUBLIC_GUIDE.md",
  );
  assert.match(docs.ai, /@hua-labs\/ui\/styles\/web\.css/u);
  assert.doesNotMatch(docs.ai, /future_major_engine_stop/u);

  const template = join(
    root,
    "scripts",
    "templates",
    "ui-public-web-28-readme.md",
  );
  const projectedReadme = readFileSync(template, "utf8");
  const packedProfile = JSON.parse(
    readFileSync(join(root, "config", "ui-public-web-28.json"), "utf8"),
  );
  assert.equal(
    createHash("sha256").update(projectedReadme).digest("hex"),
    packedProfile.assets["package/README.md"],
  );
  writeFileSync(template, projectedReadme + "\nDifferent README.\n");
  const changedTemplate = runWriter(root, [
    "--package",
    "hua-ui",
    "--validate",
  ]);
  assert.equal(changedTemplate.status, 1);
  assert.match(
    changedTemplate.stdout + changedTemplate.stderr,
    /UI 28-entry profile README projection differs/u,
  );
  assert.deepEqual(output(root, "hua-ui"), docs);
  writeFileSync(template, projectedReadme);

  const unmarked = { ...manifest };
  delete unmarked.huaUiProfile;
  const legacyExports = Object.fromEntries(
    legacy.entries
      .filter(({ disposition }) => disposition === "retained")
      .map(({ subpath, manifestTarget }) => [subpath, manifestTarget]),
  );
  for (const [invalid, error] of [
    [unmarked, /public-core-profile\.json engine does not match/u],
    [
      { ...unmarked, engines: { node: legacy.installedEngineRange } },
      /package exports must equal the retained public-core profile/u,
    ],
    [
      { ...manifest, exports: legacyExports },
      /UI 28-entry profile does not match package\.json/u,
    ],
  ]) {
    writeManifest(invalid);
    const validate = runWriter(root, ["--package", "hua-ui", "--validate"]);
    assert.equal(validate.status, 1, validate.stdout + validate.stderr);
    assert.match(validate.stdout + validate.stderr, error);
    assert.deepEqual(output(root, "hua-ui"), docs);
  }
});

test("current UI docs derive the exact retained profile without copyable deferred routes", () => {
  const packageRoot = join(REPO_ROOT, "packages", "hua-ui");
  const manifest = JSON.parse(
    readFileSync(join(packageRoot, "package.json"), "utf8"),
  );
  const profileBytes = readFileSync(
    join(packageRoot, "public-core-profile.json"),
  );
  const profile = JSON.parse(profileBytes.toString("utf8"));
  const webProfileBytes = readFileSync(
    join(REPO_ROOT, "config", "ui-public-web-28.json"),
  );
  const doc = readFileSync(join(packageRoot, "doc.yaml"), "utf8");
  const guide = readFileSync(join(packageRoot, "PUBLIC_GUIDE.md"), "utf8");
  const readme = readFileSync(join(packageRoot, "README.md"), "utf8");
  const ai = readFileSync(join(REPO_ROOT, "ai-docs", "ui.ai.yaml"), "utf8");
  const canonicalImport = (subpath) =>
    subpath === "." ? manifest.name : `${manifest.name}${subpath.slice(1)}`;
  const retained = [...Object.keys(manifest.exports)].map(canonicalImport);
  const deferred = profile.entries
    .filter(({ disposition }) => disposition === "deferred")
    .map(({ subpath }) => canonicalImport(subpath));
  assert.equal(manifest.huaUiProfile, "public-web-28");
  assert.equal(manifest.engines.node, "^24.22.3 || ^26.13.1");
  assert.equal(manifest.version, "3.1.0");
  assert.equal(retained.length, 28);
  assert.equal(deferred.length, 10);
  assert.ok(manifest.files.includes("PUBLIC_GUIDE.md"));
  assert.equal(
    manifest.description,
    "TypeScript-first React UI components with modular Web and React Native entry points",
  );
  assert.deepEqual(manifest.keywords, [
    "hua-labs",
    "react",
    "react-components",
    "ui-library",
    "design-system",
    "typescript",
    "accessibility",
    "react-native",
    "cross-platform",
  ]);
  assert.ok(manifest.files.includes("DETAILED_GUIDE.md"));
  assert.ok(!manifest.files.includes("public-core-profile.json"));
  for (const target of ["DETAILED_GUIDE.md", "AI_GUIDE.md"]) {
    assert.ok(readme.includes(`(./${target})`), target);
  }
  assert.match(
    readme,
    /hua-packages\/blob\/main\/packages\/hua-ui\/CHANGELOG\.md/,
  );
  assert.match(readme, /@hua-labs\/ui\/styles\/web\.css/);
  assert.match(readme, /@hua-labs\/ui\/sdui/);
  assert.match(doc, /^readmeApiProjection: omit$/mu);
  assert.ok(Buffer.byteLength(readme, "utf8") < 8 * 1024);
  assert.ok(readme.trimEnd().split("\n").length < 80);
  assert.doesNotMatch(readme, /^## API$/mu);
  assert.doesNotMatch(readme, /^## Public Imports$/mu);
  assert.doesNotMatch(readme, /^## Kanban drag transaction evidence$/mu);
  assert.doesNotMatch(readme, /@hua-labs\/ui@2\.4\.0/u);
  assert.match(
    ai,
    /description: "TypeScript-first React UI components with modular Web and React Native entry points"/u,
  );
  assert.match(ai, /^# Version: 3\.1\.0$/mu);
  assert.match(ai, /^  version: "3\.1\.0"$/mu);
  assert.match(ai, /public_core_profile:/u);
  assert.doesNotMatch(ai, /candidate_status:/u);
  for (const retainedImport of retained) {
    assert.ok(
      ai.includes(`path: "${retainedImport}"`) ||
        ai.includes(`    - "${retainedImport}"`),
      `AI missing retained route ${retainedImport}`,
    );
  }
  assert.match(
    ai,
    new RegExp(
      `digest: "${createHash("sha256").update(profileBytes).update(webProfileBytes).digest("hex")}"`,
      "u",
    ),
  );
  for (const deferredImport of deferred) {
    for (const match of guide.matchAll(
      /```(?:tsx?|jsx?|bash|sh)\n([\s\S]*?)```/gu,
    )) {
      assert.ok(
        !match[1].includes(deferredImport),
        `copyable guide exposes ${deferredImport}`,
      );
    }
  }
  for (const deferredApi of [
    "getUiAxCatalog",
    "getDefaultThemeFoundationPreview",
    "validateSDUIPageSchemaV1",
    "getDefaultSDUIManifest",
  ]) {
    assert.doesNotMatch(readme, new RegExp("\\| `" + deferredApi + "`", "u"));
    assert.doesNotMatch(ai, new RegExp(`name: "${deferredApi}"`, "u"));
  }
  assert.doesNotMatch(guide, /<IconProvider set="lucide">/u);
});

test("public AI import paths match the UI and Native export map", () => {
  const map = JSON.parse(
    readFileSync(join(REPO_ROOT, "config", "ai-export-paths.json"), "utf8"),
  );
  for (const [file, entry] of Object.entries(map.files)) {
    const { main, subpaths } = parse(
      readFileSync(join(REPO_ROOT, "ai-docs", file), "utf8"),
    ).exports;
    assert.equal(main.path, entry.package);
    for (const [source, { path, name }] of Object.entries(
      entry.rootExportMoves,
    )) {
      assert(!main.provides.some((item) => item.name === source), source);
      const route = subpaths.find((item) => item.path === path);
      assert.equal(
        route?.provides.filter((item) => item.name === (name ?? source)).length,
        1,
        source,
      );
    }
  }
});

test("current public package outputs remain byte-identical under validate", () => {
  assert.ok(lstatSync(join(REPO_ROOT, "ai-docs")).isDirectory());
  const result = spawnSync(TSX, ["scripts/generate-docs.ts", "--validate"], {
    cwd: REPO_ROOT,
    encoding: "utf8",
    env: { ...process.env, NO_COLOR: "1" },
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
});

test("writer, AX adapter, and README template bytes are review-locked", () => {
  const expected = {
    "scripts/generate-docs.ts":
      "b6070e6b59cb8293ff3a6ed4d3fac1650a0c280eaabd428665951020f611bdb0",
    "scripts/package-ax.mjs":
      "7a7f39b3473c23f6752c44d06af5b5c31ca4216eaf37fc351557ff03b686c154",
    "scripts/templates/ai-yaml.hbs":
      "e8bd874cdcdb4bceaf1a4105f96b6a35bd0c377b166c56a157ace1023bed5e9e",
    "scripts/templates/readme.hbs":
      "e6131dd8818ed8b2a9f3b9278850d1dfbfee038df70b0b97e970384a41418fd7",
  };
  for (const [path, digest] of Object.entries(expected)) {
    const bytes = readFileSync(join(REPO_ROOT, path));
    assert.equal(
      createHash("sha256").update(bytes).digest("hex"),
      digest,
      path,
    );
  }
});
