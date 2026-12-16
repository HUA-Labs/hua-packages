/**
 * Shared helpers for native and flutter adapters.
 *
 * Extracted from native.ts and flutter.ts to eliminate duplication.
 */
import { normalizeCodegenRgb } from "../codegen/color";
import type { StyleObject } from "../types";

/** Remove CSS priority metadata before converting either a value or its context. */
export function stripImportant(value: string | number): string | number {
  return typeof value === "string"
    ? value.replace(/\s*!important\s*$/, "")
    : value;
}

/** The composed Web declarations for a single-line ellipsis. */
export function hasSingleLineEllipsis(style: StyleObject): boolean {
  return (
    stripImportant(style.overflow) === "hidden" &&
    stripImportant(style.textOverflow) === "ellipsis" &&
    stripImportant(style.whiteSpace) === "nowrap"
  );
}

// ---------------------------------------------------------------------------
// Unit conversion
// ---------------------------------------------------------------------------

/** Scalar transform conversion shared with codegen; angles are returned in degrees. */
export function transformNumber(
  raw: string,
  kind: "angle" | "scale" | "length",
  remBase: number,
): number | undefined {
  const match = /^([+-]?(?:\d*\.\d+|\d+)(?:e[+-]?\d+)?)([a-z%]*)$/i.exec(raw);
  if (!match) return undefined;
  const value = Number(match[1]);
  const unit = match[2].toLowerCase();
  let converted: number | undefined;
  if (kind === "angle") {
    if (unit === "" || unit === "deg") converted = value;
    else if (unit === "rad") converted = (value * 180) / Math.PI;
    else if (unit === "grad") converted = value * 0.9;
    else if (unit === "turn") converted = value * 360;
  } else if (kind === "scale") {
    if (unit === "") converted = value;
    else if (unit === "%") converted = value / 100;
  } else {
    if (unit === "" || unit === "px") converted = value;
    else if (unit === "rem" || unit === "em") converted = value * remBase;
    // Percent/viewport/expression lengths need caller geometry; never use
    // their numeric prefix as an absolute native offset.
  }
  return converted !== undefined && Number.isFinite(converted)
    ? converted
    : undefined;
}

// em leading scales with the current font, while rem uses the root size.
export function lineHeightFactor(raw: string): number | undefined {
  const value = raw.trim();
  if (/rem$/i.test(value)) return undefined;
  return /em$/i.test(value)
    ? transformNumber(value, "length", 1)
    : transformNumber(value, "scale", 1);
}

/** Expand a two-to-four-value absolute padding/margin shorthand. */
export function absoluteBoxEdges(value: string, remBase = 16) {
  const parts = value.trim().split(/\s+/);
  if (parts.length < 2 || parts.length > 4) return undefined;
  const values = parts.map((part) => transformNumber(part, "length", remBase));
  if (!values.every((value): value is number => value !== undefined))
    return undefined;
  const [top, right, bottom = top, left = right] = values;
  return { top, right, bottom, left };
}

/** Compare converted absolute lengths without a fixed-pixel tolerance. */
export function absoluteNumbersEqual(a: number, b: number): boolean {
  return (
    a === b ||
    Math.abs(a - b) <= Number.EPSILON * 4 * Math.max(Math.abs(a), Math.abs(b))
  );
}

/** Expand circular corner radii; ellipse axes and geometry-dependent values are unsupported. */
export function absoluteRadiusCorners(value: string, remBase = 16) {
  const axes = value.split("/");
  if (axes.length > 2) return undefined;
  const expand = (axis: string) => {
    const scalar = transformNumber(axis.trim(), "length", remBase);
    return scalar === undefined
      ? absoluteBoxEdges(axis, remBase)
      : { top: scalar, right: scalar, bottom: scalar, left: scalar };
  };
  const edges = expand(axes[0]);
  const vertical = axes.length === 2 ? expand(axes[1]) : edges;
  if (!edges || !vertical) return undefined;
  if (
    Object.entries(edges).some(
      ([side, radius]) =>
        radius < 0 ||
        !absoluteNumbersEqual(radius, vertical[side as keyof typeof vertical]),
    )
  )
    return undefined;
  return {
    topLeft: edges.top,
    topRight: edges.right,
    bottomRight: edges.bottom,
    bottomLeft: edges.left,
  };
}

