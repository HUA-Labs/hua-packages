import { describe, expect, it } from "vitest";
import * as LucideIcons from "lucide-react";

import { LUCIDE_ICON_NAMES, getLucideIconSync } from "../lucide";
import { ICON_CATALOG } from "../lib/icon-catalog";
import { getLucideResolver } from "../lib/icon-providers";

describe("@hua-labs/ui/lucide entry", () => {
  it("registers one shared resolver backed only by catalog-approved names", () => {
    const resolver = getLucideResolver();

    expect(resolver).toBeTypeOf("function");
    expect(resolver?.("Home")).toBe(LucideIcons.Home);
    expect(resolver?.("DefinitelyNotCatalogApproved")).toBeNull();
    expect(getLucideIconSync("Home")).toBe(LucideIcons.Home);
    expect(getLucideIconSync("DefinitelyNotCatalogApproved")).toBeNull();
  });

  it("derives its frozen component inventory from supported catalog bindings", () => {
    const expected = [
      ...new Set(
        ICON_CATALOG.flatMap((record) =>
          record.providers.lucide.component === null
            ? []
            : [record.providers.lucide.component],
        ),
      ),
    ].sort();

    expect(LUCIDE_ICON_NAMES).toEqual(expected);
    for (const name of expected) {
      expect(getLucideIconSync(name)).toBe(
        LucideIcons[name as keyof typeof LucideIcons],
      );
    }
    for (const name of ["Circle", "constructor", "__proto__", "toString"]) {
      expect(getLucideIconSync(name)).toBeNull();
    }
    expect(Object.isFrozen(LUCIDE_ICON_NAMES)).toBe(true);
  });
});
