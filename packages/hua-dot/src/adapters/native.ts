import type { StyleObject } from "../types";
import type {
  RNStyleObject,
  RNTransformEntry,
  AdaptNativeOptions,
} from "./native-types";
import {
  splitShadowLayers,
  toNumericValue,
  parseShadowLayers,
  transformNumber,
  absoluteBoxEdges,
  opacityNumber,
  absoluteRadiusCorners,
  absoluteCornerRadius,
  absoluteGapAxes,
  stripImportant,
} from "./shared";
import type { ParsedShadowLayer } from "./shared";

// Re-export types for consumers importing from this module
export type { AdaptNativeOptions } from "./native-types";

// ---------------------------------------------------------------------------
// Property classification sets
// ---------------------------------------------------------------------------

/** Properties to silently drop (unsupported in RN) */
const SKIP_PROPS = new Set([
  // Internal dot markers (child-combinator divide — class mode only)
  "__dot_divideY",
  "__dot_divideX",
  "__dot_divideYReverse",
  "__dot_divideXReverse",
  "animation",
  "animationName",
  "animationDuration",
  "animationTimingFunction",
  "animationDelay",
  "animationIterationCount",
  "animationFillMode",
  "transitionProperty",
  "transitionDuration",
  "transitionTimingFunction",
  "transitionDelay",
  "transition",
  "backdropFilter",
  "WebkitBackdropFilter",
  "cursor",
  "outline",
  "outlineWidth",
  "outlineStyle",
  "outlineColor",
  "outlineOffset",
  "gridTemplateColumns",
  "gridTemplateRows",
  "gridAutoFlow",
  "gridAutoColumns",
  "gridAutoRows",
  "gridColumn",
  "gridRow",
  "gridColumnStart",
  "gridColumnEnd",
  "gridRowStart",
  "gridRowEnd",
  "insetInlineStart",
  "insetInlineEnd",
  "userSelect",
  "resize",
  "whiteSpace",
  "textOverflow",
  "WebkitBoxOrient",
  "clip",
  "visibility",
  "filter",
  "mixBlendMode",
  // Wave 2: web-only properties
  "float",
  "clear",
  "isolation",
  "tableLayout",
  "borderCollapse",
  "borderSpacing",
  "captionSide",
  "listStyleType",
  "listStylePosition",
  "scrollBehavior",
  "scrollMarginTop",
  "scrollMarginRight",
  "scrollMarginBottom",
  "scrollMarginLeft",
  "scrollPaddingTop",
  "scrollPaddingRight",
  "scrollPaddingBottom",
  "scrollPaddingLeft",
  "willChange",
  "touchAction",
  "textIndent",
  "textDecorationThickness",
  "textUnderlineOffset",
  "placeContent",
  "placeItems",
  "placeSelf",
  "objectPosition",
  "overflowWrap",
  "wordBreak",
  "backgroundImage",
  // Phase 0: web-only properties
  "backgroundClip",
  "WebkitBackgroundClip",
  "WebkitFontSmoothing",
  "MozOsxFontSmoothing",
  "fontVariantNumeric",
  "overflowX",
  "overflowY",
]);

/** Properties whose px/number values should be converted to plain numbers */
const NUMERIC_PROPS = new Set([
  "padding",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "paddingHorizontal",
  "paddingVertical",
  "margin",
  "marginTop",
  "marginRight",
  "marginBottom",
  "marginLeft",
  "marginHorizontal",
  "marginVertical",
  "gap",
  "rowGap",
  "columnGap",
  "width",
  "height",
  "minWidth",
  "minHeight",
  "maxWidth",
  "maxHeight",
  "borderRadius",
  "borderTopLeftRadius",
  "borderTopRightRadius",
  "borderBottomLeftRadius",
  "borderBottomRightRadius",
  "borderWidth",
  "borderTopWidth",
  "borderRightWidth",
  "borderBottomWidth",
  "borderLeftWidth",
  "top",
  "right",
  "bottom",
  "left",
  "fontSize",
  "letterSpacing",
  "lineHeight",
  "flexBasis",
]);