/** A two-axis corner fits a scalar target only when both absolute radii agree. */
export function absoluteCornerRadius(value: string, remBase = 16) {
  const parts = value.trim().split(/\s+/);
  if (parts.length !== 2) return undefined;
  const [x, y] = parts.map((part) => transformNumber(part, "length", remBase));
  return x !== undefined &&
    y !== undefined &&
    x >= 0 &&
    absoluteNumbersEqual(x, y)
    ? x
    : undefined;
}

/** Concrete CSS opacity number/percentage, clamped like the computed web value. */
export function opacityNumber(raw: string | number): number | undefined {
  const value = transformNumber(String(raw).trim(), "scale", 16);
  return value === undefined ? undefined : Math.min(1, Math.max(0, value));
}

/** Expand two absolute gap values into row and column axes. */
export function absoluteGapAxes(value: string, remBase = 16) {
  const parts = value.trim().split(/\s+/);
  if (parts.length !== 2) return undefined;
  const [rowGap, columnGap] = parts.map((part) =>
    transformNumber(part, "length", remBase),
  );
  if (
    rowGap === undefined ||
    columnGap === undefined ||
    rowGap < 0 ||
    columnGap < 0
  )
    return undefined;
  return { rowGap, columnGap };
}

/** Parent spacing, in CSS row then column order. Never convert a relative
 * percentage or a partially parsed length to an absolute host distance. */
export function absoluteGaps(
  style: StyleObject,
  remBase: number,
  dropped?: string[],
) {
  const axes: { rowGap?: number; columnGap?: number } = {};
  const keys = Object.keys(style).filter(
    (k) => k === "gap" || k === "rowGap" || k === "columnGap",
  );
  const priority = (k: string) =>
    Number(String(style[k]).endsWith("!important"));
  for (const key of keys.sort((a, b) => priority(a) - priority(b))) {
    // A winning declaration supersedes the earlier distance even when
    // the host cannot represent its unit.
    if (key !== "columnGap") delete axes.rowGap;
    if (key !== "rowGap") delete axes.columnGap;
    const value = String(stripImportant(style[key])).trim();
    if (key === "gap" && /\s/.test(value)) {
      const pair = absoluteGapAxes(value, remBase);
      if (pair) Object.assign(axes, pair);
      else dropped?.push(key);
      continue;
    }
    const n = transformNumber(value, "length", remBase);
    if (n === undefined || n < 0) {
      dropped?.push(key);
      continue;
    }
    if (key !== "columnGap") axes.rowGap = n;
    if (key !== "rowGap") axes.columnGap = n;
  }
  return axes;
}

/** Regex for relative/viewport CSS units */
const VIEWPORT_UNIT_RE =
  /^\d+(\.\d+)?(vh|vw|vmin|vmax|svh|dvh|lvh|svw|dvw|lvw)$/i;

/**
 * Convert a CSS value string to a numeric value.
 * Strips px, converts rem/em via remBase.
 *
 * - `'16px'`  → `16`
 * - `'1.5rem'` → `24`  (rem × remBase)
 * - `'2em'`   → `32`  (em × remBase)
 * - `'50%'`   → `'50%'` (preserved as string)
 * - `'auto'`  → `'auto'` (preserved)
 * - `'100vh'` → `undefined` (viewport units — skip)
 */
export function toNumericValue(
  value: string | number,
  remBase = 16,
): string | number | undefined {
  if (typeof value === "number")
    return Number.isFinite(value) ? value : undefined;
  const trimmed = value.trim();
  // CSS unit names are case-insensitive; preserve the original fallback value.
  const unitValue = trimmed.toLowerCase();

  // Viewport units — can't convert without Dimensions API
  if (
    unitValue.endsWith("vh") ||
    unitValue.endsWith("vw") ||
    unitValue.endsWith("dvh") ||
    unitValue.endsWith("dvw")
  ) {
    return undefined;
  }

  // Percentage — keep as string
  if (trimmed.endsWith("%")) return trimmed;

  // Keywords — keep as string
  if (trimmed === "auto" || trimmed === "none") return trimmed;

  // Keep opaque RN values, but never partially parse a recognized length.
  if (/px$|em$/i.test(trimmed)) return toAbsoluteNumber(trimmed, remBase);

  const num = Number(trimmed);
  if (String(num) === trimmed) return Number.isFinite(num) ? num : undefined;

  // Fallback — keep as is
  return trimmed;
}

/**
 * Parse a CSS value to a plain number (strip px, rem, em).
 * Returns undefined if the value is relative/viewport or non-numeric.
 * Used by Flutter adapter where only absolute numbers make sense.
 */
