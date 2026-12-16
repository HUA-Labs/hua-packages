// Real packed CLI output compiled against the installed SwiftUI SDK.
import { createRequire } from "node:module";
import { resolve, join } from "node:path";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";

const [root, output] = process.argv.slice(2);
if (!root || !output)
  throw new Error(
    "usage: packed-swift-codegen.mjs <consumer-root> <new-output-dir>",
  );
await mkdir(output);
const require = createRequire(resolve(root, "package.json"));
const entry = require.resolve("@hua-labs/dot/codegen");
const cli = join(entry, "..", "cli.mjs");
const styles = {
  card: "p-4 bg-blue-500 text-white rounded-lg border shadow-md",
  cappedCard: "w-full max-w-64 h-16 p-4 bg-white",
  cappedBoth: "w-full max-w-64 h-full max-h-32",
  bounds: "w-64 max-w-32 h-8 min-h-16",
  fixedAndFlexible: "w-32 h-16 min-w-16 max-h-32",
  expandWithHeight: "w-full h-16 min-w-16",
  flexible: "min-w-16 max-w-64 min-h-8 max-h-32",
  edge: "pt-4 pl-2",
  symmetric: "px-4 py-2",
  singleLine: "truncate",
  headline: "truncate line-clamp-2",
  weightOnly: "font-bold",
  text: "text-lg font-bold italic underline text-center tracking-wide leading-relaxed",
  strike: "line-through",
  transform:
    "opacity-50 aspect-square z-10 rotate-45 scale-x-110 scale-y-75 translate-x-2 -translate-y-1",
};
const input = join(output, "styles.json");
await writeFile(input, JSON.stringify({ styles }, null, 2), { flag: "wx" });
const generated = spawnSync(
  process.execPath,
  [cli, "--target", "swift", "--input", input, "--output", output],
  { encoding: "utf8", timeout: 30000 },
);
if (generated.status !== 0)
  throw new Error(generated.stderr || generated.stdout);
const file = join(output, "DotStyles.swift");
const source = await readFile(file, "utf8");
// A separate real client calls every emitted extension method on Text.
const client = `import SwiftUI\nstruct PackedConsumer: View {\n var body: some View {\n  VStack {\n${Object.keys(
  styles,
)
  .map(
    (name) =>
      `   Text("${name}").dot${name[0].toUpperCase() + name.slice(1)}()`,
  )
  .join("\n")}\n  }\n }\n}\n`;
const clientFile = join(output, "Consumer.swift");
await writeFile(clientFile, client, { flag: "wx" });
const compiler = spawnSync("swiftc", ["-typecheck", file, clientFile], {
  encoding: "utf8",
  timeout: 60000,
});
const version = spawnSync("swiftc", ["--version"], {
  encoding: "utf8",
  timeout: 10000,
});
const result = {
  entry,
  cli,
  styles,
  generated: {
    status: generated.status,
    stdout: generated.stdout,
    stderr: generated.stderr,
  },
  sourceSha256: createHash("sha256").update(source).digest("hex"),
  compiler: {
    status: compiler.status,
    signal: compiler.signal,
    error: compiler.error?.message ?? null,
    stdout: compiler.stdout,
    stderr: compiler.stderr,
    version: version.stdout,
  },
  scope:
    "Actual packed CLI to emitted SwiftUI source and real compiler/client; no device rendering or Compose/Dart claim",
  passed: compiler.status === 0,
};
await writeFile(
  join(output, "result.json"),
  JSON.stringify(result, null, 2) + "\n",
  { flag: "wx" },
);
console.log(
  JSON.stringify({ passed: result.passed, compiler: result.compiler }),
);
if (!result.passed) process.exitCode = 1;