/** Properties that should be parseFloat'd */
const FLOAT_PROPS = new Set(["flexGrow", "flexShrink"]);

/** Properties that should be parseInt'd */
const INT_PROPS = new Set(["zIndex", "order"]);

/** Properties that pass through unchanged */
const PASSTHROUGH_PROPS = new Set([
  "color",
  "backgroundColor",
  "borderColor",
  "borderTopColor",
  "borderRightColor",
  "borderBottomColor",
  "borderLeftColor",
  "borderStyle",
  "flexDirection",
  "flexWrap",
  "alignItems",
  "alignSelf",
  "alignContent",
  "justifyContent",
  "textAlign",
  "textDecorationLine",
  "textDecorationColor",
  "textDecorationStyle",
  "textTransform",
  "position",
  "fontWeight",
  "fontFamily",
  "fontStyle",
  "overflow",
  "overflowX",
  "overflowY",
  "pointerEvents",
  "textTransform",
  "backfaceVisibility",
  "textAlignVertical",
]);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Convert a CSS value string to a numeric value for RN.
 * Delegates to shared toNumericValue — kept as re-export for API compatibility.
 */
export const toNumeric = toNumericValue;

/**
 * Parse a CSS transform string into an RN transform array.
 *
 * `'rotate(45deg) scale(1.1) translateX(16px)'`
 * → `[{ rotate: '45deg' }, { scale: 1.1 }, { translateX: 16 }]`
 */
export function parseTransformString(
  str: string,
  remBase = 16,
): RNTransformEntry[] {
  const result: RNTransformEntry[] = [];
  const re = /(\w+)\(([^)]+)\)/g;
  let match;

  while ((match = re.exec(str)) !== null) {
    const fn = match[1];
    const raw = match[2].trim();

    if (fn.startsWith("rotate") || fn.startsWith("skew")) {
      const degrees = transformNumber(raw, "angle", remBase);
      if (degrees !== undefined) {
        // Preserve ordinary RN degree/radian strings; normalize other CSS units.
        result.push({
          [fn]: /[0-9](?:deg|rad)$/.test(raw) ? raw : `${degrees}deg`,
        });
      }
    } else if (fn.startsWith("scale")) {
      const scale = transformNumber(raw, "scale", remBase);
      if (scale !== undefined) result.push({ [fn]: scale });
    } else if (fn.startsWith("translate")) {
      const length = transformNumber(raw, "length", remBase);
      if (length !== undefined) {
        result.push({ [fn]: length });
      } else if (
        raw.endsWith("%") &&
        transformNumber(raw, "scale", remBase) !== undefined
      ) {
        // Keep the existing RN percentage representation; device support is caller-owned.
        result.push({ [fn]: raw });
      }
    } else {
      // Unknown transform function — pass through
      const num = parseFloat(raw);
      result.push({ [fn]: isNaN(num) ? raw : num });
    }
  }

  return result;
}

/**
 * Parse a CSS box-shadow string into RN shadow properties.
 * Uses only the first layer (RN doesn't support multi-layer shadows).
 *
 * Delegates parsing to shared parseShadowLayers, then converts to RN format.
 */
/** Warnings emitted during shadow conversion for reporting */
export interface ShadowWarnings {
  droppedInset: boolean;
  droppedLayers: number;
  droppedSpread: boolean;
}

