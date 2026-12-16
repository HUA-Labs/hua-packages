import { isFlexKey, mergeFlex } from "./flex-child";
import { immutable, snapshot, configNamespace } from "./immutable";
import { _createClassRuntime } from "./adapters/class";
import type { DotFunction, DotMapFunction, DotOutput } from "./instance-types";
import type {
  StyleObject,
  RNStyleObject,
  DotUserConfig,
  DotConfig,
  DotOptions,
  DotTarget,
  DotStyleMap,
  DotState,
  DotAdapterOutput,
} from "./types";
import type { FlutterRecipe } from "./adapters/flutter-types";
import { parseStyleTokens } from "./style-tokens";
import { categorizeVariants } from "./variant-selection";
import { resolveToken } from "./resolver";
import { DotCache } from "./cache";
import { resolveConfig, setGlobalConfig } from "./config";
import { adaptNative } from "./adapters/native";
import { adaptFlutter } from "./adapters/flutter";
import { parseShadowLayers } from "./adapters/shared";
import { RING_PARTS, ringLayer as composeRing } from "./ring-parts";

/** Keys whose values accumulate (space-separated) instead of last-wins */
const ACCUMULATE_KEYS = new Set(["transform", "filter", "backdropFilter"]);

/** Internal layer keys that get merged into boxShadow */
const SHADOW_LAYER_KEYS = new Set(["__dot_shadowLayer", ...RING_PARTS]);

/** Internal gradient keys that get merged into backgroundImage */
const GRADIENT_KEYS = new Set([
  "__dot_gradientDirection",
  "__dot_gradientFrom",
  "__dot_gradientFromPos",
  "__dot_gradientVia",
  "__dot_gradientViaPos",
  "__dot_gradientTo",
  "__dot_gradientToPos",
]);

/**
 * Internal divide keys — class adapter turns these into child-combinator CSS.
 * Silently stripped in inline-style (web/native) mode.
 */
const DIVIDE_KEYS = new Set([
  "__dot_divideY",
  "__dot_divideX",
  "__dot_divideYReverse",
  "__dot_divideXReverse",
]);

/** Internal space-y/x markers for auto-flex injection */
const SPACE_KEYS = new Set(["__dot_spaceY", "__dot_spaceX"]);

/** All internal keys (shadow + gradient + divide + space) */
const INTERNAL_KEYS = new Set([
  ...SHADOW_LAYER_KEYS,
  ...GRADIENT_KEYS,
  ...DIVIDE_KEYS,
  ...SPACE_KEYS,
]);

/** Merge resolved styles, accumulating transform/filter/backdropFilter instead of overwriting */
function mergeStyle(
  target: StyleObject,
  source: StyleObject | undefined,
  accumulate = true,
): void {
  if (!source) return;
  for (const key of Object.keys(source)) {
    if (isFlexKey(key)) {
      mergeFlex(target, key, source[key]);
      continue;
    }
    // Reassigning a shorthand in place would leave an older axis after it.
    if (key === "gap" || key === "rowGap" || key === "columnGap") {
      const important = String(source[key]).endsWith("!important");
      if (!important && String(target[key]).endsWith("!important")) continue;
      if (key === "gap") {
        target.gap = source.gap;
        for (const axis of ["rowGap", "columnGap"]) {
          const previous = target[axis];
          delete target[axis];
          // Native consumers apply compound gaps in object order.
          if (!important && String(previous).endsWith("!important"))
            target[axis] = previous;
        }
        continue;
      } else if (!important && String(target.gap).endsWith("!important")) {
        continue;
      }
    }
    if (key === "padding" || key === "margin") {
      // A later physical shorthand replaces earlier side values as a whole.
      for (const side of ["Top", "Right", "Bottom", "Left"])
        delete target[key + side];
    }
    if (source[key] !== undefined) {
      if (key === "borderWidth" || key === "borderColor") {
        const suffix = key.slice("border".length);
        for (const side of ["Top", "Right", "Bottom", "Left"])
          delete target[`border${side}${suffix}`];
      } else if (key === "borderRadius") {
        for (const corner of [
          "TopLeft",
          "TopRight",
          "BottomRight",
          "BottomLeft",
        ])
          delete target[`border${corner}Radius`];
      }
    }
    if (accumulate && ACCUMULATE_KEYS.has(key) && target[key]) {
      const [previous, previousImportant] = stripImportant(target[key]);
      const [next, nextImportant] = stripImportant(source[key]);
      target[key] =
        `${previous} ${next}` +
        (previousImportant || nextImportant ? " !important" : "");
    } else {
      target[key] = source[key];
    }
  }
}

/** Strip trailing ' !important' from a value, return [cleanValue, hadImportant] */
function stripImportant(val: string | number): [string, boolean] {
  if (typeof val !== "string") return [String(val), false];
  if (val.endsWith(" !important")) {
    return [val.slice(0, -" !important".length), true];
  }
  return [val, false];
}

