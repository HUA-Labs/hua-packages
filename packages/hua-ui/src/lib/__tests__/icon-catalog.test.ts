import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, expectTypeOf, it } from "vitest";
import * as LucideIcons from "lucide-react";
import { ESSENTIAL_ICONSAX_ICONS } from "../../components/icons/essential";
import { ICONSAX_ICONS } from "../../components/icons";
import { ESSENTIAL_ICONSAX_BOLD_ICONS } from "../../components/icons-bold/essential";
import { ICONSAX_BOLD_ICONS } from "../../components/icons-bold";
import {
  ICON_ALIAS_MAP,
  ICON_CATALOG,
  ICON_CATALOG_BY_ID,
  ICON_CATALOG_IDS,
  ICON_NAMES,
  LEGACY_PROJECT_ICON_NAMES,
  assertValidIconAliasGraph,
  assertValidIconCatalogDefinition,
  getIconCatalogEntry,
  getIconProviderBinding,
  getIconProviderComponent,
  resolveIconCatalogName,
  type IconCatalogRecord,
} from "../icon-catalog";
import { isValidIconName, type AllIconName } from "../icon-names";
import { PROJECT_ICONS } from "../icon-providers";
import { icons } from "../icons";

describe("icon catalog SSOT", () => {
  it("rejects generated declaration drift from the runtime catalog", async () => {
    const source = await readFile(
      resolve(process.cwd(), "src/lib/icon-catalog.ts"),
      "utf8",
    );
    const generatedValues = (section: string): string[] => {
      const match = source.match(
        new RegExp(
          `/\\* ${section}:generated:start \\*/([\\s\\S]*?)/\\* ${section}:generated:end \\*/`,
        ),
      );
      expect(match, `${section} generated declaration section`).not.toBeNull();
      return [...match![1].matchAll(/"([^"]+)"/g)].map((entry) => entry[1]);
    };

    expect(generatedValues("icon-catalog-id")).toEqual(ICON_CATALOG_IDS);
    expect(generatedValues("icon-catalog-alias")).toEqual(
      Object.keys(ICON_ALIAS_MAP),
    );
    expect(generatedValues("icon-catalog-legacy")).toEqual(
      LEGACY_PROJECT_ICON_NAMES,
    );
  });

  it("mechanically preserves the legacy surface and derives one canonical inventory", () => {
    expect(LEGACY_PROJECT_ICON_NAMES).toHaveLength(125);
    expect(new Set(LEGACY_PROJECT_ICON_NAMES).size).toBe(125);
    expect(ICON_CATALOG).toHaveLength(135);
    expect(ICON_CATALOG_IDS).toHaveLength(135);
    expect(new Set(ICON_CATALOG_IDS).size).toBe(135);
    expect(Object.keys(ICON_ALIAS_MAP)).toHaveLength(179);
    expect(ICON_NAMES).toHaveLength(314);
    expect(Object.keys(PROJECT_ICONS)).toEqual(LEGACY_PROJECT_ICON_NAMES);

    for (const spelling of LEGACY_PROJECT_ICON_NAMES) {
      expect(resolveIconCatalogName(spelling)).not.toBeNull();
    }

    expect(resolveIconCatalogName("monitor")).toBe("monitor");
    expect(resolveIconCatalogName("remove")).toBe("remove");
    expect(resolveIconCatalogName("close")).toBe("close");
    expect(resolveIconCatalogName("pencil")).toBe("pencil");
    expect(ICON_ALIAS_MAP).not.toHaveProperty("monitor");
    expect(ICON_ALIAS_MAP).not.toHaveProperty("remove");
    expect(ICON_ALIAS_MAP).not.toHaveProperty("close");
    expect(ICON_ALIAS_MAP).not.toHaveProperty("pencil");
  });

  it.each([
    {
      id: "mapPin",
      phosphor: "MapPin",
      lucide: "MapPin",
      iconsax: null,
      requestedIconsax: "Location",
      iconsaxTier: "unsupported",
    },
    {
      id: "alignLeft",
      phosphor: "TextAlignLeft",
      lucide: "AlignLeft",
      iconsax: "TextalignLeft",
      requestedIconsax: "TextalignLeft",
      iconsaxTier: "full",
    },
    {
      id: "underline",
      phosphor: "TextUnderline",
      lucide: "Underline",
      iconsax: "TextUnderline",
      requestedIconsax: "TextUnderline",
      iconsaxTier: "full",
    },
  ] as const)(
    "binds the M751 consumer literal $id without aliases or PROJECT drift",
    ({ id, phosphor, lucide, iconsax, requestedIconsax, iconsaxTier }) => {
      expect(resolveIconCatalogName(id)).toBe(id);
      expect(isValidIconName(id)).toBe(true);
      expect(getIconCatalogEntry(id)).toMatchObject({
        id,
        aliases: [],
        projectSpellings: [],
        providers: {
          phosphor: {
            component: phosphor,
            tier: "default",
            capabilities: ["weights"],
          },
          lucide: {
            component: lucide,
            tier: "optional",
            capabilities: ["line", "stroke-width"],
          },
          iconsax: {
            component: iconsax,
            requestedComponent: requestedIconsax,
            tier: iconsaxTier,
            capabilities: iconsaxTier === "full" ? ["line", "bold"] : [],
          },
        },
      });
      expect(
        icons[id as keyof typeof icons],
        `${id} must have an executable static Phosphor component`,
      ).toBeTruthy();
      expect(ICON_ALIAS_MAP).not.toHaveProperty(id);
    },
  );

  it("is frozen, deterministic, and JSON round-trip safe", () => {
    expect(Object.isFrozen(ICON_CATALOG)).toBe(true);
    expect(Object.isFrozen(ICON_CATALOG[0])).toBe(true);
    expect(Object.isFrozen(ICON_CATALOG[0].providers)).toBe(true);
    expect(Object.isFrozen(ICON_CATALOG[0].aliases)).toBe(true);
    expect(Object.getPrototypeOf(ICON_ALIAS_MAP)).toBeNull();
    expect(Object.getPrototypeOf(ICON_CATALOG_BY_ID)).toBeNull();
    expect(Object.getPrototypeOf(icons)).toBeNull();

    const first = JSON.stringify(ICON_CATALOG);
    const second = JSON.stringify(JSON.parse(first));
    expect(second).toBe(first);
    expect(new Set(ICON_NAMES).size).toBe(ICON_NAMES.length);
  });

  it("derives the complete static Phosphor projection", () => {
    expect(Object.keys(icons)).toEqual(ICON_CATALOG_IDS);
    for (const id of ICON_CATALOG_IDS) {
      expect(icons[id]).toBeTruthy();
      expect(getIconProviderBinding(id, "phosphor")).toMatchObject({
        tier: "default",
        capabilities: ["weights"],
      });
    }

    expect(icons.layoutDashboard).toBeTruthy();
    expect(icons.play).toBeTruthy();
    expect(icons.github).toBeTruthy();
    expect(icons.moreVertical).toBeTruthy();
  });

  it("binds every optional provider to a verified component or explicit unsupported tier", () => {
    for (const record of ICON_CATALOG) {
      const lucide = record.providers.lucide;
      if (lucide.tier === "optional") {
        expect(lucide.component).not.toBeNull();
        expect(lucide.capabilities).toEqual(["line", "stroke-width"]);
        expect(
          LucideIcons[lucide.component as keyof typeof LucideIcons],
        ).toBeTruthy();
      } else {
        expect(lucide).toMatchObject({
          component: null,
          tier: "unsupported",
          capabilities: [],
        });
      }

      const iconsax = record.providers.iconsax;
      expect(iconsax.capabilities).not.toContain("stroke-width");
      if (iconsax.tier === "essential") {
        expect(ESSENTIAL_ICONSAX_ICONS).toHaveProperty(iconsax.component!);
        expect(ESSENTIAL_ICONSAX_BOLD_ICONS).toHaveProperty(iconsax.component!);
      } else if (iconsax.tier === "full") {
        expect(ICONSAX_ICONS).toHaveProperty(iconsax.component!);
        expect(ICONSAX_BOLD_ICONS).toHaveProperty(iconsax.component!);
      } else {
        expect(iconsax).toMatchObject({
          component: null,
          tier: "unsupported",
          capabilities: [],
        });
      }
    }
  });

  it.each(["upload", "bell", "rocket"] as const)(
    "records missing Iconsax vendor component for %s as explicit unsupported",
    (id) => {
      expect(getIconCatalogEntry(id)?.providers.iconsax).toMatchObject({
        component: null,
        requestedComponent:
          id === "upload" ? "Upload" : id === "bell" ? "Bell" : "Rocket",
        tier: "unsupported",
        capabilities: [],
      });
    },
  );

  it("uses corrected exact Phosphor vendor names", () => {
    expect(getIconProviderBinding("messageSquare", "phosphor")?.component).toBe(
      "Chat",
    );
    expect(getIconProviderBinding("chrome", "phosphor")?.component).toBe(
      "GoogleChromeLogo",
    );
    expect(getIconProviderBinding("inbox", "phosphor")?.component).toBe("Tray");
  });

  it("rejects collisions, cycles, missing targets, duplicates, and invalid vendor names", () => {
    expect(() => assertValidIconAliasGraph(["home"], { home: "home" })).toThrow(
      /collides with canonical id/,
    );
    expect(() =>
      assertValidIconAliasGraph(["home"], { back: "next", next: "back" }),
    ).toThrow(/cycle/);
    expect(() =>
      assertValidIconAliasGraph(["home"], { back: "missing" }),
    ).toThrow(/missing target/);

    const duplicate = structuredClone(ICON_CATALOG) as IconCatalogRecord[];
    duplicate.push(structuredClone(duplicate[0]));
    expect(() => assertValidIconCatalogDefinition(duplicate)).toThrow(
      /duplicate canonical id/,
    );

    const invalidVendor = structuredClone(ICON_CATALOG) as unknown as Array<{
      id: string;
      aliases: string[];
      projectSpellings: string[];
      providers: Record<
        "phosphor" | "lucide" | "iconsax",
        {
          component: string | null;
          requestedComponent?: string | null;
          tier: "default" | "optional" | "essential" | "full" | "unsupported";
          capabilities: Array<"weights" | "line" | "bold">;
        }
      >;
    }>;
    invalidVendor[0].providers.phosphor.component = "not-a-vendor-name";
    expect(() => assertValidIconCatalogDefinition(invalidVendor)).toThrow(
      /valid vendor name/,
    );

    const missingLucideStrokeCapability = structuredClone(
      ICON_CATALOG,
    ) as IconCatalogRecord[];
    const supportedLucide = missingLucideStrokeCapability.find(
      (record) => record.providers.lucide.component !== null,
    );
    expect(supportedLucide).toBeDefined();
    (
      supportedLucide!.providers.lucide as {
        capabilities: Array<"line" | "stroke-width">;
      }
    ).capabilities = ["line"];
    expect(() =>
      assertValidIconCatalogDefinition(missingLucideStrokeCapability),
    ).toThrow(/optional line or unsupported binding/);

    const canonicalAsAlias = structuredClone(
      ICON_CATALOG,
    ) as IconCatalogRecord[];
    const arrowLeft = canonicalAsAlias.find(
      (record) => record.id === "arrowLeft",
    );
    expect(arrowLeft).toBeDefined();
    (arrowLeft!.aliases as string[]).push("alignLeft");
    expect(() => assertValidIconCatalogDefinition(canonicalAsAlias)).toThrow(
      /collides with canonical id/,
    );

    const incompleteFullIconsax = structuredClone(
      ICON_CATALOG,
    ) as IconCatalogRecord[];
    const fullIconsax = incompleteFullIconsax.find(
      (record) => record.providers.iconsax.tier === "full",
    );
    expect(fullIconsax).toBeDefined();
    (
      fullIconsax!.providers.iconsax as {
        capabilities: Array<"line" | "bold">;
      }
    ).capabilities = ["line"];
    expect(() =>
      assertValidIconCatalogDefinition(incompleteFullIconsax),
    ).toThrow(/line and bold capabilities/);
  });

  it.each([
    ["ArrowUpRight", "ArrowUpRight", "ArrowUpRight", "ArrowUpRight"],
    ["Cube", "Cube", "Box", "Box"],
    ["Function", "Function", "SquareFunction", null],
    ["PushPin", "PushPin", "Pin", null],
    ["Tag", "Tag", "Tag", "Tag"],
    ["FilePdf", "FilePdf", null, null],
    ["bookmark", "Bookmark", "Bookmark", "Bookmark2"],
    ["calendar", "Calendar", "Calendar", "Calendar"],
    ["clock", "Clock", "Clock", "Clock"],
    ["fileText", "FileText", "FileText", "DocumentText"],
    ["download", "Download", "Download", "Import2"],
    ["zap", "Lightning", "Zap", "Flash"],
    ["github", "GithubLogo", "Github", null],
  ] as const)(
    "binds %s without guessing vendor names",
    (name, phosphor, lucide, iconsax) => {
      const binding = getIconCatalogEntry(name)?.providers;
      expect(binding?.phosphor.component).toBe(phosphor);
      expect(binding?.lucide.component).toBe(lucide);
      expect(binding?.iconsax.component).toBe(iconsax);
    },
  );

  it("does not accept runtime-absent manually guessed names", () => {
    expect(isValidIconName("layout-dashboard")).toBe(true);
    expect(isValidIconName("circle")).toBe(true);
    expect(isValidIconName("heartCircle")).toBe(false);
    expect(isValidIconName("arrowUpRight")).toBe(true);
    expect(isValidIconName("nonexistent-icon")).toBe(false);
  });

  it.each(["constructor", "toString", "hasOwnProperty", "__proto__"])(
    "rejects inherited object key %s across every catalog lookup",
    (name) => {
      expect(resolveIconCatalogName(name)).toBeNull();
      expect(getIconCatalogEntry(name)).toBeNull();
      expect(getIconProviderBinding(name, "phosphor")).toBeNull();
      expect(getIconProviderComponent(name, "phosphor")).toBeNull();
      expect(isValidIconName(name)).toBe(false);
    },
  );

  it.each(["ArrowLeft", "arrow_left", "ARROW-LEFT", "Heart"])(
    "normalizes %s without unsafely narrowing the unchanged spelling",
    (name) => {
      expect(resolveIconCatalogName(name)).not.toBeNull();
      expect(isValidIconName(name)).toBe(false);
    },
  );

  it("keeps the public guard as an exact AllIconName type predicate", () => {
    const candidate: string = "arrow-left";
    if (!isValidIconName(candidate)) {
      throw new Error("exact catalog alias should pass the type guard");
    }
    expectTypeOf(candidate).toEqualTypeOf<AllIconName>();
  });
});
