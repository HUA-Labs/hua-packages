import { createDotConfig, clearDotCache } from "@hua-labs/dot";
import { renderToStaticMarkup } from "react-dom/server";
import { it, expect } from "vitest";
import {
  SkeletonText,
  SkeletonTable,
  SkeletonCard,
  SkeletonAvatar,
  SkeletonImage,
  SkeletonUserProfile,
  SkeletonList,
} from "../Skeleton";

// Use a separate module instance because dotVariants caches resolved sizes.
it("keeps composite line sizes fixed while text and gap follow Dot spacing", () => {
  try {
    createDotConfig({ theme: { spacing: { "4": "28px" } } });
    expect(renderToStaticMarkup(<SkeletonText />)).toContain("height:28px");
    for (const Composite of [
      SkeletonTable,
      SkeletonCard,
      SkeletonAvatar,
      SkeletonImage,
      SkeletonUserProfile,
      SkeletonList,
    ]) {
      const html = renderToStaticMarkup(<Composite />);
      expect(html).toContain("height:16px");
      expect(html).not.toContain("height:28px");
      expect(html).not.toContain(' style="');
    }
    expect(renderToStaticMarkup(<SkeletonTable />)).toContain("gap:28px");
  } finally {
    createDotConfig();
    clearDotCache();
  }
});