/** Finalize style: merge shadow layers into boxShadow, gradient into backgroundImage, remove internal keys,
 *  auto-inject flex layout for space-y/x when no explicit display is set */
function finalizeStyle(style: StyleObject): StyleObject {
  const ringLayer = composeRing(style);
  const shadowLayer = style.__dot_shadowLayer;
  const hasGradient =
    style.__dot_gradientDirection !== undefined ||
    style.__dot_gradientFrom !== undefined;
  const hasDivide =
    style.__dot_divideY !== undefined ||
    style.__dot_divideX !== undefined ||
    style.__dot_divideYReverse !== undefined ||
    style.__dot_divideXReverse !== undefined;
  const hasSpaceY = style.__dot_spaceY !== undefined;
  const hasSpaceX = style.__dot_spaceX !== undefined;

  // Fast path: no internal keys
  if (
    ringLayer === undefined &&
    shadowLayer === undefined &&
    !hasGradient &&
    !hasDivide &&
    !hasSpaceY &&
    !hasSpaceX
  )
    return style;

  const result: StyleObject = {};
  for (const [key, value] of Object.entries(style)) {
    if (!INTERNAL_KEYS.has(key)) {
      result[key] = value;
    }
  }

  // Shadow composition: ring before shadow (Tailwind convention)
  if (ringLayer !== undefined || shadowLayer !== undefined) {
    const layers: string[] = [];
    let anyImportant = false;

    if (ringLayer !== undefined) {
      const [clean, imp] = stripImportant(ringLayer);
      layers.push(clean);
      if (imp) anyImportant = true;
    }
    if (shadowLayer !== undefined) {
      const [clean, imp] = stripImportant(shadowLayer);
      if (clean !== "none" || ringLayer === undefined) layers.push(clean);
      if (imp) anyImportant = true;
    }

    result.boxShadow = layers.join(", ") + (anyImportant ? " !important" : "");
  }

  // Gradient composition: direction + from/via/to color stops → backgroundImage
  if (hasGradient) {
    const [direction, directionImportant] = stripImportant(
      style.__dot_gradientDirection ?? "to bottom",
    );
    const stops: string[] = [];
    let anyImportant = directionImportant;

    for (const name of ["From", "Via", "To"]) {
      const value = style[`__dot_gradient${name}`];
      if (value === undefined) continue;
      const [color, colorImportant] = stripImportant(value);
      const pos = style[`__dot_gradient${name}Pos`];
      const [position, positionImportant] = stripImportant(pos ?? "");
      if (colorImportant || positionImportant) anyImportant = true;
      stops.push(pos ? `${color} ${position}` : color);
    }

    if (stops.length > 0) {
      result.backgroundImage =
        `linear-gradient(${direction}, ${stops.join(", ")})` +
        (anyImportant ? " !important" : "");
    }
  }

  // Auto-inject flex layout for space-y / space-x when no explicit display is set.
  // space-y → flex-column (rowGap needs flex/grid), space-x → flex-row (default).
  // If the user already set display (flex, grid, inline-flex, etc.), we don't override.
  // If grid properties exist (gridTemplateColumns, gridAutoFlow, etc.), inject grid instead.
  if ((hasSpaceY || hasSpaceX) && result.display === undefined) {
    const hasGridProps = Object.keys(result).some(
      (k) =>
        k.startsWith("gridTemplate") ||
        k.startsWith("gridAuto") ||
        k === "gridGap",
    );
    if (hasGridProps) {
      result.display = "grid";
    } else {
      result.display = "flex";
      if (hasSpaceY && result.flexDirection === undefined) {
        result.flexDirection = "column";
      }
    }
  }

  return result;
}

/** Append !important to all values in a style object */
function applyImportant(style: StyleObject): StyleObject {
  const result: StyleObject = {};
  for (const [key, value] of Object.entries(style)) {
    result[key] =
      typeof value === "string" && !value.endsWith("!important")
        ? `${value} !important`
        : typeof value === "number"
          ? `${value} !important`
          : value;
  }
  return result;
}

import type { CapabilityLevel, DotCapabilityReport } from "./types";
import { getCapability } from "./capabilities";
/** Result of dotExplain() — resolved styles plus capability metadata */
export interface DotExplainResult {
  /** Resolved style object (same as dot() output) */
  styles: StyleObject | RNStyleObject | FlutterRecipe;
  /** Capability report for the target */
  report: DotCapabilityReport;
}

