import { describe, expect, it } from "vitest";
import { compileDotWebStyles } from "../web-styles";

describe("compiler-owned inline gap projection", () => {
  const source = "grid gap-4 sm:gap-y-6 md:gap-[var(--pair)] hover:gap-x-10";
  it("projects finalized declarations in the actual selector/media order without changing CSS", () => {
    const options = { variantMode: "style-map-inline" as const };
    const ordinary = compileDotWebStyles(source, options);
    const projected = compileDotWebStyles(source, {
      ...options,
      projectInlineGap: true,
    });
    expect(projected.css).toBe(ordinary.css);
    expect(projected.className).toBe(ordinary.className);
    expect(ordinary.inlineGapRules).toBeUndefined();
    expect(
      projected.inlineGapRules?.map((r) => [r.media, r.declarations]),
    ).toEqual([
      [["(min-width: 640px)"], [["row-gap", "24px"]]],
      [["(min-width: 768px)"], [["gap", "var(--pair)"]]],
      [[], [["column-gap", "40px"]]],
    ]);
    for (const r of projected.inlineGapRules!)
      expect(projected.css).toContain(r.selector);
    expect(projected.inlineGapRules?.[2].selector).toContain(
      ":hover:not([data-dot-disabled])",
    );
  });
  it("projects derived space axes and leaves unrelated conditions empty", () => {
    const options = {
      variantMode: "style-map-inline" as const,
      projectInlineGap: true,
    };
    expect(
      compileDotWebStyles("space-y-4 hover:opacity-50", options).inlineGapRules,
    ).toEqual([]);
    expect(
      compileDotWebStyles("md:space-x-4", options).inlineGapRules?.[0]
        .declarations,
    ).toEqual([["column-gap", "16px"]]);
  });
  it("uses the same web variable namespace as the emitted declaration", () => {
    const result = compileDotWebStyles("md:gap-[var(--dot-c-space)]", {
      variantMode: "style-map-inline",
      projectInlineGap: true,
    });
    const value = result.inlineGapRules![0].declarations[0][1];
    expect(value).toBe("var(--dot-c-dot-space)");
    expect(result.css).toContain(`gap: ${value}`);
  });
  it("retains repeated cached projection without leaking it into ordinary results", () => {
    const opts = {
      variantMode: "style-map-inline" as const,
      projectInlineGap: true,
    };
    const first = compileDotWebStyles(source, opts);
    expect(compileDotWebStyles(source, opts)).toEqual(first);
    expect(
      compileDotWebStyles(source, { variantMode: "style-map-inline" })
        .inlineGapRules,
    ).toBeUndefined();
  });
});
