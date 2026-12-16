import { afterEach, expect, it, vi } from "vitest";
import { getIconsaxResolver, registerIconsaxResolver } from "../icon-providers";

afterEach(() => {
  registerIconsaxResolver(null);
  vi.resetModules();
});

it("keeps an absent icon out of the Essential cache", async () => {
  const e = await import("../../iconsax");
  for (const name of ["DefinitelyAbsent", "Import2", "__proto__"]) {
    expect(e.isIconsaxIconCached(name)).toBe(false);
    expect(e.getIconsaxIconSync(name)).toBeNull();
    expect(await e.loadIconsaxIcon(name)).toBeNull();
  }
});

it.each(["EX", "XE"])(
  "retains both variants across isolated entries %s",
  async (order) => {
    // The packed entries have separate module scopes but share the provider registry.
    const first = order === "EX" ? await import("../../iconsax") : undefined;
    vi.resetModules();
    const x = await import("../../iconsax-extended");
    const full = getIconsaxResolver();
    vi.resetModules();
    const e = first ?? (await import("../../iconsax"));
    expect(getIconsaxResolver()).toBe(full);
    for (const name of [
      "Import2",
      "Flash",
      "TextalignLeft",
      "TextUnderline",
      "Box",
    ]) {
      for (const variant of ["line", "bold"] as const) {
        const expected =
          variant === "line"
            ? x.getIconsaxIcon(name)
            : x.getIconsaxBoldIcon(name);
        expect(expected).toBeTruthy();
        expect(getIconsaxResolver()?.(name, variant)).toBe(expected);
        expect(e.getIconsaxIconSync(name, variant)).toBe(expected);
      }
      expect(e.isIconsaxIconCached(name)).toBe(true);
      expect(await e.loadIconsaxIcon(name)).toBe(x.getIconsaxIcon(name));
    }
    registerIconsaxResolver(null);
    expect(e.isIconsaxIconCached("Import2")).toBe(false);
    registerIconsaxResolver(full);
    expect(e.isIconsaxIconCached("Import2")).toBe(true);
  },
);

it("does not replace or probe a caller resolver during auto-registration", async () => {
  const custom = vi.fn(() => null);
  registerIconsaxResolver(custom);
  const e = await import("../../iconsax");
  await import("../../iconsax-extended");
  expect(getIconsaxResolver()).toBe(custom);
  expect(e.isIconsaxIconCached("DefinitelyAbsent")).toBe(false);
  expect(custom).not.toHaveBeenCalled();
  registerIconsaxResolver(null);
  vi.resetModules();
  await import("../../iconsax");
  expect(getIconsaxResolver()?.("Home2")).toBeTruthy();
  expect(getIconsaxResolver()?.("Import2")).toBeNull();
});