function createRuntime(initialConfig: DotConfig, publishConfig = false) {
  let currentConfig: DotConfig = initialConfig;
  let configVersion = 0;
  let cache = new DotCache(currentConfig.cacheSize);

  /**
   * Convert a utility string into a CSSProperties-compatible style object.
   *
   * Type narrowing: When `target` is a string literal ('native' | 'flutter'),
   * the return type is narrowed accordingly. Without an explicit target,
   * the return type is `StyleObject` (web).
   *
   * **Important:** If you change the global runtime via `createDotConfig({ runtime: 'native' })`,
   * the TypeScript type will still be `StyleObject` — use `@hua-labs/dot/native`
   * entry point instead for type-safe native usage.
   *
   * @example
   * dot('p-4 flex items-center bg-primary-500')
   * // → { padding: '16px', display: 'flex', alignItems: 'center', backgroundColor: '#3b82f6' }
   *
   * dot('bg-white dark:bg-gray-900', { dark: true })
   * // → { backgroundColor: '#111827' }
   *
   * dot('p-4 md:p-8 lg:p-12', { breakpoint: 'lg' })
   * // → { padding: '48px' }  (mobile-first cascade: base → md → lg)
   */
  function dot(
    input: string | undefined | null,
    options: DotOptions & { target: "web" },
  ): StyleObject;
  function dot(
    input: string | undefined | null,
    options: DotOptions & { target: "native" },
  ): RNStyleObject;
  function dot(
    input: string | undefined | null,
    options: DotOptions & { target: "flutter" },
  ): FlutterRecipe;
  function dot(
    input: string | undefined | null,
    options: DotOptions & { target: DotTarget },
  ): DotAdapterOutput;
  function dot(
    input: string | undefined | null,
    options?: DotOptions,
  ): StyleObject;
  function dot(
    input: string | undefined | null,
    options?: DotOptions,
  ): StyleObject | RNStyleObject | FlutterRecipe {
    if (!input || !input.trim()) return immutable({});

    const isDark = options?.dark === true;
    const activeBreakpoint = options?.breakpoint;
    const target: DotTarget = options?.target ?? currentConfig.runtime;
    const isNative = target === "native";
    const isFlutter = target === "flutter";
    const bpOrder = currentConfig.breakpointOrder;
    const activeBpIndex = activeBreakpoint
      ? bpOrder.indexOf(activeBreakpoint)
      : -1;

    // Layer 1: Full input cache hit (cache key encodes full context including target)
    const targetPrefix = isFlutter ? "\x02f" : isNative ? "\x02n" : "";
    const cacheKey = `${targetPrefix}${activeBreakpoint ?? ""}${isDark ? "\x01d" : ""}\x01${input}`;
    if (currentConfig.cache) {
      const cached = cache.getInput(cacheKey);
      if (cached) return cached;
    }

    // Parse input into tokens
    const tokens = parseStyleTokens(input, currentConfig);

    // Resolve each token into layered buckets
    const base: StyleObject = {};
    const bpLayers: Record<string, StyleObject> = {};
    const darkBase: StyleObject = {};
    const darkBpLayers: Record<string, StyleObject> = {};

    for (const token of tokens) {
      const { dark, breakpoint, state, unsupported } = categorizeVariants(
        token.variants,
        currentConfig.breakpointSet,
      );

      // Skip unsupported and state variants (dot() returns flat styles; use dotMap() for states)
      if (unsupported || state) continue;

      // Skip dark tokens in light mode
      if (dark && !isDark) continue;

      // Skip responsive tokens when no active breakpoint or below active
      if (breakpoint) {
        if (activeBpIndex === -1) continue;
        const tokenBpIndex = bpOrder.indexOf(breakpoint);
        if (tokenBpIndex === -1 || tokenBpIndex > activeBpIndex) continue;
      }

      // Strip variants and !important from raw for resolution
      let rawUtility = token.raw.includes(":")
        ? token.raw.slice(token.raw.lastIndexOf(":") + 1)
        : token.raw;
      if (rawUtility.startsWith("!")) rawUtility = rawUtility.slice(1);

      const resolveTarget = { ...token, variants: [], raw: rawUtility };

      // Resolve (with token cache)
      let resolved: StyleObject;
      const tokenCacheKey = resolveTarget.raw;
      if (currentConfig.cache) {
        const cachedToken = cache.getToken(tokenCacheKey);
        if (cachedToken) {
          resolved = cachedToken;
        } else {
          resolved = resolveToken(resolveTarget, currentConfig);
          cache.setToken(tokenCacheKey, resolved);
        }
      } else {
        resolved = resolveToken(resolveTarget, currentConfig);
      }

      // Apply !important if flagged
      if (token.important) {
        resolved = applyImportant(resolved);
      }

      // Route to the correct layer
      if (!dark && !breakpoint) {
        mergeStyle(base, resolved);
      } else if (!dark && breakpoint) {
        if (!bpLayers[breakpoint]) bpLayers[breakpoint] = {};
        mergeStyle(bpLayers[breakpoint], resolved);
      } else if (dark && !breakpoint) {
        mergeStyle(darkBase, resolved);
      } else {
        // dark + breakpoint
        if (!darkBpLayers[breakpoint!]) darkBpLayers[breakpoint!] = {};
        mergeStyle(darkBpLayers[breakpoint!], resolved);
      }
    }

    // Cascade merge: base → sm → md → lg → xl → 2xl → dark → dark:sm → ...
    const result: StyleObject = { ...base };

    if (activeBpIndex >= 0) {
      for (let i = 0; i <= activeBpIndex; i++) {
        const bp = bpOrder[i];
        if (bpLayers[bp]) mergeStyle(result, bpLayers[bp], false);
      }
    }

    if (isDark) {
      mergeStyle(result, darkBase, false);
      if (activeBpIndex >= 0) {
        for (let i = 0; i <= activeBpIndex; i++) {
          const bp = bpOrder[i];
          if (darkBpLayers[bp]) mergeStyle(result, darkBpLayers[bp], false);
        }
      }
    }

    // Finalize shadow layers → boxShadow
    const finalized = finalizeStyle(result);

    // Apply target adapter
    let finalResult: StyleObject | RNStyleObject | FlutterRecipe;
    if (isFlutter) {
      finalResult = adaptFlutter(finalized, { remBase: currentConfig.remBase });
    } else if (isNative) {
      finalResult = adaptNative(finalized, {
        remBase: currentConfig.remBase,
        warnDropped: currentConfig.warnUnknown,
      });
    } else {
      finalResult = finalized;
    }

    finalResult = immutable(finalResult) as typeof finalResult;

    // Layer 1: Cache the full result
    if (currentConfig.cache) {
      cache.setInput(cacheKey, finalResult as StyleObject);
    }

    return finalResult;
  }

  /**
   * Resolve a utility string and return both styles and a capability report.
   *
   * The report lists which utilities were dropped, approximated, or have
   * limited support on the target platform.
   *
   * @example
   * dotExplain('p-4 blur-md grid grid-cols-3', { target: 'native' })
   * // → {
   * //   styles: { padding: 16, ... },
   * //   report: {
   * //     _dropped: ['filter', 'gridTemplateColumns'],
   * //     _approximated: [],
   * //     _capabilities: { spacing: 'native', filter: 'unsupported', grid: 'unsupported' }
   * //   }
   * // }
   */
  function dotExplain(
    input: string | undefined | null,
    options?: DotOptions,
  ): DotExplainResult {
    const target: DotTarget = options?.target ?? currentConfig.runtime;

    if (!input || !input.trim() || target === "web") {
      const styles = dot(input, options);
      return { styles, report: {} };
    }

    // Resolve as web first to see all CSS properties before native drops them
    const webStyles = dot(input, { ...options, target: "web" }) as StyleObject;
    // Then resolve as native for final output
    const styles = dot(input, options);

    const dropped: string[] = [];
    const approximated: string[] = [];
    const capabilities: Record<string, CapabilityLevel> = {};

    // Detect class-mode-only tokens that produce no inline styles on ANY target.
    // These resolve to internal markers (__dot_divide*) which get stripped by finalizeStyle,
    // resulting in empty webStyles — so the property-level loop below can't detect them.
    const CLASS_MODE_ONLY_PATTERNS = /\bdivide-[xy](?:-\d+|-reverse|(?=\s|$))/;
    if (CLASS_MODE_ONLY_PATTERNS.test(input)) {
      dropped.push("divide-y/x (class-mode-only)");
      capabilities["divide-y/x"] = "unsupported";
    }

    for (const prop of Object.keys(webStyles)) {
      const propValue = String(webStyles[prop]);
      const nativeShadowRendered =
        target === "native" &&
        prop === "boxShadow" &&
        [
          "shadowColor",
          "shadowOffset",
          "shadowOpacity",
          "shadowRadius",
          "elevation",
        ].some((key) => Object.prototype.hasOwnProperty.call(styles, key));

      // CSS custom properties (--tw-*, --dot-*) are web-only
      if (prop.startsWith("--")) {
        dropped.push(prop);
        capabilities[prop] = "unsupported";
        continue;
      }

      // CSS variable values are unsupported on non-web targets
      // Uses includes() to catch wrapped forms like color-mix(in srgb, var(...) ...)
      if (propValue.includes("var(") && !nativeShadowRendered) {
        dropped.push(prop);
        capabilities[prop] = "unsupported";
        continue;
      }

      if (
        target === "native" &&
        prop === "boxShadow" &&
        !nativeShadowRendered
      ) {
        const shadowLayers = parseShadowLayers(propValue);
        if (shadowLayers.some((layer) => layer.inset)) {
          dropped.push(prop);
          capabilities[prop] = "unsupported";
          continue;
        }
      }

      const level = getCapability(prop, target, propValue);

      if (level === "unsupported") {
        dropped.push(prop);
      } else if (
        level === "approximate" &&
        (prop !== "boxShadow" || nativeShadowRendered)
      ) {
        approximated.push(prop);
      }

      if (level !== "native") {
        if (
          prop === "boxShadow" &&
          level === "approximate" &&
          !nativeShadowRendered
        ) {
          continue;
        }
        capabilities[prop] = level;
      }
    }

    const styleDropped = (styles as Record<string, unknown>)._dropped;
    if (Array.isArray(styleDropped)) {
      for (const prop of styleDropped) {
        if (typeof prop !== "string") continue;
        if (!dropped.includes(prop)) dropped.push(prop);
        if (!capabilities[prop]) {
          const level = getCapability(
            prop,
            target,
            String(webStyles[prop] ?? ""),
          );
          capabilities[prop] = level === "native" ? "unsupported" : level;
        }
      }
    }

    // Collect approximation details for shadow on native
    const details: Record<string, string[]> = {};
    const nativeShadowHasRenderedOutput =
      target === "native" &&
      [
        "shadowColor",
        "shadowOffset",
        "shadowOpacity",
        "shadowRadius",
        "elevation",
      ].some((key) => Object.prototype.hasOwnProperty.call(styles, key));
    if (
      target === "native" &&
      webStyles.boxShadow &&
      typeof webStyles.boxShadow === "string" &&
      (nativeShadowHasRenderedOutput || dropped.includes("boxShadow"))
    ) {
      const shadowStr = webStyles.boxShadow as string;
      if (shadowStr !== "none") {
        const layers = parseShadowLayers(shadowStr);
        const reasons: string[] = [];
        if (layers.some((l) => l.inset)) reasons.push("inset dropped");
        const nonInset = layers.filter((l) => !l.inset);
        if (nonInset.length > 1) reasons.push(`${nonInset.length} layers → 1`);
        if (nonInset.some((l) => l.spread !== 0))
          reasons.push("spread ignored");
        if (reasons.length > 0) details.boxShadow = reasons;
      }
    }

    const report: DotCapabilityReport = {};
    if (dropped.length > 0) report._dropped = dropped;
    if (approximated.length > 0) report._approximated = approximated;
    if (Object.keys(capabilities).length > 0)
      report._capabilities = capabilities;
    if (Object.keys(details).length > 0) report._details = details;

    return { styles, report };
  }

  /**
   * Create a custom dot configuration with token overrides.
   * Applies the config globally (module-level singleton).
   *
   * @example
   * createDotConfig({
   *   theme: {
   *     colors: { brand: { 500: '#6630E6' } },
   *     spacing: { '18': '72px' },
   *   },
   * });
   */
  function createDotConfig(userConfig?: DotUserConfig): DotConfig {
    currentConfig = resolveConfig(userConfig);
    configVersion += 1;
    if (publishConfig) setGlobalConfig(currentConfig);
    cache = new DotCache(currentConfig.cacheSize);
    return snapshot(currentConfig);
  }

  /**
   * Clear both input and token caches.
   * Useful when config changes or for memory management.
   */
  function clearDotCache(): void {
    cache.clear();
  }

  /**
   * Convert a utility string into a style map with base + state-variant styles.
   *
   * Unlike dot(), this function resolves hover:/focus:/active: variants
   * into separate style objects for the consumer to apply via event handlers.
   *
   * See `dot()` JSDoc for type narrowing behavior and global runtime caveat.
   *
   * @example
   * dotMap('p-4 bg-white hover:bg-gray-100 focus:ring-2')
   * // → {
   * //   base: { padding: '16px', backgroundColor: '#ffffff' },
   * //   hover: { backgroundColor: '#f3f4f6' },
   * //   focus: { boxShadow: '...' },
   * // }
   *
   * // React usage:
   * const styles = dotMap('bg-white hover:bg-gray-100');
   * <div style={styles.base} onMouseEnter={...} />
   */
  function dotMap(
    input: string | undefined | null,
    options: DotOptions & { target: "web" },
  ): DotStyleMap<StyleObject>;
  function dotMap(
    input: string | undefined | null,
    options: DotOptions & { target: "native" },
  ): DotStyleMap<RNStyleObject>;
  function dotMap(
    input: string | undefined | null,
    options: DotOptions & { target: "flutter" },
  ): DotStyleMap<FlutterRecipe>;
  function dotMap(
    input: string | undefined | null,
    options: DotOptions & { target: DotTarget },
  ): DotStyleMap;
  function dotMap(
    input: string | undefined | null,
    options?: DotOptions,
  ): DotStyleMap<StyleObject>;
  function dotMap(
    input: string | undefined | null,
    options?: DotOptions,
  ): DotStyleMap {
    if (!input || !input.trim()) return immutable({ base: {} });

    const isDark = options?.dark === true;
    const activeBreakpoint = options?.breakpoint;
    const target: DotTarget = options?.target ?? currentConfig.runtime;
    const isNative = target === "native";
    const isFlutter = target === "flutter";
    const bpOrder = currentConfig.breakpointOrder;
    const activeBpIndex = activeBreakpoint
      ? bpOrder.indexOf(activeBreakpoint)
      : -1;

    // Cache key with map prefix
    const targetPrefix = isFlutter ? "\x02f" : isNative ? "\x02n" : "";
    const cacheKey = `\x03m${targetPrefix}${activeBreakpoint ?? ""}${isDark ? "\x01d" : ""}\x01${input}`;
    if (currentConfig.cache) {
      const cached = cache.getInput(cacheKey);
      if (cached && typeof cached === "object" && "base" in cached) {
        return cached as unknown as DotStyleMap;
      }
    }

    const tokens = parseStyleTokens(input, currentConfig);

    // Base buckets (same as dot())
    const base: StyleObject = {};
    const bpLayers: Record<string, StyleObject> = {};
    const darkBase: StyleObject = {};
    const darkBpLayers: Record<string, StyleObject> = {};

    // Each state has the same mobile-first/dark cascade as the base output.
    // Input order is last-wins only within one layer, not across specificity.
    const stateLayers: Record<
      string,
      {
        base: StyleObject;
        bp: Record<string, StyleObject>;
        dark: StyleObject;
        darkBp: Record<string, StyleObject>;
      }
    > = {};

    for (const token of tokens) {
      const { dark, breakpoint, state, unsupported } = categorizeVariants(
        token.variants,
        currentConfig.breakpointSet,
      );

      if (unsupported) continue;
      if (dark && !isDark) continue;

      if (breakpoint) {
        if (activeBpIndex === -1) continue;
        const tokenBpIndex = bpOrder.indexOf(breakpoint);
        if (tokenBpIndex === -1 || tokenBpIndex > activeBpIndex) continue;
      }

      let rawUtility = token.raw.includes(":")
        ? token.raw.slice(token.raw.lastIndexOf(":") + 1)
        : token.raw;
      if (rawUtility.startsWith("!")) rawUtility = rawUtility.slice(1);

      const resolveTarget = { ...token, variants: [], raw: rawUtility };

      let resolved: StyleObject;
      const tokenCacheKey = resolveTarget.raw;
      if (currentConfig.cache) {
        const cachedToken = cache.getToken(tokenCacheKey);
        if (cachedToken) {
          resolved = cachedToken;
        } else {
          resolved = resolveToken(resolveTarget, currentConfig);
          cache.setToken(tokenCacheKey, resolved);
        }
      } else {
        resolved = resolveToken(resolveTarget, currentConfig);
      }

      // Apply !important if flagged
      if (token.important) {
        resolved = applyImportant(resolved);
      }

      // Route: state variants go to state buckets, rest same as dot()
      if (state) {
        const layers = (stateLayers[state] ??= {
          base: {},
          bp: {},
          dark: {},
          darkBp: {},
        });
        const layer = breakpoint
          ? ((dark ? layers.darkBp : layers.bp)[breakpoint] ??= {})
          : dark
            ? layers.dark
            : layers.base;
        mergeStyle(layer, resolved);
      } else if (!dark && !breakpoint) {
        mergeStyle(base, resolved);
      } else if (!dark && breakpoint) {
        if (!bpLayers[breakpoint]) bpLayers[breakpoint] = {};
        mergeStyle(bpLayers[breakpoint], resolved);
      } else if (dark && !breakpoint) {
        mergeStyle(darkBase, resolved);
      } else {
        if (!darkBpLayers[breakpoint!]) darkBpLayers[breakpoint!] = {};
        mergeStyle(darkBpLayers[breakpoint!], resolved);
      }
    }

    // Cascade base styles (same as dot())
    const baseResult: StyleObject = { ...base };
    if (activeBpIndex >= 0) {
      for (let i = 0; i <= activeBpIndex; i++) {
        const bp = bpOrder[i];
        if (bpLayers[bp]) mergeStyle(baseResult, bpLayers[bp], false);
      }
    }
    if (isDark) {
      mergeStyle(baseResult, darkBase, false);
      if (activeBpIndex >= 0) {
        for (let i = 0; i <= activeBpIndex; i++) {
          const bp = bpOrder[i];
          if (darkBpLayers[bp]) mergeStyle(baseResult, darkBpLayers[bp], false);
        }
      }
    }

    // Finalize shadow layers → boxShadow
    const finalizedBase = finalizeStyle(baseResult);

    // Apply target adapter to a style object
    const applyAdapter = (
      style: StyleObject,
    ): StyleObject | RNStyleObject | FlutterRecipe => {
      if (isFlutter)
        return adaptFlutter(style, { remBase: currentConfig.remBase });
      if (isNative)
        return adaptNative(style, {
          remBase: currentConfig.remBase,
          warnDropped: currentConfig.warnUnknown,
        });
      return style;
    };

    // Build result
    const result: DotStyleMap = {
      base: applyAdapter(finalizedBase),
    };

    for (const [stateKey, layers] of Object.entries(stateLayers)) {
      const stateStyle = { ...layers.base };
      for (let i = 0; i <= activeBpIndex; i++) {
        mergeStyle(stateStyle, layers.bp[bpOrder[i]], false);
      }
      if (isDark) {
        mergeStyle(stateStyle, layers.dark, false);
        for (let i = 0; i <= activeBpIndex; i++) {
          mergeStyle(stateStyle, layers.darkBp[bpOrder[i]], false);
        }
      }
      if (Object.keys(stateStyle).length > 0) {
        // State maps are deltas, but a composite CSS property must retain its
        // base parts before adaptation. Do not copy unrelated base properties.
        for (const group of [SHADOW_LAYER_KEYS, GRADIENT_KEYS]) {
          if ([...group].some((key) => stateStyle[key] !== undefined)) {
            for (const key of group) {
              if (
                stateStyle[key] === undefined &&
                baseResult[key] !== undefined
              )
                stateStyle[key] = baseResult[key];
            }
          }
        }
        if (stateStyle.__dot_spaceX || stateStyle.__dot_spaceY) {
          for (const key of Object.keys(baseResult)) {
            if (
              (key === "display" ||
                key === "flexDirection" ||
                key.startsWith("grid")) &&
              stateStyle[key] === undefined
            )
              stateStyle[key] = baseResult[key];
          }
        }
        // Target typography conversions depend on the effective font/leading
        // pair. A state may change only one half; adapting that delta alone
        // would use a default font or retain a stale converted line height.
        const targetTypography =
          (isNative || isFlutter) &&
          (stateStyle.fontSize !== undefined ||
            stateStyle.lineHeight !== undefined);
        const borrowedFontSize =
          targetTypography &&
          stateStyle.fontSize === undefined &&
          finalizedBase.fontSize !== undefined;
        if (targetTypography) {
          if (finalizedBase.fontSize !== undefined)
            stateStyle.fontSize ??= finalizedBase.fontSize;
          if (finalizedBase.lineHeight !== undefined)
            stateStyle.lineHeight ??= finalizedBase.lineHeight;
        }
        const finalizedState = finalizeStyle(stateStyle);
        const adaptedState = applyAdapter(finalizedState);
        // Font size supplied only as conversion context is not a state override.
        if (borrowedFontSize) {
          if (isNative) delete (adaptedState as RNStyleObject).fontSize;
          if (isFlutter)
            delete (adaptedState as FlutterRecipe).textStyle?.fontSize;
        }
        result[stateKey as DotState] = adaptedState;
      }
    }

    const protectedResult = immutable(result) as DotStyleMap;
    // Cache
    if (currentConfig.cache) {
      cache.setInput(cacheKey, protectedResult as unknown as StyleObject);
    }

    return protectedResult;
  }

  return {
    dot,
    dotMap,
    dotExplain,
    createDotConfig,
    clearDotCache,
    getConfig: () => currentConfig,
    getConfigVersion: () => configVersion,
  };
}

