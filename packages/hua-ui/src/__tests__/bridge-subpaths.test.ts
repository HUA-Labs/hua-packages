import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  collectGraphBoundaryFailures,
  collectReplacementImportFailures,
} from "../../scripts/check-entry-peer-isolation.mjs";

import { Box, Pressable, Text } from "../primitives";
import { Card, Container, Grid, Stack } from "../layout";
import { Slot, cn, createColorStyles, merge } from "../utils";
import {
  COMPONENT_MOTION_DEFAULTS,
  DURATIONS,
  EASING_FUNCTIONS,
  MotionConfigProvider,
  getMicroMotionClasses,
  useMicroMotion,
} from "../motion";

const packageJson = JSON.parse(readFileSync("package.json", "utf8")) as {
  exports: Record<
    string,
    { types?: string; import?: string; default?: string }
  >;
};

const publicSubpaths = JSON.parse(
  readFileSync("public-subpaths.json", "utf8"),
) as {
  schemaVersion: number;
  package: string;
  categories: Record<
    string,
    Array<{
      export: string;
      canonicalImport: string;
      description: string;
      routing: string[];
      deprecated: boolean;
      allowedOptionalPeers?: string[];
      reactNativeCanonicalImport?: string;
      forbiddenSpecifiers?: string[];
      forbiddenPathFragments?: string[];
      replacementImports?: string[];
    }>
  >;
};

const tsupConfig = readFileSync("tsup.config.ts", "utf8");
const advancedDashboardSource = readFileSync(
  "src/advanced/dashboard.ts",
  "utf8",
);