export function parseBoxShadow(
  str: string,
  warnFn?: (prop: string, reason: string) => void,
  remBase = 16,
): Record<string, string | number | { width: number; height: number }> {
  if (!str || str === "none") return {};

  const rawLayers = splitShadowLayers(str);
  // Use shared parser
  const layers: ParsedShadowLayer[] = parseShadowLayers(str, remBase);

  const hasInset = layers.some((l) => l.inset);
  const nonInset = layers
    .map((layer, index) => ({ layer, raw: rawLayers[index] ?? "" }))
    .filter(({ layer }) => !layer.inset);
  // RN cannot represent Tailwind ring layers because they are spread-only
  // or zero-geometry shadows. When a ring is prepended before a real shadow,
  // keep the first renderable shadow layer instead of losing the whole shadow.
  const isNonRenderableShadow = (layer: ParsedShadowLayer) =>
    layer.offsetX === 0 && layer.offsetY === 0 && layer.blur === 0;
  const first = nonInset.find(({ layer }) => !isNonRenderableShadow(layer));
  if (!first) {
    // All layers were inset, spread-only, or zero-geometry — nothing RN can render.
    if (warnFn && hasInset)
      warnFn("boxShadow", "inset shadows unsupported on RN");
    if (warnFn && nonInset.some(({ layer }) => isNonRenderableShadow(layer))) {
      warnFn("boxShadow:spread", "spread-only shadows unsupported on RN");
    }
    return {};
  }

  if (first.raw.includes("var(")) {
    if (warnFn) {
      warnFn("boxShadow", "CSS variable shadow color unsupported on RN");
    }
    return {};
  }

  // Dev warnings for approximation details
  if (warnFn) {
    if (hasInset) warnFn("boxShadow:inset", "inset shadows dropped on RN");
    if (nonInset.length > 1)
      warnFn(
        "boxShadow:multi",
        `${nonInset.length} layers → 1 (RN single-layer)`,
      );
    if (nonInset.some(({ layer }) => isNonRenderableShadow(layer)))
      warnFn("boxShadow:spread", "spread-only shadows dropped on RN");
    else if (first.layer.spread !== 0)
      warnFn("boxShadow:spread", "spread radius ignored on RN");
  }

  // Elevation approximation for Android (Material Design heuristic)
  // blur contributes most (depth perception), offset adds subtle lift
  const elevation = Math.min(
    Math.round(first.layer.blur * 0.5 + Math.abs(first.layer.offsetY) * 0.5),
    24,
  );

  return {
    shadowColor: first.layer.color,
    shadowOffset: { width: first.layer.offsetX, height: first.layer.offsetY },
    shadowOpacity: first.layer.opacity,
    shadowRadius: first.layer.blur / 2,
    elevation,
  };
}

// ---------------------------------------------------------------------------
// Dev warnings for dropped properties
// ---------------------------------------------------------------------------

/** Set of property names already warned about (session-scoped dedup) */
const _warnedProps = new Set<string>();

/** Reset warning dedup set — for testing only */
export function _resetNativeWarnings(): void {
  _warnedProps.clear();
}

function warnOnce(prop: string, reason?: string): void {
  if (_warnedProps.has(prop)) return;
  _warnedProps.add(prop);
  const suffix = reason ? ` (${reason})` : "";
  console.warn(`[dot/native] Dropped: "${prop}"${suffix}`);
}

// ---------------------------------------------------------------------------
// Main adapter
// ---------------------------------------------------------------------------

/**
 * Convert a web CSS style object into a React Native StyleSheet-compatible object.
 *
 * This is a pure post-processing function — no side effects, no Dimensions API.
 * Unsupported properties are silently dropped (with optional dev warnings).
 */