const legacyRuntime = createRuntime(resolveConfig(), true);
export const dot: DotFunction = legacyRuntime.dot;
export const dotMap: DotMapFunction = legacyRuntime.dotMap;
export const dotExplain = (
  input: string | undefined | null,
  options?: DotOptions,
) => immutable(legacyRuntime.dotExplain(input, options));
export const createDotConfig = legacyRuntime.createDotConfig;
export const clearDotCache = legacyRuntime.clearDotCache;
/** Changes when createDotConfig replaces the legacy runtime configuration. */
export const getDotConfigVersion = legacyRuntime.getConfigVersion;

/** Create an isolated engine. CSS variables remain live browser-owned values. */
export function createDot<T extends DotTarget = "web">(
  config?: DotUserConfig & { runtime?: T },
) {
  const runtime = createRuntime(resolveConfig(config));
  const captured = runtime.getConfig();
  const classes = _createClassRuntime(captured, configNamespace(captured));
  return Object.freeze({
    dot: runtime.dot as DotFunction<T>,
    dotMap: runtime.dotMap as DotMapFunction<T>,
    dotExplain: (input: string | undefined | null, options?: DotOptions) =>
      immutable(runtime.dotExplain(input, options)),
    dotVariants: <V extends VariantShape>(definition: DotVariantsConfig<V>) =>
      _createDotVariants(definition, (input) => {
        if (captured.runtime === "flutter")
          throw new Error(
            "[dotVariants] Flutter recipes do not support shallow variant composition.",
          );
        return runtime.dot(input) as DotOutput<T>;
      }),
    compileDotCSS: classes.compileDotCSS,
    dotCSS: classes.dotCSS,
    dotClass: classes.dotClass,
    dotRunInScope: classes.dotRunInScope,
    dotRunInScopeAsync: classes.dotRunInScopeAsync,
    dotFlush: classes.dotFlush,
    dotReset: classes.dotReset,
    clearDotCache: runtime.clearDotCache,
  });
}
export type DotInstance<T extends DotTarget = "web"> = ReturnType<
  typeof createDot<T>
