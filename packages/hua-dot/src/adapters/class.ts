import { configNamespace, immutable } from "../immutable";
import type { StyleObject, DotToken, DotConfig } from "../types";
import { parseStyleTokens } from "../style-tokens";
import { resolveToken } from "../resolver";
import { getGlobalConfig } from "../config";
import { categorizeVariants } from "../variant-selection";
import { composeClassStyle } from "./class-composition";

// ── Types ──

export interface DotClassOptions {
  /** Class naming strategy. Default: 'hash' */
  naming?: "hash" | "atomic";
  /** Dark mode strategy. Default: 'class' (.dark ancestor) */
  darkMode?: "class" | "media";
  /** Separate a stylesheet consumer's class identities from other output layers. */
  scope?: string;
  /** Emit base, responsive, dark and interaction buckets in cascade order. */
  order?: "source" | "responsive";
}

export interface DotCompileOptions extends DotClassOptions {
  /**
   * Project the inline engine's variant selection and precedence. The style-map
   * host marks a disabled control with `data-dot-disabled`.
   * The style-group-hover host also supports an ancestor's group hover.
   * The style-environment host emits only responsive or dark host rules.
   * The style-map-inline host emits conditional rules and variables for inline fallbacks.
   */
  /** Emit per-side padding variables for Web hosts retaining inline priority. */
  inlinePadding?: boolean;
  /** Opt-in ordered gap declarations for an inline-owning web host. */
  projectInlineGap?: boolean;
  /** Collect ordered native border declarations for inline-owning hosts. */
  projectInlineBorder?: boolean;
  variantMode?:
    | "selector"
    | "style"
    | "style-map"
    | "style-map-inline"
    | "style-group-hover"
    | "style-environment";
}

export interface DotInlineRule<Property extends string = string> {
  readonly selector: string;
  readonly media: readonly string[];
  readonly declarations: readonly (readonly [Property, string])[];
}

export interface DotInlineGapRule extends DotInlineRule<
  "gap" | "row-gap" | "column-gap"
> {}

export interface DotClassResult {
  readonly inlineBorderRules?: readonly DotInlineRule[];
  readonly inlineGapRules?: readonly DotInlineGapRule[];
  /** Generated class name(s) */
  readonly className: string;
  /** Generated CSS rules */
  readonly css: string;
}

// ── Selector Map ──

type SelectorBuilder = (cls: string) => string;

const SELECTOR_MAP: Record<string, SelectorBuilder> = {
  // State pseudo-classes
  hover: (cls) => `.${cls}:hover`,
  focus: (cls) => `.${cls}:focus`,
  active: (cls) => `.${cls}:active`,
  "focus-visible": (cls) => `.${cls}:focus-visible`,
  "focus-within": (cls) => `.${cls}:focus-within`,
  disabled: (cls) => `.${cls}:disabled`,

  // Group variants
  "group-hover": (cls) => `.group:hover .${cls}`,
  "group-focus": (cls) => `.group:focus .${cls}`,
  "group-active": (cls) => `.group:active .${cls}`,

  // Peer variants
  "peer-checked": (cls) => `.peer:checked ~ .${cls}`,
  "peer-focus": (cls) => `.peer:focus ~ .${cls}`,
  "peer-hover": (cls) => `.peer:hover ~ .${cls}`,
  "peer-disabled": (cls) => `.peer:disabled ~ .${cls}`,

  // Child position pseudo-classes
  first: (cls) => `.${cls}:first-child`,
  last: (cls) => `.${cls}:last-child`,
  odd: (cls) => `.${cls}:nth-child(odd)`,
  even: (cls) => `.${cls}:nth-child(even)`,
  "first-of-type": (cls) => `.${cls}:first-of-type`,
  "last-of-type": (cls) => `.${cls}:last-of-type`,
  only: (cls) => `.${cls}:only-child`,

  // Pseudo-elements
  before: (cls) => `.${cls}::before`,
  after: (cls) => `.${cls}::after`,
  placeholder: (cls) => `.${cls}::placeholder`,
};

function hasSelector(variant: string): boolean {
  return Object.prototype.hasOwnProperty.call(SELECTOR_MAP, variant);
}

function supportsVariant(variant: string, config: DotConfig): boolean {
  if (variant === "dark") return true;
  if (config.breakpointSet.has(variant)) {
    const width = config.breakpointWidths[variant];
    return typeof width === "string" && width.length > 0;
  }
  return hasSelector(variant);
}

const MAP_STATES = ["hover", "focus", "focus-visible", "disabled"];

function usesMapStates(mode: DotCompileOptions["variantMode"]): boolean {
  return mode === "style-map" || mode === "style-map-inline";
}