export function adaptNative(
  webStyle: StyleObject,
  options?: AdaptNativeOptions,
): RNStyleObject {
  const remBase = options?.remBase ?? 16;
  const warn = options?.warnDropped === true;
  const result: RNStyleObject = {};

  for (const [key, rawValue] of Object.entries(webStyle)) {
    // Strip !important — not meaningful in RN
    const value = stripImportant(rawValue);

    // Skip unsupported
    if (SKIP_PROPS.has(key)) {
      if (warn) warnOnce(key);
      continue;
    }

    // Skip CSS custom property declarations (e.g. --tw-enter-opacity) — not supported in RN
    if (key.startsWith("--")) {
      if (warn) warnOnce(key, "CSS custom property not supported in RN");
      continue;
    }

    // objectFit → RN resizeMode
    if (key === "objectFit") {
      const resizeModeMap: Record<string, string> = {
        contain: "contain",
        cover: "cover",
        fill: "stretch",
        none: "center",
        "scale-down": "contain",
      };
      const mapped = resizeModeMap[String(value)];
      if (mapped) result["resizeMode"] = mapped;
      continue;
    }

    // Display — only flex/none (skip -webkit-box from line-clamp)
    if (key === "display") {
      if (value === "flex" || value === "none") {
        result[key] = value;
      } else if (warn) {
        warnOnce(
          `display:${String(value)}`,
          `unsupported display value "${String(value)}"`,
        );
      }
      continue;
    }

    // WebkitLineClamp → RN numberOfLines
    if (key === "WebkitLineClamp") {
      const num =
        typeof value === "number" ? value : parseInt(String(value), 10);
      if (!isNaN(num) && num > 0) {
        result["numberOfLines"] = num;
      }
      continue;
    }

    // Transform — CSS string → RN array
    if (key === "transform") {
      const arr = parseTransformString(String(value), remBase);
      if (arr.length > 0) {
        result[key] = arr;
      }
      continue;
    }

    // Box shadow → RN shadow properties
    if (key === "boxShadow") {
      const shadow = parseBoxShadow(
        String(value),
        warn ? warnOnce : undefined,
        remBase,
      );
      for (const [sk, sv] of Object.entries(shadow)) {
        result[sk] = sv as RNStyleObject[string];
      }
      continue;
    }

    // Skip CSS variable values — not supported in React Native.
    // boxShadow is handled above because mixed ring+shadow values can contain
    // an unsupported var(...) ring layer while still preserving a later real
    // shadow layer.
    if (typeof value === "string" && value.includes("var(")) {
      if (warn)
        warnOnce(key, `CSS variable value "${value}" not supported in RN`);
      continue;
    }

    // Multi-value box spacing cannot be reduced to its first numeric prefix.
    if (
      (key === "padding" || key === "margin") &&
      typeof value === "string" &&
      /\s/.test(value.trim())
    ) {
      const edges = absoluteBoxEdges(value, remBase);
      if (edges) {
        result[`${key}Top`] = edges.top;
        result[`${key}Right`] = edges.right;
        result[`${key}Bottom`] = edges.bottom;
        result[`${key}Left`] = edges.left;
      } else if (warn) warnOnce(key, "Unresolved spacing shorthand");
      continue;
    }

    // A compound gap carries distinct row/column axes, not a numeric prefix.
    if (key === "gap" && /\s/.test(String(value).trim())) {
      const axes = absoluteGapAxes(String(value), remBase);
      if (axes) Object.assign(result, axes);
      else if (warn) warnOnce(key, "Unresolved gap shorthand");
      continue;
    }

    // Flex shorthand
    if (key === "flex") {
      const sv = String(value).trim();
      const keywords: Record<string, string> = {
        none: "0 0 auto",
        auto: "1 1 auto",
        initial: "0 1 auto",
      };
      const keyword = sv.toLowerCase();
      const parts = (
        Object.prototype.hasOwnProperty.call(keywords, keyword)
          ? keywords[keyword]
          : sv
      ).split(/\s+/);
      if (parts.length > 1) {
        // RN numeric flex cannot retain CSS shrink and basis members.
        const number = /^[+]?(?:\d*\.\d+|\d+)(?:e[+-]?\d+)?$/i;
        const grow = Number(parts[0]);
        const shrink = Number(parts[1]);
        const basisText = parts[2] ?? "";
        const basisNumber = transformNumber(basisText, "length", remBase);
        const basis =
          basisText.toLowerCase() === "auto"
            ? "auto"
            : basisText.endsWith("%") &&
                number.test(basisText.slice(0, -1)) &&
                Number.isFinite(Number(basisText.slice(0, -1)))
              ? basisText
              : basisNumber;
        if (
          parts.length === 3 &&
          number.test(parts[0]) &&
          number.test(parts[1]) &&
          Number.isFinite(grow) &&
          Number.isFinite(shrink) &&
          basis !== undefined &&
          (typeof basis !== "number" || basis >= 0)
        ) {
          result.flexGrow = grow;
          result.flexShrink = shrink;
          result.flexBasis = basis;
        } else if (warn) warnOnce(key, "Unresolved flex shorthand");
        continue;
      }
      // Preserve the existing direct one-number native shorthand.
      const num = parseFloat(sv);
      result.flex = isNaN(num) ? 0 : num;
      continue;
    }

    // Multi-value radius shorthand is circular per corner; corner pairs are ellipses.
    if (
      /^border(?:TopLeft|TopRight|BottomLeft|BottomRight)?Radius$/.test(key) &&
      /[\s/]/.test(String(value).trim())
    ) {
      if (key !== "borderRadius") {
        const radius = absoluteCornerRadius(String(value), remBase);
        if (radius !== undefined) result[key] = radius;
        else if (warn) warnOnce(key, "unsupported elliptical radius");
        continue;
      }
      const corners = absoluteRadiusCorners(String(value), remBase);
      if (corners) {
        result.borderTopLeftRadius = corners.topLeft;
        result.borderTopRightRadius = corners.topRight;
        result.borderBottomRightRadius = corners.bottomRight;
        result.borderBottomLeftRadius = corners.bottomLeft;
      } else if (warn) warnOnce(key, "unsupported compound radius");
      continue;
    }

    // Numeric conversion (px → number)
    if (NUMERIC_PROPS.has(key)) {
      // lineHeight: unitless multiplier → absolute px (RN requires absolute values)
      if (key === "lineHeight") {
        const strVal = String(value).trim();
        const num = parseFloat(strVal);
        const percentageFactor = strVal.endsWith("%")
          ? transformNumber(strVal, "scale", remBase)
          : undefined;
        // CSS numbers and percentages use the effective font-size context.
        // Multiply unitless leading by fontSize or the configured fallback.
        if (
          percentageFactor !== undefined ||
          (!isNaN(num) &&
            /^[+-]?(?:\d*\.\d+|\d+)(?:e[+-]?\d+)?$/i.test(strVal) &&
            !strVal.endsWith("px") &&
            !strVal.endsWith("em") &&
            !strVal.endsWith("rem"))
        ) {
          const convertedFontSize =
            webStyle.fontSize === undefined
              ? remBase
              : toNumeric(stripImportant(webStyle.fontSize), remBase);
          const fontSize =
            typeof convertedFontSize === "number" &&
            Number.isFinite(convertedFontSize)
              ? convertedFontSize
              : remBase;
          result[key] =
            Math.round((percentageFactor ?? num) * fontSize * 100) / 100;
          continue;
        }
      }
      const converted = toNumeric(value, remBase);
      if (converted !== undefined) {
        result[key] = converted;
      }
      continue;
    }

    // Opacity is a CSS number or percentage, not a generic float prefix.
    if (key === "opacity") {
      const num = opacityNumber(value);
      if (num !== undefined) result.opacity = num;
      else if (warn) warnOnce(key, `unsupported opacity "${String(value)}"`);
      continue;
    }

    // Float conversion
    if (FLOAT_PROPS.has(key)) {
      const num = typeof value === "number" ? value : parseFloat(String(value));
      if (!isNaN(num)) {
        result[key] = num;
      }
      continue;
    }

    // Integer conversion
    if (INT_PROPS.has(key)) {
      const num =
        typeof value === "number" ? value : parseInt(String(value), 10);
      if (!isNaN(num)) {
        result[key] = num;
      }
      continue;
    }

    // Passthrough
    if (PASSTHROUGH_PROPS.has(key)) {
      result[key] = value;
      continue;
    }

    // Unknown property — pass through as-is (forward compatibility)
    result[key] = value;
  }

  return result;
}