>;
export type { DeepReadonly } from "./immutable";

// Re-export parser for V1 schema pipeline (tokenization)
export { parse } from "./parser";

// Re-export types for consumers
export type {
  StyleObject,
  DotToken,
  DotUserConfig,
  DotConfig,
  DotOptions,
  DotTarget,
  DotState,
  DotStyleMap,
  ResolverFn,
  ResolvedTokens,
  RNStyleObject,
  RNStyleValue,
  RNTransformEntry,
  RNShadowOffset,
  CapabilityLevel,
  TargetCapability,
  DotCapabilityReport,
} from "./types";

// Re-export capabilities
export {
  CAPABILITY_MATRIX,
  PROPERTY_TO_FAMILY,
  getCapability,
} from "./capabilities";

// Re-export package-owned AX catalog metadata
export {
  DOT_AX_CATALOG_SCHEMA_VERSION,
  DOT_AX_CATALOG_SOURCE_PACKAGE,
  DOT_AX_TARGETS,
  DOT_AX_SURFACES,
  dotAxCatalog,
  getDotAxCatalog,
} from "./ax";
export type {
  DotAxCatalog,
  DotAxCatalogEntry,
  DotAxCategory,
  DotAxComposition,
  DotAxCompositionKind,
  DotAxSurface,
  DotAxSurfaceSupport,
  DotAxSurfaceSupportLevel,
  DotAxTarget,
  DotAxTargetSupport,
  DotAxTargetSupportMap,
} from "./ax";