const tsupEntryCount = (tsupConfig.match(/^\s+entry:/gmu) ?? []).length;
const tsupDtsEnabledCount = (tsupConfig.match(/^\s+dts:\s*\{/gmu) ?? []).length;
const tsupDtsDisabledCount = (tsupConfig.match(/^\s+dts:\s*false/gmu) ?? [])
  .length;

describe("bridge subpath aliases", () => {
  it("keeps all seven runtime entries on one declaration owner", () => {
    expect(tsupEntryCount).toBe(7);
    expect(tsupDtsEnabledCount).toBe(0);
    expect(tsupDtsDisabledCount).toBe(7);
    expect(tsupConfig).toContain("entry: coreEntry");
    expect(tsupConfig).toContain('entry: { native: "src/native/index.ts" }');
    expect(tsupConfig).toContain(
      'entry: { "iconsax-extended": "src/iconsax-extended.ts" }',
    );

    const typeTargets = Object.values(packageJson.exports)
      .map((entry) => entry.types)
      .filter((target): target is string => typeof target === "string");
    expect(typeTargets).toHaveLength(34);
    expect(
      typeTargets.every(
        (target) => target.endsWith(".d.ts") || target.endsWith(".ts"),
      ),
    ).toBe(true);
  });

  it("classifies every public export exactly once", () => {
    expect(publicSubpaths.schemaVersion).toBe(1);
    expect(publicSubpaths.package).toBe("@hua-labs/ui");
    expect(Object.keys(publicSubpaths.categories).sort()).toEqual(
      [
        "asset",
        "compat-root",
        "compatibility-alias",
        "native-runtime",
        "runtime-neutral",
        "web-runtime",
      ].sort(),
    );

    const records = Object.values(publicSubpaths.categories).flat();
    const classifiedExports = records.map((record) => record.export).sort();

    expect(new Set(classifiedExports).size).toBe(classifiedExports.length);
    expect(classifiedExports).toEqual(Object.keys(packageJson.exports).sort());
    const profile = JSON.parse(
      readFileSync("public-core-profile.json", "utf8"),
    ) as {
      entries: Array<{ subpath: string; kind: "javascript" | "asset" }>;
    };
    // Platform exports added after the reviewed public core profile.
    const additionalStylesheets = [
      "./styles/button.css",
      "./styles/layout.css",
      "./styles/web.css",
    ];
    expect(classifiedExports).toEqual(
      [
        ...profile.entries.map((entry) => entry.subpath),
        ...additionalStylesheets,
        "./sdui/renderer",
        "./sdui/hosts",
        "./sdui/motion-web",
        "./sdui/web-motion-validation",
      ].sort(),
    );
    expect(
      publicSubpaths.categories.asset.map((entry) => entry.export).sort(),
    ).toEqual(
      [
        ...profile.entries
          .filter((entry) => entry.kind === "asset")
          .map((entry) => entry.subpath),
        ...additionalStylesheets,
      ].sort(),
    );
    expect(
      records.filter((record) =>
        Object.hasOwn(packageJson.exports[record.export], "import"),
      ),
    ).toHaveLength(34);
    expect(
      records.every((record) =>
        record.canonicalImport.startsWith("@hua-labs/ui"),
      ),
    ).toBe(true);
    expect(records.filter((record) => record.deprecated)).toEqual([
      expect.objectContaining({ export: "./advanced/dashboard" }),
    ]);
  });

  it("classifies the curated Lucide entry as an optional-peer web route", () => {
    expect(publicSubpaths.categories["web-runtime"]).toContainEqual({
      export: "./lucide",
      canonicalImport: "@hua-labs/ui/lucide",
      description: expect.any(String),
      routing: ["web"],
      deprecated: false,
      allowedOptionalPeers: ["lucide-react"],
    });
    expect(packageJson.exports["./lucide"]).toEqual({
      types: "./dist/lucide.d.ts",
      import: "./dist/lucide.mjs",
      default: "./dist/lucide.mjs",
    });
    expect(tsupConfig).toContain('entry: { lucide: "src/lucide.ts" }');
  });

  it("classifies the package AX surface as one runtime-neutral server route", () => {
    expect(publicSubpaths.categories["runtime-neutral"]).toContainEqual(
      expect.objectContaining({
        export: "./ax",
        canonicalImport: "@hua-labs/ui/ax",
        description: expect.any(String),
        routing: ["server"],
        deprecated: false,
        allowedOptionalPeers: [],
      }),
    );
    expect(packageJson.exports["./ax"]).toEqual({
      types: "./dist/ax.d.ts",
      import: "./dist/ax.mjs",
      default: "./dist/ax.mjs",
    });
    expect(tsupConfig).toContain('ax: "src/ax.ts"');
  });

  it("keeps the conditional root as compatibility and native as canonical", () => {
    const root = publicSubpaths.categories["compat-root"];
    const native = publicSubpaths.categories["native-runtime"];

    expect(root).toEqual([
      expect.objectContaining({
        export: ".",
        canonicalImport: "@hua-labs/ui",
        reactNativeCanonicalImport: "@hua-labs/ui/native",
        deprecated: false,
      }),
    ]);
    expect(native).toEqual([
      expect.objectContaining({
        export: "./native",
        canonicalImport: "@hua-labs/ui/native",
        deprecated: false,
        allowedOptionalPeers: ["react-native"],
      }),
    ]);
  });

  it("declares the M688 bridges and deprecated dashboard as compatibility aliases", () => {
    expect(
      publicSubpaths.categories["compatibility-alias"].map(
        (record) => record.export,
      ),
    ).toEqual([
      "./primitives",
      "./layout",
      "./utils",
      "./motion",
      "./advanced/dashboard",
    ]);

    const dashboard = publicSubpaths.categories["compatibility-alias"].find(
      (record) => record.export === "./advanced/dashboard",
    );
    expect(dashboard).toMatchObject({
      deprecated: true,
      replacementImports: [
        "@hua-labs/ui/data",
        "@hua-labs/ui/feedback",
        "@hua-labs/ui/navigation",
        "@hua-labs/ui/interactive",
        "@hua-labs/ui/interactive/kanban",
      ],
    });

    const documentedReplacements = [
      ...advancedDashboardSource.matchAll(/`(@hua-labs\/ui\/[^`]+)`/g),
    ].map((match) => match[1]);
    expect(dashboard?.replacementImports).toEqual(documentedReplacements);
  });

  it("rejects forbidden foundation imports and broad build reachability", () => {
    const foundation = {
      export: "./theme/foundation",
      category: "runtime-neutral",
      allowedOptionalPeers: [],
      forbiddenSpecifiers: ["react", "react-dom", "react/jsx-runtime"],
      forbiddenPathFragments: ["dist/sdui/", "dist/components/"],
    };
    const safeGraph = {
      files: new Set(["/fixture/package/dist/theme-foundation.mjs"]),
      optionalPeerHits: new Set<string>(),
      specifierHits: new Set<string>(),
      useClientFiles: [],
      browserGlobalFiles: [],
    };

    expect(
      collectGraphBoundaryFailures(
        foundation,
        safeGraph,
        "default",
        "/fixture/package",
      ),
    ).toEqual([]);

    for (const forbiddenSpecifier of foundation.forbiddenSpecifiers) {
      const failures = collectGraphBoundaryFailures(
        foundation,
        {
          ...safeGraph,
          specifierHits: new Set([forbiddenSpecifier]),
        },
        "default",
        "/fixture/package",
      );
      expect(failures.join("\n")).toContain(forbiddenSpecifier);
    }

    for (const forbiddenPathFragment of foundation.forbiddenPathFragments) {
      const failures = collectGraphBoundaryFailures(
        foundation,
        {
          ...safeGraph,
          files: new Set([
            `/fixture/package/${forbiddenPathFragment}forbidden.mjs`,
          ]),
        },
        "default",
        "/fixture/package",
      );
      expect(failures.join("\n")).toContain(forbiddenPathFragment);
    }
  });

  it("enforces optional peer families for package subpath imports", () => {
    const graphWithSpecifier = (specifier: string) => ({
      files: new Set(["/fixture/package/dist/entry.mjs"]),
      optionalPeerHits: new Set<string>(),
      specifierHits: new Set([specifier]),
      useClientFiles: [],
      browserGlobalFiles: [],
    });

    expect(
      collectGraphBoundaryFailures(
        {
          export: "./native",
          category: "native-runtime",
          allowedOptionalPeers: ["react-native"],
        },
        graphWithSpecifier("react-dom/client"),
        "default",
        "/fixture/package",
      ).join("\n"),
    ).toContain("react-dom");

    expect(
      collectGraphBoundaryFailures(
        {
          export: "./interactive",
          category: "web-runtime",
          allowedOptionalPeers: [],
        },
        graphWithSpecifier("react-native/Libraries/Pressability/Pressability"),
        "default",
        "/fixture/package",
      ).join("\n"),
    ).toContain("react-native");

    expect(
      collectGraphBoundaryFailures(
        {
          export: "./theme/foundation",
          category: "runtime-neutral",
          allowedOptionalPeers: [],
        },
        graphWithSpecifier("@dnd-kit/core/dist/index.js"),
        "default",
        "/fixture/package",
      ).join("\n"),
    ).toContain("@dnd-kit/core");

    expect(
      collectGraphBoundaryFailures(
        {
          export: ".",
          category: "compat-root",
          allowedOptionalPeers: ["react-dom"],
        },
        graphWithSpecifier("react-dom/client"),
        "default",
        "/fixture/package",
      ),
    ).toEqual([]);

    expect(
      collectGraphBoundaryFailures(
        {
          export: "./lucide",
          category: "web-runtime",
          allowedOptionalPeers: ["lucide-react"],
        },
        graphWithSpecifier("lucide-react/dynamicIconImports"),
        "default",
        "/fixture/package",
      ),
    ).toEqual([]);
  });

  it("bounds and validates deprecated compatibility replacements", () => {
    const canonicalRecords = new Map(
      Object.values(publicSubpaths.categories)
        .flat()
        .map((record) => [record.canonicalImport, record]),
    );
    const dashboard = publicSubpaths.categories["compatibility-alias"].find(
      (record) => record.export === "./advanced/dashboard",
    );
    expect(dashboard).toBeDefined();
    expect(
      collectReplacementImportFailures(
        dashboard,
        "compatibility-alias",
        canonicalRecords,
      ),
    ).toEqual([]);

    expect(
      collectReplacementImportFailures(
        {
          ...dashboard!,
          replacementImports: Array.from(
            { length: 9 },
            (_, index) => `@hua-labs/ui/replacement-${index}`,
          ),
        },
        "compatibility-alias",
        canonicalRecords,
      ).join("\n"),
    ).toContain("at most 8");
    expect(
      collectReplacementImportFailures(
        {
          ...dashboard!,
          replacementImports: ["@hua-labs/ui/data", "@hua-labs/ui/data"],
        },
        "compatibility-alias",
        canonicalRecords,
      ).join("\n"),
    ).toContain("unique");
    expect(
      collectReplacementImportFailures(
        {
          ...dashboard!,
          replacementImports: ["@foreign/ui/data"],
        },
        "compatibility-alias",
        canonicalRecords,
      ).join("\n"),
    ).toContain("current canonical import");
  });

  it("exposes primitive and layout source entrypoints", () => {
    expect(Box).toBeDefined();
    expect(Text).toBeDefined();
    expect(Pressable).toBeDefined();
    expect(Container).toBeDefined();
    expect(Grid).toBeDefined();
    expect(Stack).toBeDefined();
    expect(Card).toBeDefined();
  });

  it("exposes utility and motion source entrypoints", () => {
    expect(merge("px-2", "px-4")).toBe("px-4");
    expect(cn).toBe(merge);
    expect(Slot).toBeDefined();
    expect(createColorStyles).toBeTypeOf("function");
    expect(useMicroMotion).toBeTypeOf("function");
    expect(getMicroMotionClasses("springy")).toContain("transform-gpu");
    expect(MotionConfigProvider).toBeTypeOf("function");
    expect(EASING_FUNCTIONS.springy).toContain("cubic-bezier");
    expect(DURATIONS.soft).toBe(250);
    expect(COMPONENT_MOTION_DEFAULTS.button.preset).toBe("springy");
  });

  it("wires package export map and build entries for each bridge alias", () => {
    for (const subpath of ["primitives", "layout", "utils", "motion"]) {
      const exportEntry = packageJson.exports[`./${subpath}`];
      expect(exportEntry).toEqual({
        types: `./dist/${subpath}.d.ts`,
        import: `./dist/${subpath}.mjs`,
        default: `./dist/${subpath}.mjs`,
      });
      expect(tsupConfig).toContain(`${subpath}: "src/${subpath}.ts"`);
    }
  });
});