function projectStyleVariants(
  token: DotToken,
  config: DotConfig,
  mode: Exclude<NonNullable<DotCompileOptions["variantMode"]>, "selector">,
): DotToken | undefined {
  const groupHover =
    mode === "style-group-hover" &&
    !config.breakpointSet.has("group-hover") &&
    token.variants.includes("group-hover");
  const { dark, breakpoint, state, unsupported } = categorizeVariants(
    groupHover
      ? token.variants.filter((variant) => variant !== "group-hover")
      : token.variants,
    config.breakpointSet,
  );
  if (
    unsupported ||
    (mode === "style-environment" && !dark && !breakpoint) ||
    (mode === "style-map-inline" && !dark && !breakpoint && !state) ||
    (state && (!usesMapStates(mode) || !MAP_STATES.includes(state)))
  ) {
    return;
  }
  // Inline maps retain the last breakpoint and state in a compound utility.
  const variants = [
    dark ? "dark" : "",
    breakpoint,
    groupHover ? "group-hover" : state,
  ].filter((value): value is string => !!value);
  return { ...token, variants };
}

const configNamespaces = new WeakMap<DotConfig, string>();

function getConfigNamespace(config: DotConfig): string {
  const cached = configNamespaces.get(config);
  if (cached !== undefined) return cached;
  const namespace = configNamespace(config);
  configNamespaces.set(config, namespace);
  return namespace;
}

// ── (Breakpoint widths now come from config.breakpointWidths) ──

// ── Helpers ──

/** Convert camelCase to kebab-case */
function camelToKebab(str: string): string {
  return str.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
}

/** Convert StyleObject to CSS declaration block */
function styleToDeclarations(style: StyleObject): string {
  const decls: string[] = [];
  for (const [key, value] of Object.entries(style)) {
    decls.push(`${camelToKebab(key)}: ${value}`);
  }
  return decls.join("; ");
}

const INLINE_PADDING_SIDES = ["Top", "Right", "Bottom", "Left"] as const;
const PADDING_LENGTH =
  /^(?:0|(?:\d+(?:\.\d+)?|\.\d+)(?:px|rem|em|ex|ch|lh|rlh|vw|vh|vmin|vmax|cm|mm|in|pt|pc|q|%))$/i;

function inlinePaddingDeclarations(style: StyleObject): StyleObject {
  const aliases: StyleObject = {};
  for (const [key, value] of Object.entries(style)) {
    if (key === "padding") {
      const parts = String(value).trim().split(/\s+/);
      if (
        parts.length > 4 ||
        !parts.every((part) => PADDING_LENGTH.test(part))
      ) {
        continue;
      }
      const [top, right = top, bottom = top, left = right] = parts;
      INLINE_PADDING_SIDES.forEach((side, index) => {
        aliases[`--dot-inline-padding-${side.toLowerCase()}`] = [
          top,
          right,
          bottom,
          left,
        ][index];
      });
    } else {
      const side = INLINE_PADDING_SIDES.find(
        (side) => key === `padding${side}`,
      );
      if (side && PADDING_LENGTH.test(String(value))) {
        aliases[`--dot-inline-padding-${side.toLowerCase()}`] = value;
      }
    }
  }
  return aliases;
}

function inlineStyleDeclarations(
  style: StyleObject,
  className: string,
): StyleObject {
  const aliases: StyleObject = {};
  for (const [key, value] of Object.entries(style)) {
    if (key.startsWith("--") || /\b!important$/i.test(String(value))) continue;
    if (key === "padding") {
      Object.assign(aliases, inlinePaddingDeclarations({ padding: value }));
    } else if (key === "margin") {
      const parts = String(value).trim().split(/\s+/);
      if (
        parts.length <= 4 &&
        parts.every(
          (part) =>
            part === "auto" || PADDING_LENGTH.test(part.replace(/^-/, "")),
        )
      ) {
        const [top, right = top, bottom = top, left = right] = parts;
        INLINE_PADDING_SIDES.forEach((side, index) => {
          aliases[`--dot-inline-margin-${side.toLowerCase()}`] = [
            top,
            right,
            bottom,
            left,
          ][index];
        });
      }
    }
    aliases[`--dot-inline-${camelToKebab(key)}`] = value;
  }
  return Object.fromEntries(
    Object.entries(aliases).map(([key, value]) => [
      key.replace("--dot-inline-", `--hua-inline-${className}-`),
      value,
    ]),
  );
}

/** Simple hash function for class naming */
function hashString(str: string): string {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash + str.charCodeAt(i)) | 0;
  }
  return (hash >>> 0).toString(36);
}