// Re-export adapters for direct usage
export { adaptNative, _resetNativeWarnings } from "./adapters/native";
export type { AdaptNativeOptions } from "./adapters/native";
export { adaptWeb } from "./adapters/web";
export { adaptFlutter } from "./adapters/flutter";
export type { AdaptFlutterOptions } from "./adapters/flutter";
export type {
  FlutterRecipe,
  FlutterDecoration,
  FlutterEdgeInsets,
  FlutterConstraints,
  FlutterLayout,
  FlutterFlexChild,
  FlutterPositioning,
  FlutterTextStyle,
  FlutterTransform,
  FlutterBoxShadow,
  FlutterBorderSide,
  FlutterBorderRadius,
} from "./adapters/flutter-types";

// Re-export cx utility
export { dotCx } from "./cx";

/**
 * Helper to generate semantic color mappings from token names.
 *
 * @example
 * import { semanticVars, createDotConfig } from '@hua-labs/dot';
 *
 * createDotConfig({
 *   theme: {
 *     semanticColors: {
 *       ...semanticVars('sidebar', 'sidebar-foreground', 'chart-1'),
 *       brand: 'var(--my-brand)',  // mix with explicit mappings
 *     },
 *   },
 * });
 *
 * @param names - Semantic token names
 * @param prefix - CSS variable prefix (default: '--color')
 */
