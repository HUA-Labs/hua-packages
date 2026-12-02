import type { StyleObject, DotConfig } from "../types";
import {
  BORDER_WIDTHS,
  BORDER_STYLES,
  BORDER_WIDTH_PROP_MAP,
  BORDER_RADIUS_PROP_MAP,
} from "../tokens/borders";
import { resolveColor } from "./color";
import { parseArbitrary } from "./utils";

/**
 * Resolve border tokens.
 *
 * Handles `border-` ambiguity: borderWidth > borderColor
 *
 * @example
 * resolveBorder('border', '', config)     → { borderWidth: '1px' }   (bare prefix)
 * resolveBorder('border', '2', config)    → { borderWidth: '2px' }
 * resolveBorder('border-t', '4', config)  → { borderTopWidth: '4px' }
 * resolveBorder('border', 'red-500', config) → { borderColor: '#ef4444' }
 */
export function resolveBorder(
  prefix: string,
  value: string,
  config: DotConfig,
): StyleObject {
  // Explicit arbitrary kind, local to border values (no parser/variant change).
  // Unannotated var() stays width-first for compatibility; variable names do
  // not establish whether the runtime value is a color or a length.
  const kind = value.startsWith("color-[")
    ? "color"
    : value.startsWith("width-[")
      ? "width"
      : undefined;
  if (kind) {
    const arbitrary = parseArbitrary(value.slice(kind.length + 1));
    const props = BORDER_WIDTH_PROP_MAP[prefix];
    if (arbitrary === undefined || !props) return {};
    return Object.fromEntries(
      props.map((prop) => [
        kind === "color" ? prop.replace(/Width$/, "Color") : prop,
        arbitrary,
      ]),
    );
  }
  // Arbitrary value: border-[3px], border-t-[2px], border-[#dadce0]
  const arbitrary = parseArbitrary(value);
  if (arbitrary !== undefined) {
    // Detect color values — route to borderColor instead of borderWidth
    // Applies to all border prefixes: border, border-t, border-x, etc.
    const strVal = String(arbitrary);
    if (
      strVal.startsWith("#") ||
      strVal.startsWith("rgb") ||
      strVal.startsWith("hsl")
    ) {
      const colorResult: StyleObject = { borderColor: arbitrary };
      // For directional prefixes, map to specific side colors
      if (prefix === "border-t") return { borderTopColor: arbitrary };
      if (prefix === "border-r") return { borderRightColor: arbitrary };
      if (prefix === "border-b") return { borderBottomColor: arbitrary };
      if (prefix === "border-l") return { borderLeftColor: arbitrary };
      if (prefix === "border-x")
        return { borderLeftColor: arbitrary, borderRightColor: arbitrary };
      if (prefix === "border-y")
        return { borderTopColor: arbitrary, borderBottomColor: arbitrary };
      return colorResult;
    }
    const widthProps = BORDER_WIDTH_PROP_MAP[prefix];
    if (widthProps) {
      const result: StyleObject = {};
      for (const prop of widthProps) {
        result[prop] = arbitrary;
      }
      return result;
    }
    return {};
  }

  // Directional border color property map
  const DIRECTIONAL_COLOR_PROP: Record<string, string[]> = {
    "border-t": ["borderTopColor"],
    "border-r": ["borderRightColor"],
    "border-b": ["borderBottomColor"],
    "border-l": ["borderLeftColor"],
    "border-x": ["borderLeftColor", "borderRightColor"],
    "border-y": ["borderTopColor", "borderBottomColor"],
  };

  // Border width (including bare prefix)
  const widthProps = BORDER_WIDTH_PROP_MAP[prefix];
  if (widthProps) {
    // Check width values first
    if (value in BORDER_WIDTHS) {
      const result: StyleObject = {};
      for (const prop of widthProps) {
        result[prop] = BORDER_WIDTHS[value as keyof typeof BORDER_WIDTHS];
      }
      return result;
    }

    // Color fallthrough for 'border' prefix — delegates to resolveColor for opacity support
    if (prefix === "border") {
      return resolveColor("border", value, config);
    }

    // Color fallthrough for directional prefixes (border-t, border-r, border-b, border-l, border-x, border-y)
    const colorProps = DIRECTIONAL_COLOR_PROP[prefix];
    if (colorProps) {
      // Try to resolve the value as a color using the generic 'border' resolver
      const colorResult = resolveColor("border", value, config);
      if (
        Object.keys(colorResult).length > 0 &&
        colorResult.borderColor !== undefined
      ) {
        const resolved: StyleObject = {};
        for (const prop of colorProps) {
          resolved[prop] = colorResult.borderColor as string;
        }
        return resolved;
      }
    }
  }

  return {};
}

/**
 * Resolve border-style tokens: border-solid → { borderStyle: 'solid' }
 */
export function resolveBorderStyle(value: string): StyleObject {
  if (BORDER_STYLES[value]) {
    return { borderStyle: BORDER_STYLES[value] };
  }
  return {};
}

/**
 * Resolve border-radius tokens.
 *
 * @example
 * resolveBorderRadius('rounded', '', config)     → { borderRadius: '4px' }   (bare prefix)
 * resolveBorderRadius('rounded', 'lg', config)   → { borderRadius: '8px' }
 * resolveBorderRadius('rounded-tl', 'lg', config) → { borderTopLeftRadius: '8px' }
 */
export function resolveBorderRadius(
  prefix: string,
  value: string,
  config: DotConfig,
): StyleObject {
  const props = BORDER_RADIUS_PROP_MAP[prefix];
  if (!props) return {};

  const cssValue = config.tokens.borderRadius[value];
  if (cssValue !== undefined) {
    const result: StyleObject = {};
    for (const prop of props) {
      result[prop] = cssValue;
    }
    return result;
  }

  return {};
}
