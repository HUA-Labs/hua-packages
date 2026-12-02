import policy from "./grid-layout-policy.json";
export type GridColumns = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
export type GridBreakpoints = {
  readonly medium: number;
  readonly large: number;
};
export const GRID_LAYOUT_POLICY = policy;
/** Width is supplied by the selected viewport/container. No implicit global read. */
export function resolveGridColumns(
  cols: GridColumns,
  responsive: boolean,
  width: number,
  breakpoints: GridBreakpoints = policy.breakpoints,
): number {
  if (
    !Number.isInteger(cols) ||
    cols < 1 ||
    cols > policy.maxColumns ||
    typeof responsive !== "boolean" ||
    !Number.isFinite(width) ||
    width < 0 ||
    !Number.isFinite(breakpoints.medium) ||
    !Number.isFinite(breakpoints.large) ||
    breakpoints.medium <= 0 ||
    breakpoints.large <= breakpoints.medium
  )
    throw Error("HUA_GRID_LAYOUT_INVALID");
  return !responsive || cols === 1
    ? cols
    : width >= breakpoints.large
      ? cols
      : width >= breakpoints.medium
        ? Math.min(cols, policy.mediumMaxColumns)
        : 1;
}

export default { GRID_LAYOUT_POLICY, resolveGridColumns };