export function semanticVars(...names: string[]): Record<string, string>;
export function semanticVars(
  options: { prefix: string },
  ...names: string[]
): Record<string, string>;
export function semanticVars(...args: unknown[]): Record<string, string> {
  let prefix = "--color";
  let names: string[];

  if (
    args.length > 0 &&
    typeof args[0] === "object" &&
    args[0] !== null &&
    "prefix" in args[0]
  ) {
    prefix = (args[0] as { prefix: string }).prefix;
    names = args.slice(1) as string[];
  } else {
    names = args as string[];
  }

  const result: Record<string, string> = {};
  for (const name of names) {
    result[name] = `var(${prefix}-${name})`;
  }
  return result;
}

// Re-export variants (CVA replacement) — inject dot function to avoid circular import
import {
  _setDotFn,
  _setGetRuntime,
  dotVariants,
  _createDotVariants,
} from "./variants";
import type { VariantShape, DotVariantsConfig } from "./variants";
_setDotFn(dot as (input: string, options?: DotOptions) => StyleObject);
_setGetRuntime(() => legacyRuntime.getConfig().runtime);
export { dotVariants };
export type {
  VariantProps,
  DotVariantsConfig,
  DotVariantsFn,
  CompoundVariant,
  VariantShape,
} from "./variants";
