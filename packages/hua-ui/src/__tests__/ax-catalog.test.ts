import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { getUiAxCatalog } from "../ax";
import { buildUiAxCatalog } from "../ax-contract";

const packageJson = JSON.parse(readFileSync("package.json", "utf8"));
const publicSubpaths = JSON.parse(readFileSync("public-subpaths.json", "utf8"));

const clone = <T>(value: T): T => structuredClone(value);

describe("@hua-labs/ui public-surface AX catalog", () => {
  it("derives one frozen deterministic entry for every technical and semantic export", () => {
    const catalog = getUiAxCatalog();
    const records = Object.values(publicSubpaths.categories).flat();

    const exportCount = Object.keys(packageJson.exports).length;
    expect(records).toHaveLength(exportCount);
    expect(catalog.entries).toHaveLength(exportCount);
    expect(new Set(catalog.entries.map((entry) => entry.id)).size).toBe(
      exportCount,
    );
    expect(catalog.entries.map((entry) => entry.id).sort()).toEqual(
      Object.keys(packageJson.exports).sort(),
    );
    expect(Object.isFrozen(catalog)).toBe(true);
    expect(Object.isFrozen(catalog.entries)).toBe(true);
    expect(Object.isFrozen(catalog.entries[0])).toBe(true);

    const firstJson = JSON.stringify(catalog);
    expect(firstJson).toBe(JSON.stringify(getUiAxCatalog()));
    expect(JSON.stringify(JSON.parse(firstJson))).toBe(firstJson);
  });

  it("preserves root, native, server-safe, asset, and deprecation routing without Flutter inflation", () => {
    const catalog = getUiAxCatalog();
    const byId = new Map(catalog.entries.map((entry) => [entry.id, entry]));

    expect(byId.get(".")).toMatchObject({
      category: "compat-root",
      canonicalImport: "@hua-labs/ui",
      routing: ["web", "native"],
      reactNativeCanonicalImport: "@hua-labs/ui/native",
      deprecated: false,
    });
    expect(byId.get("./native")).toMatchObject({
      category: "native-runtime",
      canonicalImport: "@hua-labs/ui/native",
      routing: ["native"],
      allowedOptionalPeers: ["react-native"],
    });
    expect(byId.get("./ax")).toMatchObject({
      category: "runtime-neutral",
      canonicalImport: "@hua-labs/ui/ax",
      routing: ["server"],
      allowedOptionalPeers: [],
    });
    expect(byId.get("./sdui/web-motion-validation")).toMatchObject({
      category: "runtime-neutral",
      routing: ["server"],
      allowedOptionalPeers: ["@hua-labs/motion-core/manifest"],
    });
    expect(byId.get("./sdui/motion-web")).toMatchObject({
      category: "web-runtime",
      routing: ["web"],
      allowedOptionalPeers: [
        "@hua-labs/motion-core/manifest",
        "@hua-labs/motion-core/preview/web",
      ],
    });
    // Both data surfaces export DetailDrawer, which uses React DOM portals.
    expect(byId.get("./data")?.allowedOptionalPeers).toContain("react-dom");
    expect(byId.get("./advanced/dashboard")?.allowedOptionalPeers).toContain(
      "react-dom",
    );
    expect(byId.get("./lucide")).toMatchObject({
      category: "web-runtime",
      canonicalImport: "@hua-labs/ui/lucide",
      routing: ["web"],
      allowedOptionalPeers: ["lucide-react"],
      deprecated: false,
    });
    expect(byId.get("./styles/base.css")).toMatchObject({
      category: "asset",
      routing: ["asset"],
    });
    expect(byId.get("./advanced/dashboard")).toMatchObject({
      category: "compatibility-alias",
      deprecated: true,
      replacementImports: [
        "@hua-labs/ui/data",
        "@hua-labs/ui/feedback",
        "@hua-labs/ui/navigation",
        "@hua-labs/ui/interactive",
        "@hua-labs/ui/interactive/kanban",
      ],
    });
    expect(catalog.entries.flatMap((entry) => entry.routing)).not.toContain(
      "flutter",
    );
  });

  it("fails closed on missing, extra, duplicate, or incomplete semantic records", () => {
    const missing = clone(publicSubpaths);
    missing.categories["web-runtime"].pop();
    expect(() => buildUiAxCatalog(packageJson, missing)).toThrow(
      /exported but uncategorized/,
    );

    const extra = clone(publicSubpaths);
    extra.categories["web-runtime"].push({
      export: "./phantom",
      canonicalImport: "@hua-labs/ui/phantom",
      description: "Phantom route.",
      routing: ["web"],
      deprecated: false,
      allowedOptionalPeers: [],
    });
    expect(() => buildUiAxCatalog(packageJson, extra)).toThrow(
      /categorized but not exported/,
    );

    const duplicate = clone(publicSubpaths);
    duplicate.categories["web-runtime"].push(
      clone(duplicate.categories["web-runtime"][0]),
    );
    expect(() => buildUiAxCatalog(packageJson, duplicate)).toThrow(
      /categorized more than once/,
    );

    const incomplete = clone(publicSubpaths);
    delete incomplete.categories["runtime-neutral"][0].description;
    expect(() => buildUiAxCatalog(packageJson, incomplete)).toThrow(
      /description must be a non-empty stable string/,
    );

    const undeclaredPeer = clone(publicSubpaths);
    undeclaredPeer.categories["runtime-neutral"][0].allowedOptionalPeers = [
      "@foreign/runtime",
    ];
    expect(() => buildUiAxCatalog(packageJson, undeclaredPeer)).toThrow(
      /must name declared peer families/,
    );

    const missingReplacement = clone(publicSubpaths);
    const deprecatedAlias = missingReplacement.categories[
      "compatibility-alias"
    ].find((record) => record.deprecated === true);
    expect(deprecatedAlias).toBeDefined();
    deprecatedAlias!.replacementImports = ["@hua-labs/ui/phantom"];
    expect(() => buildUiAxCatalog(packageJson, missingReplacement)).toThrow(
      /must name a distinct current canonical import/,
    );

    const nonAliasDeprecation = clone(publicSubpaths);
    nonAliasDeprecation.categories["web-runtime"][0].deprecated = true;
    nonAliasDeprecation.categories["web-runtime"][0].replacementImports = [
      "@hua-labs/ui/data",
    ];
    expect(() => buildUiAxCatalog(packageJson, nonAliasDeprecation)).toThrow(
      /deprecated route must be an alias/,
    );

    const misplacedRoot = clone(publicSubpaths);
    const root = misplacedRoot.categories["compat-root"].shift();
    misplacedRoot.categories["web-runtime"].push({
      ...root,
      routing: ["web"],
    });
    expect(() => buildUiAxCatalog(packageJson, misplacedRoot)).toThrow(
      /compat-root must preserve the explicit native route/,
    );

    const assetPeer = clone(publicSubpaths);
    assetPeer.categories.asset[0].allowedOptionalPeers = ["react-dom"];
    expect(() => buildUiAxCatalog(packageJson, assetPeer)).toThrow(
      /asset cannot declare optional peers/,
    );
  });
});