/** Sanitize a token string for use as a CSS class name segment */
function tokenToClassName(raw: string): string {
  return raw
    .replace(/[^a-zA-Z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

/** @internal Shared implementation for legacy and captured-configuration class owners. */
export function _createClassRuntime(initialConfig: DotConfig, namespace = "") {
  // ── Internal state ──
  // Use globalThis to share state between RSC server and client bundles.
  // In Next.js App Router, server components and client components are bundled
  // separately, so module-level variables are NOT shared. globalThis IS shared
  // during SSR/SSG since both run in the same Node.js process.

  const G = globalThis as Record<string, unknown>;
  const state: Record<string, unknown> = namespace ? {} : G;

  // ── Request-scoped CSS isolation via AsyncLocalStorage ──
  // Node.js SSR can handle concurrent async requests that interleave on the
  // event loop. A shared global buffer would mix CSS across requests.
  // AsyncLocalStorage provides implicit per-request context without API changes.
  // Browser: single-threaded, no interleaving — global buffer is safe.

  interface DotScopeStore {
    buffer: string[];
  }

  type ALS<T> = {
    run<R>(store: T, fn: () => R): R;
    getStore(): T | undefined;
  };

  function getAsyncStorage(): ALS<DotScopeStore> | null {
    if (state.__dotAsyncStorage === undefined) {
      let storage: ALS<DotScopeStore> | null = null;
      if (
        !("document" in G) &&
        typeof process !== "undefined" &&
        process.versions?.node &&
        typeof process.getBuiltinModule === "function"
      ) {
        // Node resolves builtins synchronously. Keep the specifier out of
        // import syntax so browser bundlers do not resolve node:async_hooks.
        try {
          const hooks = process.getBuiltinModule("node:async_hooks") as
            | typeof import("node:async_hooks")
            | undefined;
          if (hooks?.AsyncLocalStorage) {
            storage = new hooks.AsyncLocalStorage<DotScopeStore>();
          }
        } catch {
          // Node-like hosts without async hooks keep the unscoped fallback.
        }
      }
      state.__dotAsyncStorage = storage;
    }
    return state.__dotAsyncStorage as ALS<DotScopeStore> | null;
  }

  /** Collected CSS rules — request-scoped if inside dotRunInScope(), global otherwise */
  function getCollectedRules(): string[] {
    const als = getAsyncStorage();
    const store = als?.getStore();
    if (store) return store.buffer;
    if (!state.__dotCollectedCSS) state.__dotCollectedCSS = [];
    return state.__dotCollectedCSS as string[];
  }

  /** Deduplicate atomic rules within one collection, never across SSR requests. */
  let emittedAtomicRules = new WeakMap<string[], Set<string>>();

  /** Cache: input string → DotClassResult */
  const classCache = new Map<string, DotClassResult>();
  const atomicCacheRules = new WeakMap<DotClassResult, string[]>();

  function collectAtomicRules(rules: string[]): void {
    const collection = getCollectedRules();
    let emitted = emittedAtomicRules.get(collection);
    if (!emitted) {
      emitted = new Set<string>();
      emittedAtomicRules.set(collection, emitted);
    }
    for (const css of rules) {
      if (!emitted.has(css)) {
        emitted.add(css);
        collection.push(css);
        injectBrowserCSS(css);
      }
    }
  }

  /** Browser-side CSS injection for client navigations */
  function injectBrowserCSS(css: string): void {
    // Guard: only run in browser (avoid DOM types — package has no 'dom' lib)
    if (!css || typeof G.document === "undefined") return;
    if (!state.__dotInjectedCSS) state.__dotInjectedCSS = new Set<string>();
    const injected = state.__dotInjectedCSS as Set<string>;
    if (injected.has(css)) return;
    injected.add(css);

    const doc = G.document as {
      querySelector(s: string): unknown;
      createElement(t: string): unknown;
      head: { appendChild(n: unknown): void };
    };

    let el = doc.querySelector("style[data-dot-dynamic]") as any;
    if (!el) {
      el = doc.createElement("style") as any;
      el.setAttribute("data-dot-dynamic", "");
      doc.head.appendChild(el);
    }
    el.textContent += "\n" + css;
  }

  // ── Shadow/Gradient finalization (mirrored from index.ts for standalone use) ──

  const ACCUMULATE_KEYS = new Set(["transform", "filter", "backdropFilter"]);
  const SHADOW_LAYER_KEYS = new Set(["__dot_shadowLayer", "__dot_ringLayer"]);
  const GRADIENT_KEYS = new Set([
    "__dot_gradientDirection",
    "__dot_gradientFrom",
    "__dot_gradientFromPos",
    "__dot_gradientVia",
    "__dot_gradientViaPos",
    "__dot_gradientTo",
    "__dot_gradientToPos",
  ]);
  const DIVIDE_KEYS = new Set([
    "__dot_divideY",
    "__dot_divideX",
    "__dot_divideYReverse",
    "__dot_divideXReverse",
  ]);
  const SPACE_KEYS = new Set(["__dot_spaceY", "__dot_spaceX"]);
  const INTERNAL_KEYS = new Set([
    ...SHADOW_LAYER_KEYS,
    ...GRADIENT_KEYS,
    ...DIVIDE_KEYS,
    ...SPACE_KEYS,
  ]);

  function stripImportant(val: string | number): [string, boolean] {
    if (typeof val !== "string") return [String(val), false];
    if (val.endsWith(" !important")) {
      return [val.slice(0, -" !important".length), true];
    }
    return [val, false];
  }

  function mergeStyle(target: StyleObject, source: StyleObject): void {
    for (const key of Object.keys(source)) {
      if (ACCUMULATE_KEYS.has(key) && target[key]) {
        const [previous, previousImportant] = stripImportant(target[key]);
        const [next, nextImportant] = stripImportant(source[key]);
        target[key] =
          `${previous} ${next}` +
          (previousImportant || nextImportant ? " !important" : "");
      } else {
        // Repeated writes must move to their final declaration position. Merely
        // changing a value keeps an earlier shorthand before a later side key.
        delete target[key];
        target[key] = source[key];
      }
    }
  }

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

  function finalizeStyle(style: StyleObject): StyleObject {
    const ringLayer = style.__dot_ringLayer;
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

    if (ringLayer !== undefined || shadowLayer !== undefined) {
      const layers: string[] = [];
      let anyImp = false;

      if (ringLayer !== undefined) {
        const [clean, imp] = stripImportant(ringLayer);
        layers.push(clean);
        if (imp) anyImp = true;
      }
      if (shadowLayer !== undefined) {
        const [clean, imp] = stripImportant(shadowLayer);
        layers.push(clean);
        if (imp) anyImp = true;
      }

      result.boxShadow = layers.join(", ") + (anyImp ? " !important" : "");
    }

    if (hasGradient) {
      const direction = String(style.__dot_gradientDirection ?? "to bottom");
      const stops: string[] = [];
      let anyImp = false;

      if (style.__dot_gradientFrom !== undefined) {
        const [color, imp] = stripImportant(style.__dot_gradientFrom);
        if (imp) anyImp = true;
        const pos = style.__dot_gradientFromPos;
        stops.push(pos ? `${color} ${pos}` : color);
      }
      if (style.__dot_gradientVia !== undefined) {
        const [color, imp] = stripImportant(style.__dot_gradientVia);
        if (imp) anyImp = true;
        const pos = style.__dot_gradientViaPos;
        stops.push(pos ? `${color} ${pos}` : color);
      }
      if (style.__dot_gradientTo !== undefined) {
        const [color, imp] = stripImportant(style.__dot_gradientTo);
        if (imp) anyImp = true;
        const pos = style.__dot_gradientToPos;
        stops.push(pos ? `${color} ${pos}` : color);
      }

      if (stops.length > 0) {
        result.backgroundImage =
          `linear-gradient(${direction}, ${stops.join(", ")})` +
          (anyImp ? " !important" : "");
      }
    }

    // Auto-inject flex layout for space-y/x (mirrors index.ts finalizeStyle)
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

  // ── Passthrough tokens (class-mode-only markers) ──

  /** Standalone tokens (prefix === '') that pass through as literal class names with no style output. */
  const PASSTHROUGH_CLASS_TOKENS = new Set<string>(["group", "peer", "prose"]);

  /**
   * Prefix-based passthrough tokens.
   * When a token's prefix is in this set, the full original utility (raw without
   * variants/important) is emitted as a literal class name with no style output.
   * e.g. prose-gray, prose-lg, prose-slate → class names passed through as-is.
   */
  const PASSTHROUGH_PREFIX_TOKENS = new Set<string>(["prose"]);

  // ── Core ──

  interface ClassRule {
    selector: string;
    declarations: string;
    mediaWrappers?: string[];
  }

  function buildRules(
    tokens: DotToken[],
    config: DotConfig,
    className: string,
    options: DotCompileOptions,
    gapRules?: DotInlineGapRule[],
    borderRules?: DotInlineRule[],
  ): ClassRule[] {
    const rules: ClassRule[] = [];

    // Group tokens by variant combination
    type Bucket = { variants: string[]; styles: StyleObject };
    const buckets: Bucket[] = [];

    const bpSet = config.breakpointSet;
    const mapStateIndex = (variants: string[]) =>
      MAP_STATES.findIndex(
        (variant) => variants.includes(variant) && !bpSet.has(variant),
      );

    for (const token of tokens) {
      // Strip variants from raw to resolve the utility
      let rawUtility = token.raw.includes(":")
        ? token.raw.slice(token.raw.lastIndexOf(":") + 1)
        : token.raw;
      if (rawUtility.startsWith("!")) rawUtility = rawUtility.slice(1);

      const resolveTarget = { ...token, variants: [], raw: rawUtility };
      let resolved = resolveToken(resolveTarget, config);

      if (token.important) {
        resolved = applyImportant(resolved);
      }

      // Find or create a bucket for this variant combo
      const variantKey = token.variants.join(":");
      let bucket = buckets.find((b) => b.variants.join(":") === variantKey);
      if (!bucket) {
        bucket = { variants: [...token.variants], styles: {} };
        buckets.push(bucket);
      }
      mergeStyle(bucket.styles, resolved);
    }

    if (options.order === "responsive") {
      const groupSize = config.breakpointOrder.length + 1;
      const priority = ({ variants }: Bucket) => {
        const breakpoint = variants.find((variant) => bpSet.has(variant));
        const width = breakpoint
          ? config.breakpointOrder.indexOf(breakpoint) + 1
          : 0;
        const dark = variants.includes("dark") ? groupSize : 0;
        const stateIndex = usesMapStates(options.variantMode)
          ? mapStateIndex(variants) + 1
          : variants.some(hasSelector)
            ? 1
            : 0;
        return stateIndex * groupSize * 2 + dark + width;
      };
      buckets.sort((a, b) => priority(a) - priority(b));
    }

    // ── Pre-scan: check if ANY bucket has divide markers ──
    const hasDivideAnywhere = buckets.some(
      (b) =>
        b.styles.__dot_divideY !== undefined ||
        b.styles.__dot_divideX !== undefined,
    );

    // Helper: resolve variant list → selector + media wrappers
    function resolveVariants(
      variants: string[],
      baseClassName: string,
    ): { selectorStr: string; mediaWrappers: string[] } {
      // Keep the theme condition on the styled element when another
      // variant introduces an ancestor or sibling selector.
      const darkOnSubject =
        options.variantMode === "selector" &&
        options.darkMode !== "media" &&
        variants.includes("dark") &&
        variants.some(
          (variant) =>
            !bpSet.has(variant) &&
            hasSelector(variant) &&
            (variant.startsWith("group-") || variant.startsWith("peer-")),
        );
      let sel = darkOnSubject ? `${baseClassName}:is(.dark *)` : baseClassName;
      const mws: string[] = [];
      for (const variant of variants) {
        if (variant === "dark") {
          if (darkOnSubject) continue;
          if (options.darkMode === "media") {
            mws.push("@media (prefers-color-scheme: dark)");
          } else {
            sel =
              options.variantMode && options.variantMode !== "selector"
                ? `:where(.dark) .${sel}`
                : `dark .${sel}`;
          }
        } else if (bpSet.has(variant)) {
          const width = config.breakpointWidths[variant];
          if (width) mws.push(`@media (min-width: ${width})`);
        } else if (
          options.variantMode === "style-group-hover" &&
          variant === "group-hover"
        ) {
          sel = `${sel.startsWith(":") ? sel : `.${sel}`}:where(.group:hover *)`;
        } else if (usesMapStates(options.variantMode)) {
          sel +=
            variant === "disabled"
              ? ":where([data-dot-disabled])"
              : `:where(:${variant}:not([data-dot-disabled]))`;
        } else if (hasSelector(variant)) {
          const built = SELECTOR_MAP[variant](sel);
          sel = built.startsWith(".") ? built.slice(1) : built;
        }
      }
      const selectorStr = /^[.:]/.test(sel) ? sel : `.${sel}`;
      return { selectorStr, mediaWrappers: mws };
    }

    const inlineStyle = options.variantMode === "style-map-inline";
    const inlineVariables = new Set<string>();

    // Convert buckets to CSS rules
    for (const bucket of buckets) {
      // ── Extract divide markers before finalization ──
      const divideY = bucket.styles.__dot_divideY;
      const divideX = bucket.styles.__dot_divideX;
      const divideYReverse = bucket.styles.__dot_divideYReverse;
      const divideXReverse = bucket.styles.__dot_divideXReverse;

      const state = usesMapStates(options.variantMode)
        ? MAP_STATES[mapStateIndex(bucket.variants)]
        : undefined;
      const composition = composeClassStyle(bucket.styles, state);
      const finalized = finalizeStyle(composition.style);
      const aliases = inlineStyle
        ? inlineStyleDeclarations(finalized, className)
        : options.inlinePadding
          ? inlinePaddingDeclarations(finalized)
          : undefined;
      if (inlineStyle && aliases) {
        for (const key of Object.keys(aliases)) inlineVariables.add(key);
      }
      const declarations = styleToDeclarations(
        aliases ? { ...finalized, ...aliases } : finalized,
      );

      const { selectorStr: baseSelectorStr, mediaWrappers } = resolveVariants(
        bucket.variants,
        className,
      );

      const mws = mediaWrappers.length > 0 ? mediaWrappers : undefined;
      if (gapRules || borderRules) {
        const gap: ["gap" | "row-gap" | "column-gap", string][] = [];
        const border: [string, string][] = [];
        for (const [key, value] of Object.entries(finalized)) {
          const property = camelToKebab(key);
          if (
            gapRules &&
            (property === "gap" ||
              property === "row-gap" ||
              property === "column-gap")
          )
            gap.push([property, String(value)]);
          if (
            borderRules &&
            /^border(?:-|$)/.test(property) &&
            !property.endsWith("-radius") &&
            property !== "border-collapse" &&
            property !== "border-spacing"
          )
            border.push([property, String(value)]);
        }
        if (gap.length || border.length) {
          const predicate = {
            selector: baseSelectorStr,
            media: mediaWrappers.map((wrapper) =>
              wrapper.replace(/^@media\s+/, ""),
            ),
          };
          if (gap.length) gapRules?.push({ ...predicate, declarations: gap });
          if (border.length)
            borderRules?.push({ ...predicate, declarations: border });
        }
      }

      if (composition.reset) {
        // Reset even while a state/media variant is inactive; otherwise a child
        // could inherit its parent's private parts before that state activates.
        const pseudo = bucket.variants.find((v) =>
          ["before", "after", "placeholder"].includes(v),
        );
        rules.push({
          selector: `:where(.${className})${pseudo ? `::${pseudo}` : ""}`,
          declarations: composition.reset,
        });
      }
      if (Object.keys(composition.fallback).length) {
        const pseudo =
          baseSelectorStr.match(/::(before|after|placeholder)$/)?.[0] ?? "";
        const elementSelector = pseudo
          ? baseSelectorStr.slice(0, -pseudo.length)
          : baseSelectorStr;
        rules.push({
          selector: `:where(${elementSelector})${pseudo}`,
          declarations: styleToDeclarations(composition.fallback),
          mediaWrappers: mws,
        });
      }

      // ── Regular style declarations ──
      if (declarations) {
        rules.push({
          selector: baseSelectorStr,
          declarations,
          mediaWrappers: mws,
        });
      }

      if (inlineStyle || options.variantMode === "style-environment") continue;

      // ── Divide child-combinator rules ──
      const divideColor = finalized.borderColor
        ? `; border-color: ${finalized.borderColor}`
        : "";

      // divide-y: border-top on .cls > * + *
      if (divideY !== undefined) {
        const width = String(divideY);
        const isReverse = divideYReverse !== undefined;
        const prop = isReverse ? "border-bottom-width" : "border-top-width";
        rules.push({
          selector: `${baseSelectorStr} > * + *`,
          declarations: `${prop}: ${width}; border-style: solid${divideColor}`,
          mediaWrappers: mws,
        });
      }

      // divide-x: border-left on .cls > * + *
      if (divideX !== undefined) {
        const width = String(divideX);
        const isReverse = divideXReverse !== undefined;
        const prop = isReverse ? "border-right-width" : "border-left-width";
        rules.push({
          selector: `${baseSelectorStr} > * + *`,
          declarations: `${prop}: ${width}; border-style: solid${divideColor}`,
          mediaWrappers: mws,
        });
      }

      // ── Cross-bucket divide color propagation ──
      // When this bucket has borderColor but NO divide markers, AND another bucket
      // has divide markers, emit a child rule with just border-color.
      // Handles: divide-y hover:divide-gray-200, divide-y md:divide-gray-200
      if (
        hasDivideAnywhere &&
        divideY === undefined &&
        divideX === undefined &&
        finalized.borderColor
      ) {
        rules.push({
          selector: `${baseSelectorStr} > * + *`,
          declarations: `border-color: ${finalized.borderColor}`,
          mediaWrappers: mws,
        });
      }
    }

    if (inlineVariables.size > 0) {
      rules.unshift({
        selector: `:where(.${className})`,
        declarations: [...inlineVariables]
          .map((key) => `${key}: initial`)
          .join("; "),
      });
    }

    if (options.inlinePadding && rules.length > 0) {
      rules.unshift({
        selector: `:where(.${className})`,
        declarations: INLINE_PADDING_SIDES.map(
          (side) => `--dot-inline-padding-${side.toLowerCase()}: initial`,
        ).join("; "),
      });
    }

    return rules;
  }

  function rulesToCSS(rules: ClassRule[]): string {
    const lines: string[] = [];
    for (const rule of rules) {
      const ruleStr = `${rule.selector} { ${rule.declarations} }`;
      if (rule.mediaWrappers && rule.mediaWrappers.length > 0) {
        // Nest media queries outward: last wrapper becomes outermost
        let wrapped = ruleStr;
        for (let i = rule.mediaWrappers.length - 1; i >= 0; i--) {
          wrapped = `${rule.mediaWrappers[i]} { ${wrapped} }`;
        }
        lines.push(wrapped);
      } else {
        lines.push(ruleStr);
      }
    }
    return lines.join("\n");
  }

  // ── Public API ──

  /**
   * Clear cached compilation and emission state for existing callers.
   */
  function syncClassConfig(): void {
    classCache.clear();
    emittedAtomicRules = new WeakMap();
  }

  /**
   * Generate a CSS class name for a utility string.
   *
   * @example
   * dotClass('p-4 hover:bg-red-500')
   * // → 'dot-a3f2b1'
   *
   * dotClass('p-4 group-hover:text-white first:mt-0')
   * // → 'dot-7c9e2d'
   */
  function dotClass(input: string, options?: DotClassOptions): string {
    if (!input || !input.trim()) return "";
    return dotCSS(input, options).className;
  }

  /**
   * Generate a CSS class name and its CSS rules.
   *
   * @example
   * dotCSS('p-4 hover:bg-red-500')
   * // → {
   * //   className: 'dot-a3f2b1',
   * //   css: '.dot-a3f2b1 { padding: 1rem }\n.dot-a3f2b1:hover { background-color: #ef4444 }'
   * // }
   */
  function dotCSS(
    input: string,
    options: DotClassOptions = {},
  ): DotClassResult {
    const config = namespace ? initialConfig : getGlobalConfig();
    const configKey = getConfigNamespace(config);
    // Keep the default selectors stable. Configured rules need distinct
    // selectors so a previous browser insertion cannot style the new result.
    const prefix =
      namespace ||
      (configKey === getConfigNamespace(initialConfig) ? "" : configKey);
    const result = compileRules(input, options, config, prefix, false);
    if (result.css) {
      const atomicRules = atomicCacheRules.get(result);
      if (atomicRules) collectAtomicRules(atomicRules);
      else {
        getCollectedRules().push(result.css);
        injectBrowserCSS(result.css);
      }
    }
    return result;
  }

  /** Resolve the active configuration without collecting or inserting CSS. */
  function compileDotCSS(
    input: string,
    options: DotCompileOptions = {},
  ): DotClassResult {
    const config = namespace ? initialConfig : getGlobalConfig();
    const configKey = namespace || getConfigNamespace(config);
    return compileRules(input, options, config, `c-${configKey}`, true);
  }

  function compileRules(
    input: string,
    options: DotCompileOptions,
    config: DotConfig,
    configKey: string,
    skipUnsupported: boolean,
  ): DotClassResult {
    if (!input || !input.trim())
      return immutable({
        className: "",
        css: "",
        ...(options.projectInlineGap ? { inlineGapRules: [] } : {}),
        ...(options.projectInlineBorder ? { inlineBorderRules: [] } : {}),
      });

    const {
      naming = "hash",
      darkMode = "class",
      scope = "",
      variantMode = "selector",
      order = variantMode === "selector" ? "source" : "responsive",
    } = options;
    const cacheKey = JSON.stringify([
      naming,
      darkMode,
      scope,
      order,
      configKey,
      skipUnsupported,
      variantMode,
      options.inlinePadding,
      options.projectInlineGap,
      options.projectInlineBorder,
      input,
    ]);
    const cached = classCache.get(cacheKey);
    if (cached) return cached;

    const ruleOptions = { ...options, order, variantMode };
    const gapRules = options.projectInlineGap
      ? ([] as DotInlineGapRule[])
      : undefined;
    const borderRules = options.projectInlineBorder
      ? ([] as DotInlineRule[])
      : undefined;
    const tokens = parseStyleTokens(input, config);
    const identity = [scope, order, darkMode === "media" ? "media" : null];
    if (variantMode !== "selector") identity.push(variantMode);
    if (options.inlinePadding) identity.push("inline-padding");
    const prefix =
      scope ||
      order === "responsive" ||
      variantMode !== "selector" ||
      options.inlinePadding
        ? `${configKey}${hashString(JSON.stringify(identity))}-`
        : configKey;

    // Separate passthrough tokens (group/peer/prose/prose-*) from style tokens
    const passthroughClasses: string[] = [];
    const styleTokens = tokens.flatMap((rawToken) => {
      const token =
        variantMode === "selector"
          ? rawToken
          : projectStyleVariants(rawToken, config, variantMode);
      if (
        !token ||
        (skipUnsupported &&
          token.variants.some((variant) => !supportsVariant(variant, config)))
      ) {
        return [];
      }

      // Standalone passthrough: prefix === '' and value is in PASSTHROUGH_CLASS_TOKENS
      const isStandalonePassthrough =
        token.prefix === "" && PASSTHROUGH_CLASS_TOKENS.has(token.value);
      if (isStandalonePassthrough) {
        // Preserve full raw token including variant prefixes (e.g. dark:group)
        if (variantMode === "selector") passthroughClasses.push(token.raw);
        return [];
      }
      // Prefix-based passthrough: e.g. prose-gray, prose-lg, dark:prose-invert
      const isPrefixPassthrough = PASSTHROUGH_PREFIX_TOKENS.has(token.prefix);
      if (isPrefixPassthrough) {
        // Preserve full raw token including variant prefixes
        if (variantMode === "selector") passthroughClasses.push(token.raw);
        return [];
      }
      return [token];
    });

    if (naming === "atomic") {
      // Atomic: each token gets its own class (Tailwind-like).
      // NOTE: Like Tailwind, per-element class attribute order does NOT determine
      // priority — CSS specificity + stylesheet order does. If two elements have
      // conflicting utility order (e.g. "p-8 p-4" vs "p-4 p-8"), the stylesheet
      // winner applies to both. Use hash mode for per-call ordering guarantees.
      const classNames: string[] = [];
      const cssRules: string[] = [];

      for (const token of styleTokens) {
        const atomicName = `dot-${prefix}${tokenToClassName(token.raw)}`;
        const rules = buildRules(
          [token],
          config,
          atomicName,
          ruleOptions,
          gapRules,
          borderRules,
        );
        const css = rulesToCSS(rules);
        if (css) {
          classNames.push(atomicName);
          cssRules.push(css);
        }
      }

      const allClasses = [...classNames, ...passthroughClasses]
        .filter(Boolean)
        .join(" ");
      const result: DotClassResult = immutable({
        className: allClasses,
        css: cssRules.join("\n"),
        ...(gapRules ? { inlineGapRules: gapRules } : {}),
        ...(borderRules ? { inlineBorderRules: borderRules } : {}),
      });
      // Cache hits must use the same per-rule collection boundary. Appending a
      // cached base bundle again can otherwise override an emitted media rule.
      atomicCacheRules.set(result, cssRules);
      classCache.set(cacheKey, result);
      return result;
    }

    // Hash mode (default): single class for entire input
    // Only generate a dot- hash class when there are style tokens to resolve
    let css = "";
    const hashClass =
      styleTokens.length > 0 ? `dot-${prefix}${hashString(input)}` : "";
    if (hashClass) {
      const rules = buildRules(
        styleTokens,
        config,
        hashClass,
        ruleOptions,
        gapRules,
        borderRules,
      );
      css = rulesToCSS(rules);
    }

    const allClasses = [hashClass, ...passthroughClasses]
      .filter(Boolean)
      .join(" ");
    const result: DotClassResult = immutable({
      className: allClasses,
      css,
      ...(gapRules ? { inlineGapRules: gapRules } : {}),
      ...(borderRules ? { inlineBorderRules: borderRules } : {}),
    });
    classCache.set(cacheKey, result);
    return result;
  }

  /**
   * Run a sync function with request-scoped CSS collection.
   * Node initializes AsyncLocalStorage on first use, including a cold sync call.
   *
   * @example
   * const { result, css } = dotRunInScope(() => renderToString(<App />));
   */
  function dotRunInScope<T>(fn: () => T): { result: T; css: string } {
    const store: DotScopeStore = { buffer: [] };
    const als = getAsyncStorage();
    if (als) {
      const result = als.run(store, fn);
      return { result, css: store.buffer.join("\n") };
    }
    const result = fn();
    return { result, css: dotFlush() };
  }

  /**
   * Run an async function with request-scoped CSS collection.
   * The scope includes dotCSS() calls made after the callback awaits.
   *
   * @example
   * const { result, css } = await dotRunInScopeAsync(async () => {
   *   const data = await fetchData();
   *   dotCSS("p-4"); // captured even after await
   *   return renderToString(<App data={data} />);
   * });
   */
  async function dotRunInScopeAsync<T>(
    fn: () => Promise<T>,
  ): Promise<{ result: T; css: string }> {
    // Preserve deferred callback execution for the async entry.
    await Promise.resolve();
    const als = getAsyncStorage();
    const store: DotScopeStore = { buffer: [] };
    if (als) {
      return als.run(store, async () => {
        const result = await fn();
        return { result, css: store.buffer.join("\n") };
      });
    }
    const result = await fn();
    return { result, css: dotFlush() };
  }

  /**
   * Return all collected CSS from dotClass/dotCSS calls and reset the buffer.
   * Use this for SSR to inject styles into the HTML head.
   * NOTE: For concurrent async SSR, use dotRunInScopeAsync() instead.
   *
   * @example
   * // In Next.js layout.tsx:
   * const css = dotFlush();
   * // <style data-dot>{css}</style>
   */
  function dotFlush(): string {
    const rules = getCollectedRules();
    const css = rules.join("\n");
    rules.length = 0;
    emittedAtomicRules.delete(rules);
    return css;
  }

  /**
   * Reset all collected CSS and the class cache.
   */
  function dotReset(): void {
    getCollectedRules().length = 0;
    emittedAtomicRules.delete(getCollectedRules());
    classCache.clear();
    state.__dotInjectedCSS = undefined;
  }

  return {
    compileDotCSS,
    dotClass,
    dotCSS,
    dotFlush,
    dotRunInScope,
    dotRunInScopeAsync,
    dotReset,
    syncClassConfig,
  };
}
const legacyClass = _createClassRuntime(getGlobalConfig());
export const {
  compileDotCSS,
  dotClass,
  dotCSS,
  dotFlush,
  dotRunInScope,
  dotRunInScopeAsync,
  dotReset,
  syncClassConfig,
} = legacyClass;
