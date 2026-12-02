import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  getMotionIntentProjectionCatalog,
  motionIntentManifest,
  motionIntentProjectionCatalog,
} from "../../manifest";

function inspectBuiltManifestModule(
  filePath: string,
  visited = new Set<string>(),
) {
  const resolvedPath = resolve(filePath);
  if (visited.has(resolvedPath)) {
    return;
  }
  visited.add(resolvedPath);

  const content = readFileSync(resolvedPath, "utf8");

  expect(content).not.toMatch(/^\s*["']use client["'];?/);
  expect(content).not.toContain("from 'react'");
  expect(content).not.toContain('from "react"');

  const importOrExportPattern =
    /\b(?:import|export)\s+(?:[^"']*?\s+from\s+)?["']([^"']+)["']/g;

  for (const match of content.matchAll(importOrExportPattern)) {
    const specifier = match[1];
    if (!specifier?.startsWith(".")) {
      continue;
    }

    const importedPath = resolve(dirname(resolvedPath), specifier);
    const relativePath = relative(resolve(process.cwd(), "dist"), importedPath);
    if (relativePath.startsWith("..")) {
      throw new Error(`built manifest imports outside dist: ${specifier}`);
    }

    inspectBuiltManifestModule(importedPath, visited);
  }
}

describe("motion intent projection catalog", () => {
  it("returns a stable package-owned projection catalog", () => {
    const catalog = getMotionIntentProjectionCatalog();

    expect(catalog).toBe(motionIntentProjectionCatalog);
    expect(catalog.schemaVersion).toBe("motion-intent-projection.v1");
    expect(catalog.sourcePackage).toBe("@hua-labs/motion-core");
    expect(catalog.intents.map((entry) => entry.id)).toEqual(
      motionIntentManifest.map((entry) => entry.id),
    );
  });

  it("freezes the projection objects for JavaScript consumers", () => {
    const [firstIntent] = motionIntentProjectionCatalog.intents;

    expect(firstIntent).toBeDefined();
    if (!firstIntent) {
      throw new Error("expected at least one motion intent projection");
    }

    expect(Object.isFrozen(motionIntentProjectionCatalog)).toBe(true);
    expect(Object.isFrozen(motionIntentProjectionCatalog.intents)).toBe(true);
    expect(Object.isFrozen(firstIntent)).toBe(true);
    expect(Object.isFrozen(firstIntent.support)).toBe(true);
    expect(Object.isFrozen(firstIntent.hooks)).toBe(true);
    expect(Object.isFrozen(firstIntent.profileKeys)).toBe(true);
  });

  it("is deterministic and JSON serializable", () => {
    const serialized = JSON.stringify(motionIntentProjectionCatalog);
    const reparsed = JSON.parse(serialized);

    expect(reparsed).toEqual(motionIntentProjectionCatalog);
    expect(serialized).not.toContain("undefined");
  });

  it("projects public metadata without exposing implementation-shaped entries", () => {
    for (const [
      index,
      entry,
    ] of motionIntentProjectionCatalog.intents.entries()) {
      const sourceEntry = motionIntentManifest[index];

      expect(sourceEntry).toBeDefined();
      if (!sourceEntry) {
        throw new Error(`missing source manifest entry at index ${index}`);
      }

      expect(entry.targets).toEqual(["web", "native", "sdui", "mcp"]);
      expect(entry.id).toBe(sourceEntry.id);
      expect(entry.label).toBe(sourceEntry.label);
      expect(entry.category).toBe(sourceEntry.category);
      expect(entry.description).toBe(sourceEntry.description);
      expect(entry.supportsReducedMotionStrategy).toBe(
        sourceEntry.supportsReducedMotionStrategy,
      );
      expect(entry.hooks.web).toEqual(sourceEntry.webHooks);
      expect(entry.hooks.native).toEqual(sourceEntry.nativeHooks);
      expect(entry.profileKeys).toEqual(sourceEntry.profileKeys);
      expect(Object.keys(entry.support)).toEqual([
        "web",
        "native",
        "sdui",
        "mcp",
      ]);
      for (const target of entry.targets) {
        expect(entry.support[target].target).toBe(
          sourceEntry.support[target].target,
        );
        expect(entry.support[target].level).toBe(
          sourceEntry.support[target].level,
        );
        expect(entry.support[target].notes).toBe(
          sourceEntry.support[target].notes,
        );
      }
      expect(entry.hooks).toEqual({
        web: expect.any(Array),
        native: expect.any(Array),
      });
      expect(entry).not.toHaveProperty("webHooks");
      expect(entry).not.toHaveProperty("nativeHooks");
    }
  });

  it("keeps SDUI and MCP as manifest projection surfaces, not runtime authority", () => {
    for (const entry of motionIntentProjectionCatalog.intents) {
      expect(entry.support.sdui.level).toBe("manifest-only");
      expect(entry.support.sdui.notes).toContain("schema 1.1.0");
      expect(entry.support.sdui.notes).toContain("renderer execution");
      expect(entry.support.mcp.level).toBe("manifest-only");
      expect(entry.support.mcp.notes).toContain("read-only projection");
    }
  });

  it("preserves native selected-subset and manifest-only classifications", () => {
    for (const sourceEntry of motionIntentManifest) {
      const projected = motionIntentProjectionCatalog.intents.find(
        (entry) => entry.id === sourceEntry.id,
      );

      expect(projected?.support.native.level).toBe(
        sourceEntry.support.native.level,
      );
    }

    expect(
      motionIntentProjectionCatalog.intents.find(
        (entry) => entry.id === "orchestration",
      )?.support.native.level,
    ).toBe("manifest-only");
  });

  it("keeps the built manifest subpath free of client directives when present", () => {
    const distManifestPath = join(process.cwd(), "dist", "manifest.mjs");

    if (!existsSync(distManifestPath)) {
      return;
    }

    inspectBuiltManifestModule(distManifestPath);
  });
});
