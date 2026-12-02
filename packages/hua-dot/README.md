# @hua-labs/dot

Cross-platform utility style engine for Web, React Native, and Flutter. Parses Tailwind-inspired utility strings into web style objects or target-specific style/recipe data. Zero runtime dependencies and framework-agnostic; browser CSS resources and native renderers remain consumer responsibilities.

[![npm version](https://img.shields.io/npm/v/@hua-labs/dot.svg)](https://www.npmjs.com/package/@hua-labs/dot)
[![npm downloads](https://img.shields.io/npm/dm/@hua-labs/dot.svg)](https://www.npmjs.com/package/@hua-labs/dot)
[![license](https://img.shields.io/npm/l/@hua-labs/dot.svg)](https://github.com/HUA-Labs/hua-packages/blob/main/LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue)](https://www.typescriptlang.org/)

## Features

- **[Web migration ownership](./DETAILED_GUIDE.md#ui-web-migration-boundary): DOM class CSS and request-scoped SSR remain separate from a UI provider and candidate release selection.**
- **dot() — utility string → CSSProperties (or RN StyleSheet / FlutterRecipe via adapter)**
- **Broad utility coverage — spacing, colors, typography, layout, sizing, border, flexbox, z-index, shadow, opacity, transform, transition, animation, backdrop, positioning, grid, ring, filter, interactivity, line-clamp, mix-blend, gradient, object-fit, float, table, list, scroll, touch-action, will-change, word-break, isolation, bg-clip, font-smoothing, divide**
- **Arbitrary values — w-[300px], bg-[#ff0000], p-[2rem]**
- **Tabular numerals — tabular-nums emits Web CSS, sets fontVariant through Native Text, and emits Flutter Text recipe data. Native style-only output and BIT have no mapping.**
- **Opacity modifier — bg-primary-500/50, text-gray-900/80**
- **Negative values — -m-4, -top-2, -translate-x-4**
- **!important modifier — !p-4, !bg-white; accumulated transform/filter and gradient parts retain one valid declaration-level priority suffix**
- **Gradient support — bg-gradient-to-{r,l,t,b,tr,tl,br,bl} direction + from-/via-/to- color stops**
- **Gradient position modifiers — from-10%, via-50%, to-90%**
- **Gradient composes into backgroundImage: linear-gradient(...)**
- **Flutter adapter maps gradient to FlutterGradient and fixes percentage anchors before automatic stops (recipe-only target)**
- **Multi-layer shadow composition — shadow-* and ring-* merge into a single boxShadow string**
- **Ring + shadow combined — ring layer always prepended before shadow layer (Tailwind convention)**
- **!important propagation through shadow/ring composition**
- **Ring width and color compose independently in either order; dotMap state composites retain their base parts**
- **Class composition uses element-local private --dot-c-* variables for ring/shadow/gradient and low-specificity space layout defaults; atomic token class names stay unchanged**
- **dark: variant — conditional dark mode via DotOptions**
- **Responsive variants — sm:/md:/lg:/xl:/2xl: mobile-first cascade**
- **Custom breakpoints — createDotConfig({ breakpoints: ['tablet', 'desktop'] })**
- **State variants — dotMap() → { base, hover, focus, active, focus-visible, focus-within, disabled }**
- **dotVariants() — CVA-style variant factory (base, variants, defaultVariants, compoundVariants)**
- **dotCx() — join conditional string arguments; no nested arrays/object-map clsx grammar**
- **Class subpath — hash buckets preserve scalar declaration order; atomic conflicts follow stylesheet order; dotFlush/dotReset manage collection**
- **Node SSR — dotRunInScopeAsync collects CSS per request, including post-await atomic rules; public/older class setup keeps explicit syncClassConfig, while internal #3168 collecting class calls follow active global configuration automatically**
- **Shared resolver pipeline — target-specific adapters with case-insensitive CSS length units and leading normalized through effective font context without CSS priority metadata; physical padding/margin shorthands replace earlier side utilities; absolute 2–4-value padding/margin preserves edges in native/Flutter/IR, unresolved multi-value spacing is omitted; later physical border width/color/radius shorthands replace earlier same-family sides/corners**
- **Concrete opacity numbers/percentages normalize and clamp to 0–1 in native/Flutter/wire/codegen; unresolved expressions are omitted while web CSS is preserved**
- **Absolute 2–4-value circular radius shorthands preserve corners in native/Flutter/IR with equivalent-unit roundoff tolerance; compound elliptical or unresolved radii are omitted, and Swift retains uniform-only output**
- **Absolute two-value gap preserves row/column axes in native and IR; unresolved compound gaps are omitted, while Flutter/emitter gap support remains unchanged**
- **adaptNative() — px→number, numeric leading spellings→font-relative pixels, CSS flex shorthand members→grow/shrink/basis, transform→array with scalar angle/scale/rem conversion, boxShadow→RN props with ordered color/inset members, absolute RGB alpha, transparent and configured rem/em lengths, unsupported values dropped**
- **RN native subpath — dot(), dotMap(), and dotVariants() from '@hua-labs/dot/native' bind to native output without mutating global runtime**
- **RN conditional export — Metro resolves 'react-native' condition automatically**
- **adaptFlutter() — CSSProperties → FlutterRecipe (structured widget composition map)**
- **FlutterRecipe fields — decoration (BoxDecoration), padding/margin (EdgeInsets), constraints (SizedBox), layout (Row/Column), flexChild (Flexible/Expanded), positioning (Positioned), textStyle (TextStyle), transform (Matrix4), opacity, visible, aspectRatio, zIndex**
- **FlutterGradient — bg-gradient-to-* + from/via/to stops → LinearGradient recipe**
- **Flutter target: 'flutter' — dot('p-4', { target: 'flutter' }) → FlutterRecipe**
- **Flutter recipe subpath — import from '@hua-labs/dot/flutter' for pre-bound dot(), dotMap(), and dotExplain()**
- **Versioned Flutter wire envelope — deterministic JSON-safe recipe plus retained dropped/capability metadata for a future Dart consumer**
- **Flutter recipe wire helpers — createFlutterRecipeWire() and serializeFlutterRecipeWire() from @hua-labs/dot/flutter produce deterministic recipe data**
- **dotExplain() — resolves styles + returns DotCapabilityReport (dropped, approximated, capabilities per property)**
- **CAPABILITY_MATRIX — static map of utility family → target → support level (native/approximate/recipe-only/plugin-backed/unsupported)**
- **PROPERTY_TO_FAMILY — static map of CSS property → utility family for capability lookup**
- **getCapability(property, target, value?) — programmatic per-property capability query**
- **getDotAxCatalog() — package-owned read-only AX catalog derived from capability metadata for AI/tooling guidance**
- **createDotConfig() — token overrides (colors, spacing, borderRadius, fontSize, gridCols, breakpoints, remBase, etc.)**
- **CSS variable bridge — built-in semantic names plus custom mappings; application CSS supplies variable values**
- **strictMode — throws on unknown tokens; warnUnknown — dev console.warn**
- **createDot(config) — captured per-instance configuration, caches, bound variants and namespaced class/SSR collection; legacy global APIs remain available**
- **Deeply readonly plain results — nested target/state/variant values are frozen; structuredClone and JSON-safe copies are writable**
- **2-layer FIFO cache — input-level (500) + token-level (1000) caching**
- **clearDotCache() — clear borrowed-result input/token caches; createDotConfig already creates fresh caches**
- **Build-time codegen subpath and dot-codegen CLI — explicit definitions to bounded SwiftUI/Compose source mappings; scalar transform units normalize, unresolved offsets are omitted; compile with the target SDK**

## Installation

```bash
pnpm add @hua-labs/dot
```

## Quick Start

```tsx
import { dot, dotMap, dotExplain, createDotConfig, adaptFlutter,
         CAPABILITY_MATRIX, PROPERTY_TO_FAMILY } from '@hua-labs/dot';

// Basic usage
const style = dot('p-4 flex items-center bg-primary-500 text-white rounded-lg');
// { padding: '16px', display: 'flex', alignItems: 'center', ... }

// React Native target (explicit)
dot('p-4 rounded-lg shadow-lg rotate-45', { target: 'native' });
// { padding: 16, borderRadius: 8, shadowColor: '#000000', ..., transform: [{ rotate: '45deg' }] }

// React Native via native subpath (auto target)
// import { dot } from '@hua-labs/dot/native';
// dot('p-4 rounded-lg') → { padding: 16, borderRadius: 8 }

// Flutter target → FlutterRecipe
const recipe = dot('p-4 bg-blue-500 rounded-lg', { target: 'flutter' });
// { padding: { top: 16, right: 16, bottom: 16, left: 16 },
//   decoration: { color: '#0079b1', borderRadius: { topLeft: 8, ... } } }

// adaptFlutter() directly
adaptFlutter({ padding: '16px', backgroundColor: '#3b82f6', borderRadius: '8px' });
// → FlutterRecipe

// Flutter pre-bound entry + versioned JSON wire data
// import { dot, createFlutterRecipeWire, serializeFlutterRecipeWire }
//   from '@hua-labs/dot/flutter';
// dot('p-4 rounded-lg') → FlutterRecipe
// serializeFlutterRecipeWire(createFlutterRecipeWire('p-4 cursor-pointer'))
// → deterministic hua.dot.flutter.recipe v1 JSON (recipe data, not widgets)

// Gradient
dot('bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500');
// { backgroundImage: 'linear-gradient(to right, #0079b1, #8650c5, #b33b8a)' }

// Dark mode
dot('bg-white dark:bg-gray-900', { dark: true });
// { backgroundColor: '#121418' }

// Responsive (mobile-first cascade)
dot('p-4 md:p-8 lg:p-12', { breakpoint: 'lg' });
// { padding: '48px' }

// Custom breakpoints
createDotConfig({ breakpoints: ['tablet', 'desktop'] });
dot('p-4 tablet:p-8', { breakpoint: 'tablet' });
// { padding: '32px' }

// State variants (hover/focus/active)
dotMap('bg-white hover:bg-gray-100 focus:bg-gray-200');
// { base: { backgroundColor: '#ffffff' }, hover: { backgroundColor: '#dee1e4' }, focus: { backgroundColor: '#c1c4c8' } }

// Ring + shadow composition (merged into one boxShadow string)
dot('ring-2 shadow-md');
// { boxShadow: '0 0 0 2px ..., 0 4px 6px -1px rgba(0,0,0,0.1)' }

// Capability reporting
dotExplain('p-4 blur-md grid grid-cols-3', { target: 'native' });
// { styles: { padding: 16 }, report: { _dropped: ['filter','gridTemplateColumns'], _capabilities: {...} } }

// Capability matrix lookup
CAPABILITY_MATRIX['gradient'];  // { web: 'native', native: 'unsupported', flutter: 'recipe-only' }
PROPERTY_TO_FAMILY['backgroundImage'];  // 'gradient'

// Interactivity
dot('cursor-pointer select-none pointer-events-auto');
// { cursor: 'pointer', userSelect: 'none', pointerEvents: 'auto' }

// Arbitrary values
dot('w-[300px] bg-[#ff0000] p-[2rem]');
// { width: '300px', backgroundColor: '#ff0000', padding: '2rem' }

// Opacity modifier
dot('bg-primary-500/50 text-gray-900/80');
// { backgroundColor: 'rgb(43 108 214 / 0.5)', color: 'rgb(18 20 24 / 0.8)' }

// Ring (focus ring styling)
dotMap('ring-2 focus:ring-blue-500');
// { base: { boxShadow: '0 0 0 2px var(--color-ring)' }, focus: { boxShadow: '0 0 0 2px #0079b1' } }

// Space + line-clamp
dot('flex flex-col space-y-4 line-clamp-3');
// { display: 'flex', flexDirection: 'column', rowGap: '16px', overflow: 'hidden', ... }

// Negative values + transform accumulation
dot('-m-4 rotate-45 scale-110');
// { margin: '-16px', transform: 'rotate(45deg) scale(1.1)' }

// !important modifier
dot('!p-4 !bg-white');
// { padding: '16px !important', backgroundColor: '#ffffff !important' }

// Custom tokens
createDotConfig({
  theme: { colors: { brand: { 500: '#6630E6' } }, spacing: { '18': '72px' } },
});
dot('bg-brand-500 p-18');
// { backgroundColor: '#6630E6', padding: '72px' }

```

## API

| Export | Type | Description |
|--------|------|-------------|
| `parse` | function |  |
| `CAPABILITY_MATRIX` | component | Static constant: Record<string, Partial<Record<DotTarget, CapabilityLevel>>>. Maps utility family name (e.g. 'gradient', 'filter') to support level per target. Support levels: 'native' | 'approximate' | 'recipe-only' | 'plugin-backed' | 'unsupported'. |
| `PROPERTY_TO_FAMILY` | component | Static constant: Record<string, string>. Maps CSS property name (e.g. 'backgroundImage') to utility family name (e.g. 'gradient') for use with CAPABILITY_MATRIX. |
| `getCapability` | function | getCapability(property, target, value?) → CapabilityLevel. Programmatic per-property capability query. Checks value-level overrides first (e.g. display:flex is 'native' on RN), then family-level lookup. |
| `DOT_AX_CATALOG_SCHEMA_VERSION` | component |  |
| `DOT_AX_CATALOG_SOURCE_PACKAGE` | component |  |
| `DOT_AX_TARGETS` | component |  |
| `DOT_AX_SURFACES` | component |  |
| `dotAxCatalog` | function |  |
| `getDotAxCatalog` | function | getDotAxCatalog() → DotAxCatalog. Read-only family-level AX guidance derived from CAPABILITY_MATRIX / PROPERTY_TO_FAMILY, with ring/divide composition metadata. JSON-serializable without executing dot() or dotExplain(); does not certify every value/unit, CSS cascade or target renderer. |
| `adaptNative` | function | Convert web CSSProperties to RN StyleSheet format. px→number, transform→array, boxShadow→RN shadow props, 45+ unsupported props silently dropped. Unitless lineHeight multiplies the converted fontSize, including rem values. Supports warnDropped option for dev warnings. |
| `_resetNativeWarnings` | function | Reset native adapter warning dedup set. For testing only. |
| `adaptWeb` | function | Identity adapter for web — returns input as-is. Used for symmetry with adaptNative. |
| `adaptFlutter` | function | Convert web CSSProperties to FlutterRecipe — structured output mapping to Flutter widget composition (BoxDecoration, EdgeInsets, TextStyle, Matrix4, etc.). Options: { remBase?: number }. Supported px/rem/em lineHeight lengths become height multipliers relative to converted fontSize (fallback remBase); em retains the existing remBase convention, not browser inheritance. Gradient backgroundImage is mapped to FlutterGradient inside decoration. |
| `dotCx` | function | Join non-empty string arguments, ignoring falsy values. No nested arrays/object-map grammar, token merging or style computation. |
| `dotVariants` | function | CVA-style variant system. Accepts base, variants, defaultVariants, compoundVariants. Returns function that produces StyleObject. |
| `DeepReadonly` | type |  |
| `StyleObject` | type |  |
| `DotToken` | type |  |
| `DotUserConfig` | type |  |
| `DotConfig` | type |  |
| `DotOptions` | type |  |
| `DotTarget` | type |  |
| `DotState` | type |  |
| `DotStyleMap` | type |  |
| `ResolverFn` | type |  |
| `ResolvedTokens` | type |  |
| `RNStyleObject` | type |  |
| `RNStyleValue` | type |  |
| `RNTransformEntry` | type |  |
| `RNShadowOffset` | type |  |
| `CapabilityLevel` | type |  |
| `TargetCapability` | type |  |
| `DotCapabilityReport` | type |  |
| `DotAxCatalog` | type |  |
| `DotAxCatalogEntry` | type |  |
| `DotAxCategory` | type |  |
| `DotAxComposition` | type |  |
| `DotAxCompositionKind` | type |  |
| `DotAxSurface` | type |  |
| `DotAxSurfaceSupport` | type |  |
| `DotAxSurfaceSupportLevel` | type |  |
| `DotAxTarget` | type |  |
| `DotAxTargetSupport` | type |  |
| `DotAxTargetSupportMap` | type |  |
| `AdaptNativeOptions` | type |  |
| `AdaptFlutterOptions` | type |  |
| `FlutterRecipe` | type |  |
| `FlutterDecoration` | type |  |
| `FlutterEdgeInsets` | type |  |
| `FlutterConstraints` | type |  |
| `FlutterLayout` | type |  |
| `FlutterFlexChild` | type |  |
| `FlutterPositioning` | type |  |
| `FlutterTextStyle` | type |  |
| `FlutterTransform` | type |  |
| `FlutterBoxShadow` | type |  |
| `FlutterBorderSide` | type |  |
| `FlutterBorderRadius` | type |  |
| `VariantProps` | type |  |
| `DotVariantsConfig` | type |  |
| `DotVariantsFn` | type |  |
| `CompoundVariant` | type |  |
| `VariantShape` | type |  |
| `dot` | const | Convert utility string to flat style object. Type-safe overloads narrow return type by target literal: dot(input, { target: 'native' }) → RNStyleObject, dot(input, { target: 'flutter' }) → FlutterRecipe, dot(input) → StyleObject. Options: { dark?: boolean, breakpoint?: string, target?: 'web' | 'native' | 'flutter' } |
| `dotMap` | const | Convert utility string to style map with state variants. Same type-safe overloads as dot(). Returns { base, hover?, focus?, active?, 'focus-visible'?, 'focus-within'?, disabled? }. Native/Flutter typography states use selected base font/leading as conversion context; font-size changes emit recomputed leading without copying unrelated base properties. Web deltas stay CSS. Merge Flutter textStyle fields explicitly. Each state is relative to base, not other states or later consumer overrides. |
| `dotExplain` | const | Resolve styles and target adapter diagnostics: DotExplainResult { styles, report: { _dropped?, _approximated?, _capabilities?, _details? } }. Web returns an empty report, not CSS value validation or browser feature detection. Family support and concrete output do not prove target rendering. |
| `createDotConfig` | const | Replace module-global configuration with defaults deeply merged with this argument and create fresh resolution caches; not an incremental merge into the previous config or request-local state. Accepts theme, runtime target, breakpoints, remBase, cache settings, strictMode and warnUnknown. Public/older class builds keep explicit syncClassConfig after setup; internal #3168 collecting dotClass/dotCSS follow active global config automatically, with explicit sync retained as a cache/emission reset. No public fixed version is selected. Recreate legacy variant factories after setup; captured createDot instances remain independent. |
| `clearDotCache` | const | Clear input and token caches. The public configuration setter already creates fresh caches. Returned cached styles must not be mutated. |
| `getDotConfigVersion` | const | Platform configuration revision used to invalidate cached styles after global Dot configuration changes. |
| `createDot` | function | Capture configuration without caller aliases; own root/state/cache/variants and deterministic config-namespaced class/SSR collection. No global swaps or instance setter. Use instance dotRunInScopeAsync per overlapping Node request; CSS variables stay live without rebuilding. Deep readonly plain results are frozen: strict writes throw, sloppy writes cannot change cached values; structuredClone/JSON-safe copies stay writable. See Detailed Guide: Isolated engine instances. |
| `semanticVars` | function | Generate semantic color token mappings for use with createDotConfig. Maps token names to CSS variable references (e.g. 'background' → 'var(--color-background)'). Accepts an optional { prefix } object as the first argument to override the default '--color' prefix. |

## Detailed Guide

[Detailed Guide](./DETAILED_GUIDE.md) — Flutter entry, recipe wire, target boundaries, and advanced style-engine guidance.

The Detailed Guide is included in the package tarball.

## Web migration ownership

Use dot() for style data and @hua-labs/dot/class for DOM CSS rules; a UI
component's dot prop belongs to its own declared render contract. Keep
existing DOM CSS/CSS Modules and dynamic style. UI WebStylesProvider does
not collect bare DOM dotClass SSR output: use the request scopes in the
[Detailed Guide](./DETAILED_GUIDE.md#request-scopes-and-configuration) and
include returned CSS in that response. The selected UI package's Web Styles
Migration guide separates its provider/CSS setup, compatibility classDot,
historical public pins and candidate source. A workspace version, MCP tool
result or source import is not tarball/installed-browser release proof.

## Native source generation

`@hua-labs/dot/codegen` exposes extraction, IR conversion and Swift/Compose
emitters. Use explicit JSON string definitions and identifier-safe names:
`dot-codegen --target swift --input styles.json --output Generated`.
Compile the emitted source with your target SDK. TS/JS extraction is a
lexical pattern scan, not import-aware AOT. Native source generation is
not a renderer or full CSS translation; see the packed detailed guide for
supported mappings, CLI flags, global configuration and target limitations.
Swift/Compose modifiers and palettes preserve concrete CSS 3/4/6/8-digit
hex colors and transparent, including RGBA alpha. Absolute RGB functions
normalize finite numeric/percentage channels and alpha to bounded sRGB.
Context-dependent CSS
colors still require caller resolution; generated text is not device proof.

## Class CSS and SSR

Import `dotClass`, `dotCSS`, `dotRunInScopeAsync`, and `syncClassConfig` from
`@hua-labs/dot/class`. For concurrent Node rendering, wrap each request in
`await dotRunInScopeAsync(async () => dotClass('p-4', { naming: 'atomic' }))`
and include that result's `css` in its response. Unscoped `dotFlush()` is a
serial collector, not request isolation. AsyncLocalStorage requires Node's
`process.getBuiltinModule`; unsupported hosts fall back to shared collection.
Public/older class installations retain explicit `syncClassConfig()` after
global setup. Internal #3168 global collecting `dotClass`/`dotCSS` instead
follow active global configuration on each call; explicit sync still clears
compilation/cache and emission state. No public version containing that
change is selected here; verify the installed artifact before omitting sync.
Legacy theme configuration remains global; use captured `createDot(config)`
instances for independent configs and each instance's request collector for
concurrent SSR. See the packed detailed guide for sync
scopes, atomic precedence, browser injection and configuration limits.

## Consumer contracts and limitations

`dot()`/`dotMap()` cache hits retain deeply readonly, recursively frozen plain
objects/arrays, including nested native/Flutter and variant values. Strict
writes throw; sloppy assignments may do nothing, but cannot corrupt another
consumer. Spread web properties, copy nested fields, or use structuredClone
and JSON-safe copying before editing. Caller inputs are copied, not frozen.
`createDotConfig()` replaces config using
defaults plus its argument and clears caches; it is module-global, not
request-local. `semanticVars()` only creates references, not CSS definitions.

The application supplies semantic CSS variables, fonts and animation
keyframes. Undefined `--color-ring` can invalidate a combined shadow;
`animate-spin` requires installed `@keyframes spin`. Inline CSSOM assignment
does not accept an `!important` suffix; use generated class CSS or an explicit
CSS priority setter. An empty web capability report is not browser detection.

`dotCx` accepts strings/falsy values, not nested arrays or object maps.
Ring width/color parts compose independently with the shadow layer;
`ring-offset-*` maps to outlineOffset. See the
Detailed Guide for target-specific constraints rather than inferring full
Tailwind/clsx/native renderer parity.

## Editor authoring and agent discovery

Installed Dot 0.3.0 supports the existing root and class APIs; it has
no `@hua-labs/dot/authoring` export. An editor can use the new authoring
entry only when its selected tarball declares it:

```ts
import { createDotAuthoring } from "@hua-labs/dot/authoring";
const catalog = createDotAuthoring();
const suggestions = catalog.getCompletionsForPrefix("md:p-");
```

This catalog resolves project completion data; it does not render or
install CSS. MCP consumers start with `tools/list`. Published
`dot-mcp@0.2.0` exposes `dot_complete` for suggestions. If the selected
adapter exposes `dot_discover` and `dot_css`, use them to inspect
candidate capabilities and CSS. The editor subpath is a separate API. Check runtime values
and target rendering independently.

## AI / Operator Guide

`@hua-labs/dot` is intentionally not a full Tailwind runtime. AI agents and advanced operators should read [`AI_GUIDE.md`](./AI_GUIDE.md) before claiming cross-platform support, adding new token families, or using dot for responsive/state/motion-heavy UI.

## Related Packages

- [`@hua-labs/hua`](https://www.npmjs.com/package/@hua-labs/hua)
- [`@hua-labs/ui`](https://www.npmjs.com/package/@hua-labs/ui)
- [`@hua-labs/dot-aot`](https://www.npmjs.com/package/@hua-labs/dot-aot)

## License

MIT — [HUA Labs](https://hua-labs.com)
