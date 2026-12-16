import type { IRLayout } from "./ir";

// Only stacks with a known forward axis and intrinsic, non-wrapping children.
// Keep unsupported layouts on their existing host rather than approximating them.
export function stackAlignment(layout?: IRLayout) {
  if (
    !layout ||
    layout.wrap ||
    layout.reverse ||
    (layout.display && layout.display !== "flex") ||
    (!layout.direction && layout.display !== "flex")
  )
    return;

  const row = layout.direction !== "column";
  const main = layout.justifyContent ?? "flex-start";
  const cross = layout.alignItems ?? "flex-start";
  const simple = ["flex-start", "center", "flex-end"];
  if (
    !simple.includes(cross) ||
    ![...simple, "space-between", "space-around", "space-evenly"].includes(main)
  )
    return;

  return {
    row,
    main,
    cross,
    gap: (row ? layout.columnGap : layout.rowGap) ?? layout.gap ?? 0,
  };
}
