import type { CSSProperties } from "react";
import { mergeWebStyles } from "../merge-web-styles";

const BORDER_LONGHANDS = [
  "borderWidth",
  "borderStyle",
  "borderColor",
  "borderTopWidth",
  "borderTopStyle",
  "borderTopColor",
  "borderRightWidth",
  "borderRightStyle",
  "borderRightColor",
  "borderBottomWidth",
  "borderBottomStyle",
  "borderBottomColor",
  "borderLeftWidth",
  "borderLeftStyle",
  "borderLeftColor",
] as const;

/**
 * An explicit caller border owns prior physical border declarations. Omitting
 * those keys lets React apply them again when the caller shorthand is removed.
 * Radius stays independent. This does not parse or normalize caller CSS mixes.
 */
export function mergeCallerBorderStyle(
  prior: CSSProperties,
  caller?: CSSProperties,
): CSSProperties {
  if (!caller || !Object.prototype.hasOwnProperty.call(caller, "border"))
    return mergeWebStyles(prior, caller);
  const owned = { ...prior };
  for (const key of BORDER_LONGHANDS) delete owned[key];
  return mergeWebStyles(owned, caller);
}