export function toAbsoluteNumber(
  value: string | number,
  remBase = 16,
): number | undefined {
  if (typeof value === "number")
    return Number.isFinite(value) ? value : undefined;
  return transformNumber(value.trim(), "length", remBase);
}

// ---------------------------------------------------------------------------
// Shadow parsing
// ---------------------------------------------------------------------------

/** Split shadow layers respecting parentheses (commas inside rgb() are not separators) */
export function splitShadowLayers(str: string): string[] {
  const layers: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < str.length; i++) {
    if (str[i] === "(") depth++;
    else if (str[i] === ")") depth--;
    else if (str[i] === "," && depth === 0) {
      layers.push(str.slice(start, i).trim());
      start = i + 1;
    }
  }
  layers.push(str.slice(start).trim());
  return layers;
}

/** Parsed RGB color result */
export interface ParsedColor {
  hex: string;
  opacity: number;
}

/** Parse rgb/rgba color string → { hex, opacity } */
export function parseRgbColor(str: string): ParsedColor {
  // Reuse the pure absolute-sRGB parser; unresolved colors keep the legacy fallback.
  return normalizeCodegenRgb(str) ?? { hex: "#000000", opacity: 1 };
}

/** Parsed shadow numeric values (platform-agnostic) */
export interface ParsedShadowLayer {
  offsetX: number;
  offsetY: number;
  blur: number;
  spread: number;
  color: string;
  opacity: number;
  inset: boolean;
}

/**
 * Parse a CSS box-shadow string into structured layers.
 * Each layer contains numeric values + color info — adapters do their own post-processing.
 */
export function parseShadowLayers(
  str: string,
  remBase = 16,
): ParsedShadowLayer[] {
  if (!str || str === "none") return [];

  const rawLayers = splitShadowLayers(str);
  const results: ParsedShadowLayer[] = [];

  for (const layer of rawLayers) {
    const trimmed = layer.replace(/ !important$/, "").trim();
    if (!trimmed) continue;

    // Color and inset may occur before or after the length group. Remove
    // complete members before parsing lengths so color channels never become offsets.
    // A hash starts a CSS color token even directly after a length (6px#123).
    // Named/function members still require their existing leading boundary.
    const colorMatch = trimmed.match(
      /(#[0-9a-f]{3,8}|(?:^|\s)(?:rgba?\([^)]+\)|transparent))(?=\s|$)/i,
    );
    let rest = colorMatch
      ? trimmed.replace(colorMatch[0], " ").trim()
      : trimmed;
    const insetMatch = rest.match(/(?:^|\s)inset(?=\s|$)/i);
    const inset = !!insetMatch;
    if (insetMatch) rest = rest.replace(insetMatch[0], " ").trim();

    let color = "#000000";
    let opacity = 1;
    const colorStr = colorMatch?.[1].trim();
    if (colorStr && /^rgba?\(/i.test(colorStr)) {
      const parsed = parseRgbColor(colorStr);
      color = parsed.hex;
      opacity = parsed.opacity;
    } else if (colorStr?.toLowerCase() === "transparent") {
      opacity = 0;
    } else if (colorStr) {
      color = colorStr;
    }

    const parts = rest.split(/\s+/).map((part) => {
      const value = parseFloat(part);
      // Match the adapters' fixed remBase convention; no font inheritance is available.
      return /(?:rem|em)$/i.test(part) ? value * remBase : value;
    });
    results.push({
      offsetX: parts[0] || 0,
      offsetY: parts[1] || 0,
      blur: parts[2] || 0,
      spread: parts[3] || 0,
      color,
      opacity,
      inset,
    });
  }

  return results;
}

// ---------------------------------------------------------------------------
// Viewport / percent / angle helpers
// ---------------------------------------------------------------------------

/** Check if a CSS value is a viewport unit (e.g. 100vh, 100vw) */
export function isViewportUnit(value: string | number): boolean {
  if (typeof value === "number") return false;
  return VIEWPORT_UNIT_RE.test(String(value).trim());
}

/** Check if a CSS value is a percentage fill value (e.g. 100%) */
export function isFullPercent(value: string | number): boolean {
  if (typeof value === "number") return false;
  return String(value).trim() === "100%";
}

/** Convert degrees to radians */
export function degToRad(deg: string | number): number {
  const d = typeof deg === "number" ? deg : parseFloat(String(deg));
  return (d * Math.PI) / 180;
}
