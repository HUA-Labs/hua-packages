import type { CSSProperties } from "react";
import type { StyleObject } from "@hua-labs/dot";

const SIDES = ["Top", "Right", "Bottom", "Left"] as const;
const SCALAR = /^([+-]?(?:\d*\.\d+|\d+)(?:e[+-]?\d+)?)(px|rem|em|%)?$/i;

/** Preserve CSS units; do not resolve utilities, configuration or opaque CSS. */
function spacingValues(value: unknown, family: "padding" | "margin" | "gap") {
  if (value == null || value === "") return [value, value, value, value];
  if (typeof value === "number") {
    if (!Number.isFinite(value) || (family !== "margin" && value < 0)) return;
    return [value, value, value, value];
  }
  if (typeof value !== "string") return;
  const parts = value.trim().split(/\s+/);
  if (parts.length > (family === "gap" ? 2 : 4)) return;
  for (const part of parts) {
    if (family === "margin" && part === "auto") continue;
    if (family === "gap" && part === "normal") continue;
    const match = SCALAR.exec(part);
    if (!match) return;
    const number = Number(match[1]);
    if (
      !Number.isFinite(number) ||
      (!match[2] && number !== 0) ||
      (family !== "margin" && number < 0)
    )
      return;
  }
  const [top, right = top, bottom = top, left = right] = parts;
  return [top, right, bottom, left];
}

/**
 * Keep supported spacing atomic across React style updates. Later
 * declarations, including explicit clears, own their corresponding sides.
 * Other properties and opaque/unsupported shorthand values pass through.
 */
export function mergeWebStyles(
  ...sources: (CSSProperties | StyleObject | undefined)[]
): CSSProperties {
  // Preserve standalone gap's public object shape. Expand it only when an
  // axis declaration would otherwise overlap React's shorthand updates.
  const atomicGap = sources.some(
    (source) =>
      source &&
      (Object.prototype.hasOwnProperty.call(source, "rowGap") ||
        Object.prototype.hasOwnProperty.call(source, "columnGap")),
  );
  const result: Record<string, unknown> = {};
  for (const source of sources) {
    if (!source) continue;
    for (const [key, value] of Object.entries(source)) {
      if (key === "gap" && atomicGap) {
        const values = spacingValues(value, "gap");
        if (values) {
          delete result.gap;
          [result.rowGap, result.columnGap] = values;
          continue;
        }
        delete result.rowGap;
        delete result.columnGap;
      }
      if (key === "padding" || key === "margin") {
        const values = spacingValues(value, key);
        if (values) {
          delete result[key];
          SIDES.forEach((side, index) => {
            result[key + side] = values[index];
          });
          continue;
        }
        // An opaque whole override still owns the family. Do not retain old
        // virtual side keys that React would skip when that override leaves.
        for (const side of SIDES) delete result[key + side];
      }
      result[key] = value;
    }
  }
  return result as CSSProperties;
}
