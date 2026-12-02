export const UI_AX_CATALOG_SCHEMA_VERSION = "ui-ax-catalog.v1" as const;
export const UI_AX_CATALOG_SOURCE_PACKAGE = "@hua-labs/ui" as const;

export const UI_PUBLIC_SUBPATH_CATEGORIES = [
  "compat-root",
  "runtime-neutral",
  "web-runtime",
  "native-runtime",
  "asset",
  "compatibility-alias",
] as const;

export type UiPublicSubpathCategory =
  (typeof UI_PUBLIC_SUBPATH_CATEGORIES)[number];
export type UiPublicSubpathRouting = "web" | "native" | "server" | "asset";

export interface UiAxCatalogEntry {
  readonly id: string;
  readonly label: string;
  readonly category: UiPublicSubpathCategory;
  readonly description: string;
  readonly targets: readonly UiPublicSubpathRouting[];
  readonly support: Readonly<
    Partial<
      Record<
        UiPublicSubpathRouting,
        Readonly<{ target: UiPublicSubpathRouting; level: "direct" }>
      >
    >
  >;
  readonly canonicalImport: string;
  readonly routing: readonly UiPublicSubpathRouting[];
  readonly deprecated: boolean;
  readonly replacementImports?: readonly string[];
  readonly allowedOptionalPeers?: readonly string[];
  readonly reactNativeCanonicalImport?: string;
}

export interface UiAxCatalog {
  readonly schemaVersion: typeof UI_AX_CATALOG_SCHEMA_VERSION;
  readonly sourcePackage: typeof UI_AX_CATALOG_SOURCE_PACKAGE;
  readonly entries: readonly UiAxCatalogEntry[];
}

type UnknownRecord = Record<string, unknown>;

const EXPECTED_ROUTING = {
  "compat-root": ["web", "native"],
  "runtime-neutral": ["server"],
  "web-runtime": ["web"],
  "native-runtime": ["native"],
  asset: ["asset"],
  "compatibility-alias": ["web"],
} as const satisfies Readonly<
  Record<UiPublicSubpathCategory, readonly UiPublicSubpathRouting[]>
>;

const isPlainObject = (value: unknown): value is UnknownRecord =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value) &&
  Object.getPrototypeOf(value) === Object.prototype;

const asNonEmptyString = (value: unknown, field: string): string => {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    value.length > 240 ||
    value.trim() !== value
  ) {
    throw new Error(`${field} must be a non-empty stable string`);
  }
  return value;
};

const asUniqueStrings = (
  value: unknown,
  field: string,
  { allowEmpty = true }: { allowEmpty?: boolean } = {},
): string[] => {
  if (
    !Array.isArray(value) ||
    (!allowEmpty && value.length === 0) ||
    value.some(
      (item) =>
        typeof item !== "string" ||
        item.length === 0 ||
        item.length > 160 ||
        item.trim() !== item,
    ) ||
    new Set(value).size !== value.length
  ) {
    throw new Error(`${field} must be a unique bounded string array`);
  }
  return [...value];
};

const isDeclaredPeerSpecifier = (
  specifier: string,
  peerDependencies: ReadonlySet<string>,
): boolean =>
  [...peerDependencies].some(
    (peer) => specifier === peer || specifier.startsWith(`${peer}/`),
  );

const freezeDeep = <T>(value: T): T => {
  if (Array.isArray(value)) {
    for (const item of value) freezeDeep(item);
    return Object.freeze(value) as T;
  }
  if (isPlainObject(value)) {
    for (const item of Object.values(value)) freezeDeep(item);
    return Object.freeze(value) as T;
  }
  return value;
};

