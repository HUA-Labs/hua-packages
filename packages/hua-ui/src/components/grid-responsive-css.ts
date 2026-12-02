import { GRID_LAYOUT_POLICY, type GridBreakpoints } from "./grid-layout-policy";

export const GRID_RESPONSIVE_ATTR = "data-hua-grid-responsive";
export const GRID_CSS_RESPONSIVE_ATTR = "data-hua-grid-css-responsive";
export const GRID_POLICY_ATTR = "data-hua-grid-policy";

export function gridResponsiveCss(
  selector: string,
  basis: "viewport" | "container" = "viewport",
  breakpoints: GridBreakpoints = GRID_LAYOUT_POLICY.breakpoints,
) {
  const query = basis === "container" ? "@container" : "@media ";
  return `${selector} { grid-template-columns: repeat(1, minmax(0, 1fr)); }
${query}(min-width:${basis === "viewport" ? " " : ""}${breakpoints.medium}px) {
  ${selector} { grid-template-columns: repeat(var(--hua-ui-grid-medium-columns), minmax(0, 1fr)); }
}
${query}(min-width:${basis === "viewport" ? " " : ""}${breakpoints.large}px) {
  ${selector} { grid-template-columns: repeat(var(--hua-ui-grid-columns), minmax(0, 1fr)); }
}`;
}
