import { defineConfig } from "tsup";
import { readdir, readFile, rm, writeFile } from "fs/promises";
import { join } from "path";

async function addUseClientDirective() {
  const distDir = join(import.meta.dirname, "dist");
  await rm(join(distDir, ".tsbuildinfo"), { force: true });
  const files = await readdir(distDir);
  const clientEntries = new Set([
    "index.mjs",
    "native.mjs",
    "app-motion-web.mjs",
    "app-motion-native.mjs",
  ]);
  // Only add "use client" to the exact React ESM entry points.
  // CJS files (.cjs) must NOT have "use client" — Turbopack treats CJS+use-client
  // as ESM client modules, causing "exports is not defined" at runtime.
  // Shared chunks and the manifest graph are not entry boundaries.
  const esmFiles = files.filter((file) => clientEntries.has(file));

  for (const file of esmFiles) {
    const filePath = join(distDir, file);
    const content = await readFile(filePath, "utf-8");
    if (
      content.startsWith('"use client"') ||
      content.startsWith("'use client'")
    )
      continue;
    await writeFile(filePath, '"use client";\n' + content, "utf-8");
  }
}

const entries = {
  index: "src/index.ts",
  native: "src/native.ts",
  manifest: "src/manifest/index.ts",
  "app-motion": "src/preview/contract.ts",
  "app-motion-web": "src/preview/web.ts",
  "app-motion-native": "src/preview/native.ts",
};

export default defineConfig({
  entry: entries,
  format: ["esm", "cjs"],
  outExtension({ format }: { format: string }) {
    return { js: format === "esm" ? ".mjs" : ".cjs" };
  },
  // Give the state manager a neutral declaration entry in both module formats.
  dts: { entry: { ...entries, "page-motion": "src/types/page-motion.ts" } },
  sourcemap: true,
  treeshake: true,
  external: ["react", "react-dom", "react-native"],
  clean: true,
  splitting: true,
  async onSuccess() {
    await addUseClientDirective();
  },
});