export function buildUiAxCatalog(
  packageManifest: unknown,
  semanticManifest: unknown,
  profile: "workspace" | "public" = "workspace",
): UiAxCatalog {
  if (!isPlainObject(packageManifest)) {
    throw new Error("package manifest must be a plain object");
  }
  if (packageManifest.name !== UI_AX_CATALOG_SOURCE_PACKAGE) {
    throw new Error("package manifest name does not match @hua-labs/ui");
  }
  if (!isPlainObject(packageManifest.exports)) {
    throw new Error("package manifest exports must be a plain object");
  }
  if (!isPlainObject(semanticManifest)) {
    throw new Error("public-subpaths manifest must be a plain object");
  }
  if (
    semanticManifest.schemaVersion !== 1 ||
    semanticManifest.package !== packageManifest.name ||
    !isPlainObject(semanticManifest.categories)
  ) {
    throw new Error("public-subpaths manifest header is invalid");
  }

  const actualCategories = Object.keys(semanticManifest.categories).sort();
  const expectedCategories = [...UI_PUBLIC_SUBPATH_CATEGORIES].sort();
  if (JSON.stringify(actualCategories) !== JSON.stringify(expectedCategories)) {
    throw new Error("public-subpaths semantic categories are invalid");
  }

  const packageExports = new Set(Object.keys(packageManifest.exports));
  const peerDependencies = isPlainObject(packageManifest.peerDependencies)
    ? new Set(Object.keys(packageManifest.peerDependencies))
    : new Set<string>();
  const classified = new Map<string, UiPublicSubpathCategory>();
  const entries: UiAxCatalogEntry[] = [];

  for (const category of UI_PUBLIC_SUBPATH_CATEGORIES) {
    const records = semanticManifest.categories[category];
    if (!Array.isArray(records)) {
      throw new Error(`semantic category ${category} must be an array`);
    }

    for (const [index, value] of records.entries()) {
      const location = `${category}[${index}]`;
      if (!isPlainObject(value)) {
        throw new Error(`${location} must be a plain object`);
      }

      const exportPath = asNonEmptyString(value.export, `${location}.export`);
      if (classified.has(exportPath)) {
        throw new Error(`${exportPath} is categorized more than once`);
      }
      classified.set(exportPath, category);
      if (!packageExports.has(exportPath)) {
        throw new Error(`${exportPath} is categorized but not exported`);
      }

      const canonicalImport = asNonEmptyString(
        value.canonicalImport,
        `${exportPath}.canonicalImport`,
      );
      const expectedCanonicalImport =
        exportPath === "."
          ? UI_AX_CATALOG_SOURCE_PACKAGE
          : `${UI_AX_CATALOG_SOURCE_PACKAGE}/${exportPath.slice(2)}`;
      if (canonicalImport !== expectedCanonicalImport) {
        throw new Error(`${exportPath} has a non-canonical import`);
      }

      const description = asNonEmptyString(
        value.description,
        `${exportPath} description`,
      );
      const routing = asUniqueStrings(value.routing, `${exportPath}.routing`, {
        allowEmpty: false,
      }) as UiPublicSubpathRouting[];
      if (
        JSON.stringify(routing) !== JSON.stringify(EXPECTED_ROUTING[category])
      ) {
        throw new Error(`${exportPath} has invalid ${category} routing`);
      }
      if (typeof value.deprecated !== "boolean") {
        throw new Error(`${exportPath}.deprecated must be boolean`);
      }

      if (category === "asset" && value.allowedOptionalPeers !== undefined) {
        throw new Error(`${exportPath} asset cannot declare optional peers`);
      }
      const allowedOptionalPeers =
        category === "asset"
          ? undefined
          : asUniqueStrings(
              value.allowedOptionalPeers,
              `${exportPath}.allowedOptionalPeers`,
            );
      if (
        allowedOptionalPeers?.some(
          (specifier) => !isDeclaredPeerSpecifier(specifier, peerDependencies),
        )
      ) {
        throw new Error(
          `${exportPath}.allowedOptionalPeers must name declared peer families`,
        );
      }
      const replacementImports =
        value.replacementImports === undefined
          ? undefined
          : asUniqueStrings(
              value.replacementImports,
              `${exportPath}.replacementImports`,
              { allowEmpty: false },
            );
      if (value.deprecated === true && replacementImports === undefined) {
        throw new Error(`${exportPath} deprecated route requires replacements`);
      }
      if (value.deprecated === true && category !== "compatibility-alias") {
        throw new Error(`${exportPath} deprecated route must be an alias`);
      }
      if (value.deprecated === false && replacementImports !== undefined) {
        throw new Error(
          `${exportPath} non-deprecated route cannot declare replacements`,
        );
      }

      const reactNativeCanonicalImport =
        value.reactNativeCanonicalImport === undefined
          ? undefined
          : asNonEmptyString(
              value.reactNativeCanonicalImport,
              `${exportPath}.reactNativeCanonicalImport`,
            );
      if (
        reactNativeCanonicalImport !== undefined &&
        (exportPath !== "." ||
          reactNativeCanonicalImport !==
            `${UI_AX_CATALOG_SOURCE_PACKAGE}/native`)
      ) {
        throw new Error(
          `${exportPath} has an invalid React Native canonical import`,
        );
      }

      const support = Object.fromEntries(
        routing.map((target) => [target, { target, level: "direct" as const }]),
      ) as UiAxCatalogEntry["support"];
      entries.push({
        id: exportPath,
        label: canonicalImport,
        category,
        description,
        targets: routing,
        support,
        canonicalImport,
        routing,
        deprecated: value.deprecated,
        ...(replacementImports ? { replacementImports } : {}),
        ...(allowedOptionalPeers ? { allowedOptionalPeers } : {}),
        ...(reactNativeCanonicalImport ? { reactNativeCanonicalImport } : {}),
      });
    }
  }

  for (const exportPath of packageExports) {
    if (!classified.has(exportPath)) {
      throw new Error(`${exportPath} is exported but uncategorized`);
    }
  }

  const rootEntries = entries.filter(
    (entry) => entry.category === "compat-root",
  );
  if (
    rootEntries.length !== 1 ||
    rootEntries[0]?.id !== "." ||
    rootEntries[0]?.reactNativeCanonicalImport !==
      `${UI_AX_CATALOG_SOURCE_PACKAGE}/native`
  ) {
    throw new Error("compat-root must preserve the explicit native route");
  }
  const nativeEntries = entries.filter(
    (entry) => entry.category === "native-runtime",
  );
  if (nativeEntries.length !== 1 || nativeEntries[0]?.id !== "./native") {
    throw new Error("native-runtime must contain only ./native");
  }
  const axEntry = entries.find((entry) => entry.id === "./ax");
  if (
    (profile === "workspace" || axEntry) &&
    axEntry?.category !== "runtime-neutral"
  ) {
    throw new Error("./ax must remain runtime-neutral");
  }

  const entriesByCanonicalImport = new Map(
    entries.map((entry) => [entry.canonicalImport, entry]),
  );
  for (const entry of entries) {
    if (!entry.replacementImports) continue;
    if (entry.replacementImports.length > 8) {
      throw new Error(`${entry.id} declares too many replacement imports`);
    }
    for (const replacementImport of entry.replacementImports) {
      const replacement = entriesByCanonicalImport.get(replacementImport);
      if (
        !replacement ||
        replacement === entry ||
        replacement.deprecated === true
      ) {
        throw new Error(
          `${entry.id} replacement must name a distinct current canonical import`,
        );
      }
    }
  }

  entries.sort((left, right) => left.id.localeCompare(right.id));
  return freezeDeep({
    schemaVersion: UI_AX_CATALOG_SCHEMA_VERSION,
    sourcePackage: UI_AX_CATALOG_SOURCE_PACKAGE,
    entries,
  });
}
