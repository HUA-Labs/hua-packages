# @hua-labs/dot — Detailed Guide

## Supported environment and first run

The install commands pin a reproducible baseline. Core 0.4.1 pairs with
AOT 0.3.1, LSP 0.2.1 and MCP 0.3.1. The candidate set is Core 0.5.0, AOT 0.3.2, LSP 0.3.0 and MCP 0.3.2.
Check availability before upgrading. Run
`npm ls @hua-labs/dot @hua-labs/dot-aot @hua-labs/dot-lsp @hua-labs/dot-mcp`
in each installation. Updating the app alone can leave tools resolving
tokens with a different Core.
Use the local dot-codegen binary from the same Core as the runtime.

Use Node.js `^24.22.3 || ^26.13.1` for this release. Run `node --version`
in the process that will install or run the package.

```sh
npm install --engine-strict --save-exact @hua-labs/dot@0.4.1
```

Continue to [Installation & Configuration](#installation--configuration) for setup and examples.

Complete technical reference for the cross-platform style engine.

---

## Table of Contents

1. [Architecture](#architecture)
2. [Installation & Configuration](#installation--configuration)
3. [Core API](#core-api)
4. [Resolver Modules](#resolver-modules)
5. [Adapters](#adapters)
6. [Variant System](#variant-system)
7. [Class Mode](#class-mode)
8. [Capability System](#capability-system)
9. [Advanced Features](#advanced-features)
10. [Caching](#caching)
11. [Build-time Code Generation](#build-time-code-generation)
12. [Type Reference](#type-reference)

---

## Architecture

```
Input string
    │
    ▼
 parser.ts          — tokenizes "p-4 dark:bg-gray-900 md:flex" into DotToken[]
    │
    ▼
 resolver.ts         — dispatches each token to the matching resolver module
    │
    ▼
 [26 resolver modules]  — spacing, color, typography, layout, border, flexbox,
                          grid, shadow, ring, filter, backdrop, transform,
                          animation, transition, opacity, z-index, positioning,
                          gradient, line-clamp, interactivity, divide, object-fit,
                          table, list, scroll, outline
    │
    ▼
 index.ts (dot/dotMap)  — merges resolved layers in correct cascade order
    │                      (base → sm → md → lg → dark → dark:sm → ...)
    │
    ├─ adaptWeb()        — identity, returns merged StyleObject as-is
    ├─ adaptNative()     — px→number, transform→array, boxShadow→RN shadow props,
    │                      45+ unsupported props silently dropped
    └─ adaptFlutter()    — StyleObject → FlutterRecipe (BoxDecoration, EdgeInsets,
                           TextStyle, Matrix4, FlutterConstraints, ...)
```

The resolver pipeline is synchronous with no DOM or Dimensions API access.
Configuration, cached return objects and warning deduplication are module-local
state; the class entry additionally injects browser CSS or collects server CSS.
It is not a request-isolated pure function across configuration changes.

---

## Installation & Configuration

Install the pinned release in [Supported environment and first run](#supported-environment-and-first-run), then configure the engine as needed.

### Default usage (no config needed)

```ts
import { dot } from "@hua-labs/dot";

dot("p-4 flex items-center bg-primary-500 text-white rounded-lg");
```

### createDotConfig — full options

```ts
import { createDotConfig } from "@hua-labs/dot";

createDotConfig({
  // Default output target. Overridable per-call via options.target.
  // Defaults to 'web'.
  runtime: "web",

  // Token overrides — deep-merged with built-in defaults.
  theme: {
    colors: {
      brand: { 500: "#6630E6", 700: "#4A1FA8" },
    },
    spacing: {
      "18": "72px",
      "22": "88px",
    },
    borderRadius: {
      xl: "16px",
    },
    fontSize: {
      display: "3.5rem",
    },
    fontWeight: {
      black: 900,
    },
    fontFamily: {
      brand: "'Inter', sans-serif",
    },
    lineHeight: {
      relaxed: "1.75",
    },
    letterSpacing: {
      widest: "0.15em",
    },
    shadows: {
      card: "0 4px 12px rgba(0,0,0,0.08)",
    },
    gridCols: {
      "7": "repeat(7, minmax(0, 1fr))",
    },

    // Semantic color tokens — mapped to CSS variables.
    // Option 1: string[] — auto-maps to var(--color-{name})
    semanticColors: ["sidebar", "sidebar-foreground", "chart-1"],
    // Option 2: Record<string, string> — explicit variable references
    // semanticColors: { brand: 'var(--my-brand)', accent: 'var(--theme-accent)' }

    // Override CSS variable prefix for shorthand form. Defaults to '--color'.
    semanticPrefix: "--color",
  },

  // Custom breakpoint names in mobile-first order.
  // Defaults to ['sm', 'md', 'lg', 'xl', '2xl'].
  breakpoints: ["sm", "md", "lg", "xl", "2xl"],

  // Min-width values for custom breakpoints (used by class mode @media rules).
  // Merged with defaults.
  breakpointWidths: {
    tablet: "900px",
    desktop: "1280px",
  },

  // rem base for px↔rem/em conversion in native and flutter adapters.
  // Defaults to 16.
  remBase: 16,

  // Enable caching. Defaults to true.
  cache: true,

  // Input cache capacity (Layer 1). Defaults to 500.
  cacheSize: 500,

  // Throw on unknown tokens. Defaults to false.
  strictMode: false,

  // console.warn on unknown tokens. Defaults to true in NODE_ENV=development.
  warnUnknown: false,
});
```

`createDotConfig` replaces the current configuration with defaults plus the supplied
overrides and creates fresh input/token caches. It does not incrementally merge
with the previous call. `createDotConfig()` restores defaults. Configuration is
shared by consumers of that module instance, not request-local. Do not mutate the
returned config/tokens directly; call the public setter instead. Class consumers on 0.3.0 keep explicit `syncClassConfig()` after setup.
Version 0.4.0 lets global collecting `dotClass`/`dotCSS`
read the active configuration automatically; see the
[version-scoped class setup](#request-scopes-and-configuration) before omitting sync.

---

## Core API

### dot(input, options?)

Converts a utility string to a style object.

```ts
function dot(
  input: string | undefined | null,
  options?: DotOptions,
): StyleObject;
// Overloads narrow the return type by target literal:
function dot(input, options: { target: "native" }): RNStyleObject;
function dot(input, options: { target: "flutter" }): FlutterRecipe;
```

**Options:**

| Option       | Type                             | Description                                                               |
| ------------ | -------------------------------- | ------------------------------------------------------------------------- |
| `dark`       | `boolean`                        | Apply `dark:` variant classes                                             |
| `breakpoint` | `string`                         | Active breakpoint for mobile-first cascade (`'sm'`, `'md'`, `'lg'`, etc.) |
| `target`     | `'web' \| 'native' \| 'flutter'` | Override the global runtime for this call                                 |

```ts
// Web — returns CSSProperties-compatible object
dot("p-4 flex items-center");
// { padding: '16px', display: 'flex', alignItems: 'center' }

// Native — px values become numbers
dot("p-4 rounded-lg", { target: "native" });
// { padding: 16, borderRadius: 8 }

// Flutter — returns FlutterRecipe
dot("p-4 bg-blue-500", { target: "flutter" });
// { padding: { top: 16, ... }, decoration: { color: '#0079b1' } }

// Dark mode
dot("bg-white text-black dark:bg-gray-900 dark:text-white", { dark: true });
// { backgroundColor: '#121418', color: '#ffffff' }

// Responsive — mobile-first, cascades up to the active breakpoint
dot("p-2 sm:p-4 md:p-6 lg:p-8", { breakpoint: "md" });
// { padding: '24px' }  (base + sm + md applied)

// Null/undefined safe — returns {}
dot(null);
dot(undefined);
dot("  ");
```

### Tabular numerals on web

Use `dot("tabular-nums")` for an inline style or
`dotClass("tabular-nums")` for generated CSS on an existing number cell.
Both emit `font-variant-numeric: tabular-nums`. Numeric glyph alignment
depends on the font's tabular figures.

Dot MCP 0.3.0's `dot_validate` recognizes the token and
`dot_resolve` returns `fontVariantNumeric: "tabular-nums"` for web.

| Target | Output for `tabular-nums` |
| --- | --- |
| Web inline and CSS | `font-variant-numeric: tabular-nums` |
| React Native Text | `dotText().style.fontVariant: ["tabular-nums"]` |
| Native style-only | `dot()` and Box omit the property. The Native target report lists `fontVariantNumeric` as dropped. |
| Flutter | `textStyle.fontFeatures: ["tnum"]` in the recipe and wire. The consumer applies it to a Flutter Text style. |
| BIT | No Figma mapping. |

Use `<Text dot="tabular-nums">111</Text>` from `@hua-labs/ui/native`.
Explicit React Native Text style can override `fontVariant`. The default
Web SDUI Text accepts the same token in V1 `style.tokens`.

For Flutter, generate the wire with
`serializeFlutterRecipeWire(createFlutterRecipeWire("tabular-nums"))`
from `@hua-labs/dot/flutter`. A Text consumer reads
`recipe.textStyle.fontFeatures` and maps `"tnum"` to
`const FontFeature.tabularFigures()` (from `dart:ui`) in its
`TextStyle.fontFeatures`. Generic Flutter layout renderers must opt in to
this recipe field.

```dart
import 'dart:convert';
import 'package:flutter/widgets.dart';

Text tabularText(String wireJson, String value) {
  final wire = jsonDecode(wireJson) as Map<String, dynamic>;
  final features = wire['recipe']['textStyle']['fontFeatures'] as List;
  return Text(
    value,
    style: TextStyle(
      fontFeatures: [
        if (features.contains('tnum')) const FontFeature.tabularFigures(),
      ],
    ),
  );
}
```

### dotMap(input, options?)

Same signature and type overloads as `dot()`. Resolves state variants into separate style objects instead of ignoring them.

```ts
function dotMap(
  input: string | undefined | null,
  options?: DotOptions,
): DotStyleMap<StyleObject>;
```

State variants: `hover:`, `focus:`, `active:`, `focus-visible:`, `focus-within:`, `disabled:`

Within each state, layers follow the same cascade as `dot()`: unprefixed,
active breakpoints in configured order, then (in dark mode) dark and dark
breakpoints. Thus `md:hover:p-8 hover:p-4` and the reverse order both produce
`hover.padding: '32px'` at `md`. Within one layer, the last conflicting utility
wins. States remain separate; the consumer chooses which states to apply.
This does not change component error-first policy or the explicit
`base → state → dot → style` override order used by HUA UI consumers.

For native and Flutter targets, each typography state uses its selected base
font size and line height as conversion context. A state that changes only
font size also emits the recomputed line height; a state that changes only
leading does not redundantly override the base font size. Web deltas remain
ordinary CSS and do not gain these numeric conversion fields.

#### Target state typography

```ts
import { createDotConfig, dotMap } from "@hua-labs/dot/native";
import { dotMap as flutterMap } from "@hua-labs/dot/flutter";

createDotConfig({ theme: { fontSize: { policy: "1.5rem", large: "2rem" } } });
const styles = dotMap("text-policy leading-normal hover:text-large");
const hovered = { ...styles.base, ...styles.hover };
// { fontSize: 32, lineHeight: 48 }; styles.base remains 24 / 36.
const recipe = flutterMap("text-policy hover:leading-normal");
const hoveredText = { ...recipe.base.textStyle, ...recipe.hover?.textStyle };
// { fontSize: 24, height: 1.5 }; merge recipe text fields, not just top-level objects.
```

Each state is computed against base, not against another active state or a
consumer's later explicit override. Combining independent typography states,
external inherited fonts, and Flutter recipe application remains consumer-owned.
This is numeric recipe behavior, not proof of an RN/Flutter renderer or device.
`dotVariants()` retains its separately documented shallow property merge.

```ts
const styles = dotMap("bg-white hover:bg-gray-100 focus:ring-2 disabled:opacity-50");
// {
//   base: { backgroundColor: '#ffffff' },
//   hover: { backgroundColor: '#dee1e4' },
//   focus: { boxShadow: '0 0 0 2px var(--color-ring)' },
//   disabled: { opacity: 0.5 },
// }

// React usage — attach styles via event handlers
function Button({ children }) {
  const [hovered, setHovered] = useState(false);
  const s = dotMap("bg-primary-500 hover:bg-primary-700 focus:ring-2");
  return (
    <button
      style={{ ...s.base, ...(hovered ? s.hover : {}) }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {children}
    </button>
  );
}
```

### Border variables: explicit color or width

Use the semantic token `border-input` for the input border. It resolves to
`var(--color-input)`; the HUA UI recommended theme maps that to
`--hua-ui-semantic-input`. Compile that theme with its Tailwind processor;
its `@theme` input is not standalone browser CSS.

An arbitrary variable has no intrinsic color/length type. For compatibility,
`border-[var(--custom)]` remains a **width**, regardless of the variable name.
Use additive, border-local explicit forms when the kind is ambiguous:

```ts
dot(
  "border-solid border-width-[var(--stroke-size)] border-color-[var(--stroke-tone)]",
);
// { borderStyle: 'solid', borderWidth: 'var(--stroke-size)', borderColor: 'var(--stroke-tone)' }
dotMap("focus:border-x-color-[var(--focus-tone)]");
// focus: { borderLeftColor: 'var(--focus-tone)', borderRightColor: 'var(--focus-tone)' }
```

The explicit forms also support `t/r/b/l/x/y` sides, for example
`border-t-width-[var(--stroke-size)]`. They reuse arbitrary-value validation;
they do not infer a variable's runtime type, sanitize an invalid CSS value into
a valid one, or add a general `color:` parser hint. The browser must resolve a
valid color or length and a border style must be present for a visible border.
This contract is verified for the public Web `dot()`/`dotMap()` entry; native
variable evaluation and AOT/LSP/MCP support are not implied.

### dotExplain(input, options?)

Resolves styles and returns a capability report. Useful for debugging cross-platform compatibility.

```ts
interface DotExplainResult {
  styles: StyleObject | RNStyleObject | FlutterRecipe;
  report: DotCapabilityReport;
}

dotExplain("p-4 blur-md grid grid-cols-3 transition-all", { target: "native" });
// {
//   styles: { padding: 16 },
//   report: {
//     _dropped: ['filter', 'gridTemplateColumns', 'transitionProperty', ...],
//     _approximated: ['display'],
//     _capabilities: { filter: 'unsupported', display: 'approximate', ... }
//   }
// }
```

For `target: 'web'`, the report is empty `{}`: no target adaptation report is
produced. This is not browser feature detection or proof that a utility resolved.
Unknown tokens can still produce no style; `strictMode`/`warnUnknown` control that
boundary. CSS variables, fonts, animation keyframes and browser support remain
consumer dependencies.

### parse(input)

The public tokenizer returns `DotToken[]` with raw text, prefix/value, variants,
negative and important flags. It does not resolve values or validate browser
support. Use `dot`/`dotExplain` for resolution; a successfully parsed token can
still be unsupported. Bracketed values preserve embedded punctuation.

---

## Resolver Modules

Each module handles a group of Tailwind-inspired utility prefixes, not every
Tailwind spelling or plugin. For example, isolation is `isolate`, and the solid
outline utility is `outline` (not `outline-solid`).

| Module          | Handles                                                                                                                                                                                         |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `spacing`       | `p-`, `m-`, `px-`, `py-`, `pt-`, `pr-`, `pb-`, `pl-`, `gap-`, `gap-x-`, `gap-y-`, `space-x-`, `space-y-`                                                                                        |
| `color`         | `bg-{color}-{shade}`, `text-{color}`, `border-{color}`, opacity modifiers `/50`                                                                                                                 |
| `typography`    | `text-{size}`, `font-{weight/family}`, `leading-`, `tracking-`, `uppercase`, `italic`, `truncate`, `text-{align}`                                                                               |
| `layout`        | `flex`, `block`, `grid`, `inline`, `hidden`, `overflow-`, `aspect-ratio-`                                                                                                                       |
| `border`        | `border`, `border-{side}`, `border-{width}`, `border-{style}`, `rounded-`, `rounded-{corner}-`                                                                                                  |
| `flexbox`       | `flex-row`, `flex-col`, `flex-wrap`, `items-`, `justify-`, `self-`, `content-`, `flex-{grow/shrink}`, `flex-basis-`, `order-`                                                                   |
| `grid`          | `grid-cols-`, `grid-rows-`, `col-span-`, `row-span-`, `col-start-`, `col-end-`                                                                                                                  |
| `shadow`        | `shadow-sm`, `shadow-md`, `shadow-lg`, `shadow-xl`, `shadow-2xl`, `shadow-none` (composes with ring into `boxShadow`)                                                                           |
| `ring`          | `ring-`, `ring-{color}`, `ring-offset-` (prepended before shadow in final `boxShadow`)                                                                                                          |
| `z-index`       | `z-0`, `z-10`, `z-20`, `z-30`, `z-40`, `z-50`, `z-auto`                                                                                                                                         |
| `positioning`   | `static`, `relative`, `absolute`, `fixed`, `sticky`, `top-`, `right-`, `bottom-`, `left-`, `inset-`                                                                                             |
| `opacity`       | `opacity-0`, `opacity-25`, `opacity-50`, `opacity-75`, `opacity-100`                                                                                                                            |
| `transform`     | `rotate-`, `scale-`, `scale-x-`, `scale-y-`, `translate-x-`, `translate-y-`, `skew-x-`, `skew-y-`, `origin-` (accumulates into single `transform` string)                                       |
| `animation`     | `animate-spin`, `animate-ping`, `animate-pulse`, `animate-bounce`                                                                                                                               |
| `transition`    | `transition-`, `duration-`, `ease-`, `delay-`                                                                                                                                                   |
| `filter`        | `blur-`, `brightness-`, `contrast-`, `grayscale-`, `hue-rotate-`, `invert-`, `saturate-`, `sepia-`, `drop-shadow-`                                                                              |
| `backdrop`      | `backdrop-blur-`, `backdrop-brightness-`, `backdrop-contrast-`, `backdrop-grayscale-`, `backdrop-hue-rotate-`, `backdrop-invert-`, `backdrop-opacity-`, `backdrop-saturate-`, `backdrop-sepia-` |
| `gradient`      | `bg-gradient-to-{r/l/t/b/tr/tl/br/bl}`, `from-`, `via-`, `to-`, position modifiers `from-10%`                                                                                                   |
| `line-clamp`    | `line-clamp-{1-6}`, `line-clamp-none`                                                                                                                                                           |
| `interactivity` | `cursor-`, `select-`, `resize-`, `pointer-events-`                                                                                                                                              |
| `divide`        | `divide-x-`, `divide-y-`, `divide-reverse` (class mode only — produces child-combinator CSS, no inline style)                                                                                   |
| `object-fit`    | `object-contain`, `object-cover`, `object-fill`, `object-none`, `object-scale-down`                                                                                                             |
| `table`         | `table`, `table-auto`, `table-fixed`, `border-collapse`, `border-separate`                                                                                                                      |
| `list`          | `list-none`, `list-disc`, `list-decimal`, `list-inside`, `list-outside`                                                                                                                         |
| `scroll`        | `scroll-smooth`, `scroll-auto`, `scroll-m-`, `scroll-p-`                                                                                                                                        |
| `outline`       | `outline-none`, `outline`, `outline-{style}`, `outline-{color}`, `outline-{width}`, `outline-offset-`                                                                                           |

> `utils.ts` is an internal helpers module, not a public resolver.

---

## Adapters

### Text overflow by target

On web, put `truncate` on a width-constrained text element for single-line
ellipsis. Use `line-clamp-2` on the text element for two lines. Both work with
inline `dot()` and with `dotClass()` when the generated CSS is loaded.

On React Native, use `<Text dot="truncate">` from `@hua-labs/ui/native` for
one line with tail ellipsis. When calling Dot directly, `dotText` from
`@hua-labs/dot/native` returns the RN style and the Text props separately.
The regular Native `dot()` style for `truncate` still has only overflow
clipping. `line-clamp-2` continues to supply a two-line limit.

The Flutter recipe and wire output for `truncate` carry
`textStyle.maxLines: 1` and `textStyle.overflow: "ellipsis"`. Map them to
Flutter `Text.maxLines` and `Text.overflow` on a width-constrained text
widget. The recipe is data for the consumer. The original CSS `whiteSpace`
and `textOverflow` properties are reported as dropped on both non-Web
targets, even when the composed utility supplies the text behavior.

Generate `wireJson` in JavaScript with
`serializeFlutterRecipeWire(createFlutterRecipeWire("truncate"))` from
`@hua-labs/dot/flutter`. This Flutter example uses that same wire for a
one-line title and an excerpt with a caller-supplied two-line limit.

```dart
import 'dart:convert';
import 'package:flutter/widgets.dart';

Text dotTruncateText(String wireJson, String value, {int? maxLines}) {
  final wire = jsonDecode(wireJson) as Map<String, dynamic>;
  final recipe = wire['recipe'] as Map<String, dynamic>;
  final style = recipe['textStyle'] as Map<String, dynamic>;
  final recipeLines = style['maxLines'];
  if (recipeLines is! int || recipeLines < 1 || style['overflow'] != 'ellipsis') {
    throw const FormatException('Expected a line limit and ellipsis');
  }

  return Text(
    value,
    maxLines: maxLines ?? recipeLines,
    overflow: TextOverflow.ellipsis,
  );
}

Widget announcementExamples(String wireJson, String announcement) {
  return SizedBox(
    width: 160,
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        dotTruncateText(wireJson, announcement),
        dotTruncateText(wireJson, announcement, maxLines: 2),
      ],
    ),
  );
}
```

The Flutter widget test covered truncation in a width-constrained Text widget.

### adaptWeb

Identity adapter. Returns the input `StyleObject` unchanged. Included for structural symmetry.

```ts
import { adaptWeb } from "@hua-labs/dot";
adaptWeb({ padding: "16px" }); // → { padding: '16px' }
```

### adaptNative

Converts a web `StyleObject` to a React Native `StyleSheet`-compatible object.

```ts
import { adaptNative } from "@hua-labs/dot";

adaptNative({
  padding: "16px",
  borderRadius: "8px",
  transform: "rotate(45deg)",
});
// { padding: 16, borderRadius: 8, transform: [{ rotate: '45deg' }] }
```

**Conversion rules:**

- `px` values → plain numbers (`padding: '16px'` → `padding: 16`)
- `rem`/`em` → multiplied by `remBase` (default 16) then converted to number
- `transform` string → array of `{ fnName: value }` entries
- `boxShadow` → `{ shadowColor, shadowOffset, shadowOpacity, shadowRadius, elevation }`
- `objectFit` → `resizeMode` (`cover`, `contain`, `stretch`, `center`)
- `WebkitLineClamp` → `numberOfLines`
- `display` → only `'flex'` and `'none'` pass through
- `opacity` → concrete number/percentage normalized and clamped to 0–1
- `flexGrow`, `flexShrink` → `parseFloat`
- `zIndex`, `order` → `parseInt`
- `lineHeight` unitless multiplier → absolute pixels (converted `fontSize * multiplier`, including a configured rem font size)
- CSS custom properties (`--*`) → dropped
- CSS variable values (`var(...)`) → dropped
- **45+ unsupported props dropped silently** — see full list: animation, transition, backdropFilter, cursor, outline, grid\*, filter, userSelect, float, clear, isolation, table/border-collapse/list-style/scroll-\*, willChange, touchAction, textIndent, wordBreak, backgroundImage, backgroundClip, overflow-x/y, visibility

#### Opacity scalars

Configured opacity tokens retain their CSS spelling on the web. Native output,
Flutter recipes/wire and codegen IR convert finite numbers and percentages to
0–1, including decimal/sign/exponent spellings, and clamp out-of-range values
like browser computed opacity. Existing default opacity tokens are unchanged.

```ts
import { createDotConfig, dot } from "@hua-labs/dot";
import { dot as nativeDot } from "@hua-labs/dot/native";
import { createFlutterRecipeWire } from "@hua-labs/dot/flutter";
import { resolveToIR } from "@hua-labs/dot/codegen";

createDotConfig({ theme: { opacity: { translucent: "50%" } } });
dot("opacity-translucent"); // { opacity: "50%" }
nativeDot("opacity-translucent"); // { opacity: 0.5 }
createFlutterRecipeWire("opacity-translucent").recipe.opacity; // 0.5
resolveToIR([{ name: "translucent", input: "opacity-translucent" }])[0].opacity; // 0.5
createDotConfig();
```

Expressions (`calc`, `var`), inherited keywords, malformed units and nonfinite
values are omitted from native/Flutter/IR instead of interpreting a numeric
prefix; Flutter retains its dropped-property metadata. The web resolver still
passes configured CSS through for the browser to interpret. This is scalar data
conversion, not proof of target rendering, compositing, inherited context or
animation. Swift/Compose emit the normalized IR opacity; direct caller-authored
IR remains caller-owned. Color alpha and flex scalars are separate contracts.

**Options:**

```ts
interface AdaptNativeOptions {
  remBase?: number; // default 16
  warnDropped?: boolean; // emit console.warn for dropped props (once per property)
}
```

The RN subpath (`@hua-labs/dot/native`) auto-sets `target: 'native'` without needing explicit options:

```ts
import { dot } from "@hua-labs/dot/native";
dot("p-4 rounded-lg"); // → RNStyleObject automatically
```

Metro resolves the `react-native` conditional export automatically.

#### Native flex shorthand members

The native adapter expands the built-in `flex-1`, `flex-auto`, `flex-initial`
and `flex-none` values into `flexGrow`, `flexShrink` and `flexBasis`. It must
retain all three members: RN's numeric `flex` cannot represent CSS auto basis
or an independently specified shrink factor. This changes the output shape of
these utilities; consume the complete style object instead of reading `.flex`.

```ts
import { adaptNative } from "@hua-labs/dot";
import { dot } from "@hua-labs/dot/native";

dot("flex-auto"); // { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' }
dot("flex-initial"); // { flexGrow: 0, flexShrink: 1, flexBasis: 'auto' }
adaptNative({ flex: "2 0 1rem" }, { remBase: 20 });
// { flexGrow: 2, flexShrink: 0, flexBasis: 20 }
```

Direct three-member values accept finite nonnegative grow/shrink factors and
an auto, number/px/rem/em or percentage basis. Absolute units use the existing
fixed remBase convention. Unresolved compounds are omitted rather than taking
their first number. The direct one-number native shorthand keeps its previous
shape; two-member CSS shorthand and general CSS grammar are not newly supported.
Longhands in the same input object retain its iteration order. Separate style
merges, external inheritance and simultaneous states are not general cascade
support. Flutter/codegen flex mappings are unchanged and may lose members.
Public package and browser-reference evidence does not certify Yoga/RN/Metro
or device layout. See [React Native's flex contract](https://reactnative.dev/docs/layout-props#flex).

#### Absolute spacing shorthands

Configured padding/margin values can contain two, three or four absolute
components. Native expands these into directional longhands; Flutter recipes,
wire data and codegen IR preserve the corresponding top/right/bottom/left edges.
Single-value native spacing keeps its existing scalar shape.

```ts
import { createDotConfig, dot } from "@hua-labs/dot";
import { dot as nativeDot } from "@hua-labs/dot/native";
import { createFlutterRecipeWire } from "@hua-labs/dot/flutter";
import { resolveToIR } from "@hua-labs/dot/codegen";

createDotConfig({
  remBase: 20,
  theme: { spacing: { policy: "1rem 2rem 3rem" } },
});
dot("m-policy"); // { margin: "1rem 2rem 3rem" }
nativeDot("m-policy");
// { marginTop: 20, marginRight: 40, marginBottom: 60, marginLeft: 40 }
createFlutterRecipeWire("m-policy"); // recipe.margin uses the same four edges
resolveToIR([{ name: "sample", input: "m-policy" }], { remBase: 20 });
createDotConfig();
```

Supported components use the existing finite number/px/rem/em conversion;
units are case-insensitive and em uses the fixed `remBase` convention, not
inherited browser font size. Codegen's explicit `remBase` option is separate
from global token configuration. Negative margin values are retained. This
conversion does not validate all CSS spacing grammar or target geometry.

An unresolved multi-value shorthand (for example `10px 20%`, `10px auto` or
`10px calc(5px + 1rem)`) is omitted as a whole by these targets, while web CSS
is retained. Flutter records the property in its existing dropped metadata;
native can use its existing `warnDropped` option. Independent longhands still
apply in style-object iteration order. This is not a CSS cascade implementation,
arbitrary-value whitespace decoding, percentage layout or native device proof.

#### Absolute corner radii

A configured `borderRadius` token may contain two to four absolute circular
radii. Native output, Flutter recipe/wire and codegen IR preserve CSS corner
order: top-left, top-right, bottom-right, bottom-left. Missing third/fourth
values reuse the first/second. Equal horizontal/vertical slash lists and equal
two-axis corner longhands reduce to the same circular radii, including equivalent
absolute units. Native emits the four existing corner longhands;
a single-value radius keeps its original scalar shape.

Absolute-unit conversion can introduce floating-point roundoff: at remBase20,
`0.28rem` and `5.6px` are equivalent circular axes even when their binary numbers
differ. Axis comparison allows only scale-relative machine roundoff, with no
fixed-pixel tolerance. This also keeps equivalent converted corners uniform for
Swift's existing uniform shape. Different axes such as5.6px/5.7px, negative
lengths and unresolved values remain unsupported; tiny unequal axes are not
collapsed merely because they are small. Numeric records retain their existing
conversion precision rather than rounding every output to a new decimal policy.

```ts
import { createDotConfig, dot } from "@hua-labs/dot";
import { dot as nativeDot } from "@hua-labs/dot/native";
import { resolveToIR } from "@hua-labs/dot/codegen";

createDotConfig({
  remBase: 20,
  theme: { borderRadius: { card: "1rem 2rem 3rem" } },
});
dot("rounded-card"); // { borderRadius: "1rem 2rem 3rem" }
nativeDot("rounded-card");
// { borderTopLeftRadius: 20, borderTopRightRadius: 40,
//   borderBottomRightRadius: 60, borderBottomLeftRadius: 40 }
resolveToIR([{ name: "card", input: "rounded-card" }], { remBase: 20 })[0]
  .border?.radius;
// { topLeft: 20, topRight: 40, bottomRight: 60, bottomLeft: 40 }
createDotConfig();
```

This conversion accepts finite nonnegative number/px/rem/em components, with
case-insensitive units and the existing fixed `remBase` convention for em.
Independent corner longhands still follow style-object iteration order; this
is not a general cascade or token-order guarantee. The web resolver is unchanged.

Compound percentages/expressions, unequal slash-separated axes, negative or
invalid lists and unequal two-axis corner longhands are omitted as a whole on these
targets rather than reduced to the first number. Flutter records the dropped
property and native can use `warnDropped`. Existing single-value handling is
unchanged. Elliptical or geometry-dependent radii need a different target
representation and are not inferred here.

IR preserves all four circular corners. Compose emits its existing corner
shape fields (including its existing start/end direction convention); Swift
still emits only uniform radii and omits nonuniform ones. Neither emitted text
nor scalar records certify target rendering, RTL layout, overlapping-curve
scaling, clipping, compilers or device pixels.

#### Physical spacing replacement in utility layers

A later `padding` or `margin` shorthand replaces earlier physical side values
in the same utility layer. The selected responsive/dark layers follow the same
rule, as does each individual `dotMap` state delta. A following side utility
still overrides that side. These resolved objects feed the existing native,
Flutter and IR adapters without stale side properties.

```ts
import { dot, dotMap } from "@hua-labs/dot";

dot("p-4 pl-0 p-8"); // { padding: "32px" }
dot("p-8 pl-0"); // { padding: "32px", paddingLeft: "0px" }
dot("p-4 pl-0 md:p-8", { breakpoint: "md" }); // { padding: "32px" }
dotMap("hover:p-4 hover:pl-0 hover:p-8").hover; // { padding: "32px" }
```

This corrects stale properties in resolved utility layers; it does not normalize
arbitrary caller style objects or merge a state delta into its base. Logical
spacing, class stylesheet ordering, React's separate style-diff behavior,
external inheritance and other CSS shorthand families are outside this result.
Native/Flutter/IR outputs are data evidence, not target renderer/device proof.

#### Absolute gap axes

A configured `gap` with two finite nonnegative absolute values preserves row
and column spacing in native output and codegen IR. Compound number/px/rem/em
values use the existing configured `remBase` conversion, including the fixed
base convention for em and case-insensitive unit spellings.

```ts
import { createDotConfig, dot } from "@hua-labs/dot";
import { dot as nativeDot } from "@hua-labs/dot/native";
import { resolveToIR } from "@hua-labs/dot/codegen";

createDotConfig({ remBase: 20, theme: { spacing: { policy: "1rem 2rem" } } });
dot("gap-policy"); // { gap: "1rem 2rem" }
nativeDot("gap-policy"); // { rowGap: 20, columnGap: 40 }
resolveToIR([{ name: "spaced", input: "gap-policy" }], { remBase: 20 })[0]
  .layout; // { rowGap: 20, columnGap: 40 }
createDotConfig();
```

Scalar gap handling stays unchanged. Independent row/column longhands retain
source-object order relative to the compound gap. Multi-value percentages,
`normal`, expressions, invalid counts or negative/nonfinite members are omitted
as a whole by these two scalar consumers; they are not reduced to a numeric
prefix. Web CSS still receives the original value. This is not full CSS grammar,
layout-dependent gap resolution, inherited em or arbitrary cascade validation.

Core 0.4.1 omits Flutter layout gaps and generated stack spacing.
The 0.5.0 candidate exposes absolute gaps for the Flutter host and generated
SwiftUI and Compose parents. Apply each gap once in the parent.
See [parent spacing](./README.md#parent-spacing).
Native/IR data and browser computed styles are separate from RN/Flutter/device
geometry, target compiler, RTL or physical accessibility acceptance.

#### Configured typography units across targets

Use the existing `theme.fontSize` and `theme.lineHeight` token overrides; a
component's abstract density/font policy is not automatically mapped to tokens.

```ts
import { createDotConfig, dot } from "@hua-labs/dot";

createDotConfig({
  theme: {
    fontSize: { policy: "1.5rem" },
    lineHeight: { policy: "2rem" },
  },
});
dot("text-policy leading-normal", { target: "native" });
// { fontSize: 24, lineHeight: 36 }
dot("text-policy leading-policy", { target: "flutter" });
// textStyle: { fontSize: 24, height: 32 / 24 }
```

Web preserves the CSS values. Native emits an absolute line height. Flutter
`textStyle.height` and codegen IR `typography.lineHeight` are multipliers:
supported px/rem/em lengths are converted, then divided by the converted font
size. Without a usable font size, absolute-to-multiplier conversion uses
`remBase` (default 16). Pass codegen's explicit `remBase` conversion option when
using a different base; it is separate from `dotConfig` token configuration.

Supported length units are case-insensitive: `1.5REM`, `32PX` and mixed-case
`em` use the same numeric conversion as their lowercase spellings. This also
applies to configured spacing. Web CSS and opaque fallback identifiers retain
their original text. Uppercase viewport units follow the existing lowercase
omission policy where the target rejects them; native's verbatim `vmin` fallback
is unchanged and does not imply device support.

The existing native conversion convention treats both rem and em as multiples
of `remBase`; this is **not** browser-relative em inheritance. Percentage leading
has the bounded conversion described below. `calc()`, inherited/font-metric-dependent
line heights and device rendering are not covered by this numeric contract. In the 0.5.0 candidate, Swift uses exact absolute leading with Swift 6.2
and a matching Apple 26 SDK and runtime. Earlier environments approximate
positive extra spacing. Compose uses sp for absolute and em for relative leading. Correct recipe/IR numbers do not certify a device layout.

#### Unitless leading spellings

Native conversion recognizes CSS numeric spellings, including trailing fractional
zeros, an omitted zero before the decimal point, an explicit sign and an exponent.
They use the existing font-size context and two-decimal pixel rounding; web CSS
keeps the original text. This also applies to configured tokens and state deltas.

```ts
import { createDotConfig, dot, dotMap } from "@hua-labs/dot/native";

createDotConfig({ theme: { lineHeight: { policy: "1.50" } } });
dot("text-2xl leading-policy"); // { fontSize: 24, lineHeight: 36 }
dotMap("text-2xl leading-policy hover:text-3xl").hover;
// { fontSize: 30, lineHeight: 45 }
createDotConfig();
```

This does not add percentage/expression conversion, font inheritance, simultaneous
state merging or device rendering guarantees. Flutter/IR multiplier behavior and
the configured rem/em convention remain unchanged.

#### Absolute RGB shadow colors

Raw shadow colors using supported absolute `rgb()`/`rgba()` functions use
the same private sRGB conversion as codegen: comma or space/slash syntax,
percentage channels/alpha, finite decimal/exponent numbers, case-insensitive
function names and clamping. RGB channels are rounded to8-bit values. Native
emits hex `shadowColor` plus `shadowOpacity`; Flutter stores the equivalent
hex/rgba string; codegen IR carries normalized color and opacity.

```ts
import { dot } from "@hua-labs/dot/native";
import {
  createFlutterRecipeWire,
  serializeFlutterRecipeWire,
} from "@hua-labs/dot/flutter";

const input = "shadow-[0_4px_6px_rgb(100%_20%_40%_/_25%)]";
dot(input); // shadowColor: "#ff3366", shadowOpacity: 0.25
const wire = createFlutterRecipeWire(input);
serializeFlutterRecipeWire(wire);
// recipe.decoration.boxShadow[0].color: "rgba(255, 51, 102, 0.25)"
```

This corrects previously fabricated opaque black/prefix channel values. It does
not change shadow geometry, blur/elevation approximation, inset/multiple-layer
selection, hex handling or ring/CSS-var dropping. Color and inset ordering are
covered by the successor section below. Named/contextual/relative/other-space colors,
`none` channels and expression colors remain outside this bounded parser;
legacy unsupported-color fallback is not accurate native rendering. Correct
adapter/JSON data and emitted Swift/Compose expressions do not establish native
shadow rendering, a Dart consumer or target compiler/device acceptance.

#### Transparent shadow colors

A `transparent` keyword (case-insensitive) stays transparent through
native shadow data, Flutter recipe/wire and codegen IR. It emits black with zero
opacity instead of the previous opaque-black fallback. Web CSS stays unchanged.

```ts
import { dot as nativeDot } from "@hua-labs/dot/native";
import { createFlutterRecipeWire } from "@hua-labs/dot/flutter";
import { resolveToIR } from "@hua-labs/dot/codegen";

const input = "shadow-[0_4px_6px_transparent]";
nativeDot(input); // shadowColor: "#000000", shadowOpacity: 0
createFlutterRecipeWire(input);
// recipe.decoration.boxShadow[0].color: "rgba(0, 0, 0, 0)"
resolveToIR([{ name: "clearShadow", input }]); // shadows[0].opacity: 0
```

This is a successor to the RGB parser scope above. Existing hex-alpha strings
already retain their alpha in adapters and emitted source; their representation
is unchanged. A transparent first renderable layer remains the selected native
layer, even when a later layer is opaque. Geometry, ring/inset/layer loss,
configured rem/em conversion and other unsupported colors keep their existing
contracts. Other color keywords, contextual values and full shadow grammar are
not added. Recipe data and a browser CSS comparison do not certify native pixels,
Dart/Compose compilation or device rendering.

#### Shadow color and inset order

Supported hex, absolute RGB and `transparent` colors may precede or follow the
length group. The standalone `inset` keyword is case-insensitive and may also
follow that group or the color. The shared parser removes those members before
converting lengths, so RGB channels do not become offsets and reordered inset
layers do not become outer shadows. Web CSS retains its original spelling.

```ts
import { dot as nativeDot } from "@hua-labs/dot/native";
import { createFlutterRecipeWire } from "@hua-labs/dot/flutter";
import { resolveToIR } from "@hua-labs/dot/codegen";

const input = "shadow-[rgba(17,_34,_51,_0.5)_0_4px_6px]";
nativeDot(input); // shadowColor: "#112233", shadowOpacity: 0.5, shadowOffset.height: 4
createFlutterRecipeWire(input); // same color and geometry in the recipe
resolveToIR([{ name: "orderedShadow", input }]);
nativeDot("shadow-[0_4px_6px_#112233_inset]"); // {}: inset remains unsupported
```

This is member-order normalization, not a full CSS grammar validator or new
color vocabulary. Unsupported colors/expressions/lengths retain the preceding
limits. Native still selects the first renderable non-inset layer; Flutter and
codegen omit inset layers. These loss policies, remBase conversion, embedded
hex alpha and emitted target approximations are unchanged. Public data, wire
and browser-equivalent CSS do not certify target rendering or device geometry.

#### Shadow length units

Raw or configured shadow offsets, blur and spread now convert `rem`/`em` using
the existing `remBase` convention (default16), including negative offsets/spread
and mixed px/rem lengths. Web retains its CSS string. Native and Flutter use the
configured base; direct adapters and codegen accept their existing explicit
`remBase` options. Codegen's option remains separate from token configuration.

```ts
import { createDotConfig } from "@hua-labs/dot";
import { dot as nativeDot } from "@hua-labs/dot/native";
import { dot as flutterDot } from "@hua-labs/dot/flutter";
import { resolveToIR } from "@hua-labs/dot/codegen";

createDotConfig({ remBase: 20 });
const input = "shadow-[0_1rem_2rem_#112233]";
nativeDot(input); // shadowOffset.height: 20, shadowRadius: 20
flutterDot(input); // boxShadow[0]: offset.dy 20, blurRadius 40
resolveToIR([{ name: "sample", input }], { remBase: 20 });
// shadows[0]: offsetY 20, blur 40
```

This replaces the old unit-prefix result (`1rem` becoming1). `em` is a fixed-base
conversion, not the browser's inherited element font size. Match the web root
font to the configured base when comparing rem values. Unsupported units,
expressions and full shadow grammar remain outside this correction; their
legacy numeric-prefix/fallback behavior is not certified. Native still drops
spread and extra/inset layers, divides blur by2 and approximates elevation;
Flutter drops inset layers; Swift/Compose retain their existing lossy mappings.
Numeric data and emitted source do not prove native pixels or device/compiler
acceptance. Color conversion and the preceding RGB limitations are unchanged.

#### Adapter transform units

Native and Flutter adapters use the same scalar unit conversion as codegen.
Supported `deg`/`rad`/`grad`/`turn` rotations and skews become radians in Flutter;
native keeps ordinary degree/radian strings and converts grad/turn to degrees.
Scalar scale percentages become multipliers. Translation in px or unitless
numbers stays numeric; rem/em uses the existing explicit `remBase` convention.

```ts
import { createDotConfig, dot as nativeDot } from "@hua-labs/dot/native";
import {
  createFlutterRecipeWire,
  serializeFlutterRecipeWire,
} from "@hua-labs/dot/flutter";

createDotConfig({
  remBase: 20,
  theme: {
    rotate: { quarter: "0.25turn" },
    scale: { half: "50%" },
    spacing: { offset: "2rem" },
  },
});
nativeDot("rotate-quarter scale-half translate-x-offset");
// transform: [{ rotate: "90deg" }, { scale: 0.5 }, { translateX: 40 }]
const wire = createFlutterRecipeWire("rotate-quarter translate-x-offset");
serializeFlutterRecipeWire(wire);
// recipe.transform: { rotate: Math.PI / 2, translateX: 40 }
```

Unresolved viewport/expression/unknown-unit scalar transforms are omitted instead
of using a numeric prefix. Flutter also omits percentage translations, with
`transform` in recipe `_dropped` and wire metadata (the property can be only
partially dropped). Native retains its existing percentage strings; their RN
version/device support is not established by this data conversion. This changes
previous erroneous numbers and Flutter's fabricated zero offsets. Ordinary web
CSS output and public signatures are unchanged.

Native arrays preserve input sequence. Flutter keeps the existing last-value
fields per axis, so repeated/order-dependent composition is still lossy. Unknown
functions retain their prior target handling; Flutter's earlier CSS-variable
guard still drops the whole property, and native variants still replace whole
transform arrays. Multi-argument functions, matrix,
origin semantics and browser-relative em inheritance are not covered. Public
entry/DTS and serialized JSON consumption are not Metro, Dart, Flutter widget or
device rendering proof.

### adaptFlutter

Converts a web `StyleObject` to a `FlutterRecipe` — a structured widget composition map that a Flutter renderer or SDUI engine maps to actual Flutter widgets.

```ts
import { adaptFlutter } from "@hua-labs/dot";
import type { FlutterRecipe } from "@hua-labs/dot";

const recipe = adaptFlutter({
  padding: "16px",
  backgroundColor: "#3b82f6",
  borderRadius: "8px",
  fontSize: "16px",
  fontWeight: "700",
  color: "#ffffff",
  boxShadow: "0 4px 6px rgba(0,0,0,0.1)",
}) as FlutterRecipe;
```

**FlutterRecipe structure:**

| Field         | Flutter equivalent             | Populated by                                                                                                                       |
| ------------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| `decoration`  | `BoxDecoration`                | bg color, border, borderRadius, boxShadow, gradient                                                                                |
| `padding`     | `EdgeInsets.only()`            | `padding-*`                                                                                                                        |
| `margin`      | `EdgeInsets.only()`            | `margin-*`                                                                                                                         |
| `constraints` | `SizedBox` / `ConstrainedBox`  | `width`, `height`, `min-*`, `max-*`, `w-full`→`expandWidth`                                                                        |
| `layout`      | `Row` / `Column` / `Wrap`      | `flex-direction`, `justify-content`, `align-items`, `flex-wrap`                                                                    |
| `flexChild`   | `Flexible` / `Expanded`        | `flex-grow`, `flex-shrink`, `order`                                                                                                |
| `positioning` | `Positioned` (inside `Stack`)  | `position`, `top`, `right`, `bottom`, `left`                                                                                       |
| `textStyle`   | `TextStyle`                    | `font-size`, `font-weight`, `font-family`, `color`, `letter-spacing`, `line-height`, `text-decoration`, `text-align`, `line-clamp` |
| `transform`   | `Matrix4` / `Transform` widget | `transform` — parsed into rotate/scale/translate/skew                                                                              |
| `opacity`     | `Opacity` widget               | `opacity`                                                                                                                          |
| `visible`     | `Visibility` widget            | `visibility`                                                                                                                       |
| `aspectRatio` | `AspectRatio` widget           | `aspect-ratio`                                                                                                                     |
| `zIndex`      | ordering in `Stack`            | `z-index`                                                                                                                          |
| `_dropped`    | —                              | Properties not mappable to any Flutter concept                                                                                     |

**FlutterGradient** (`decoration.gradient`): produced by gradient utilities — `bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500` → `{ type: 'linear', begin: 'centerLeft', end: 'centerRight', colors: [...], stops?: [...] }`.

#### Gradient stop positions

For supported percentage stops, the Flutter adapter fixes explicit anchors
before filling automatic positions: missing endpoints become0/1, a later
specified position cannot precede an earlier one, then automatic runs are
distributed between those corrected anchors. An entirely automatic gradient
still omits `stops`. Colors, direction mapping and the original web CSS stay
unchanged. Direct `adaptFlutter` accepts existing multi-color CSS inputs beyond
the utility pipeline's from/via/to stops.

```ts
import { adaptFlutter } from "@hua-labs/dot";

const recipe = adaptFlutter({
  backgroundImage:
    "linear-gradient(to right, #ff0000 80%, #00ff00 20%, #0000ff, #ffffff)",
});
recipe.decoration?.gradient?.stops; // [0.8, 0.8, 0.9, 1]
```

This follows the [CSS stop fixup order](https://drafts.csswg.org/css-images-3/#color-stop-fixup).
[Flutter's stops contract](https://api.flutter.dev/flutter/painting/Gradient/stops.html)
also raises decreasing positions, but doing that after incorrect automatic
positions have already been calculated cannot recover those positions.
The previous recipe above assigned the blue stop approximately0.6 instead of0.9.
This is numeric recipe fidelity, not a Dart widget/rendering guarantee. Stops
outside0..1, length/calc positions, hints/double stops, arbitrary gradient
directions and target interpolation/geometry remain outside this correction.
Codegen IR/emitter coverage is unchanged; this adds no generated gradient.

**Options:**

```ts
interface AdaptFlutterOptions {
  remBase?: number; // default 16
}
```

### Flutter package entry and recipe wire

Use the package subpath when the consumer wants a Flutter-prebound recipe
surface instead of passing `target: "flutter"` on every call:

```ts
import {
  createFlutterRecipeWire,
  dot,
  serializeFlutterRecipeWire,
} from "@hua-labs/dot/flutter";
import type { FlutterRecipeWireEnvelope } from "@hua-labs/dot/flutter";

const recipe = dot("p-4 rounded-lg");
const envelope: FlutterRecipeWireEnvelope = createFlutterRecipeWire(
  "p-4 cursor-pointer",
  { dark: false, breakpoint: "md" },
);
const canonicalJson = serializeFlutterRecipeWire(envelope);
```

`createFlutterRecipeWire` snapshots the current Flutter `dotExplain` recipe
and capability evidence into the versioned `FlutterRecipeWireEnvelope`.
`serializeFlutterRecipeWire` validates that envelope and emits deterministic
JSON with recursively sorted object keys. These helpers produce recipe data;
the package does not ship a Dart runtime, Flutter widgets, a renderer, or
device-parity evidence.

The `@hua-labs/dot/flutter` JavaScript and declaration entry is emitted under
`dist/flutter.*`. This Detailed Guide is included in the package tarball with
that executable entry. Package distribution is separate from runtime proof: a
consumer still needs its own reviewed Dart/widget renderer if it converts the
wire data into a Flutter UI.

---

## Variant System

### dotVariants

CVA-style variant factory. Returns a function that accepts variant props and produces a merged `StyleObject`.

```ts
import { dotVariants } from "@hua-labs/dot";

const badge = dotVariants({
  // Applied to all variants
  base: "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold",

  variants: {
    variant: {
      default: "bg-primary-500 text-white border-transparent",
      secondary: "bg-gray-100 text-gray-900 border-transparent",
      destructive: "bg-red-500 text-white border-transparent",
      outline: "border-border text-foreground",
    },
    size: {
      sm: "text-xs px-2 py-0.5",
      md: "text-sm px-2.5 py-1",
    },
  },

  defaultVariants: {
    variant: "default",
    size: "md",
  },

  // Applied when multiple variant conditions match simultaneously
  compoundVariants: [
    {
      conditions: { variant: "destructive", size: "sm" },
      dot: "font-bold",
    },
  ],
});

badge(); // base + default + md
badge({ variant: "outline" }); // base + outline + md
badge({ variant: "destructive", size: "sm" }); // base + destructive + sm + compoundVariant
```

**Notes:**

- Variant styles are shallow-merged in order: base → variant axes → compound variants
- The underlying `dot()` function is called lazily per unique variant string and cached
- Flutter target is not supported — `FlutterRecipe` uses nested objects incompatible with shallow merge. Use `dot(input, { target: 'flutter' })` directly.
- Configure tokens before creating factories: base is resolved at creation and
  per-string variant results are cached. Recreate a factory after changing its
  configuration; it is not a reactive theme subscription.

### Native-bound variants

`@hua-labs/dot/native` binds `dot`, `dotMap` **and `dotVariants`** to native
adaptation without changing the global runtime. The `react-native` conditional
root export selects the same entry. The native factory returns `RNStyleObject`,
including numeric spacing, transform arrays and dropping unsupported CSS-only
properties. `VariantProps` inference and base→axis→compound ordering are shared
with the root factory. Whole properties (including transform arrays) are shallow
overrides, not a new transform composition system.

```ts
import { dotVariants } from "@hua-labs/dot/native";

const card = dotVariants({
  base: "p-4 translate-x-2 cursor-pointer",
  variants: { active: { true: "m-2", false: "m-1" } },
  defaultVariants: { active: true },
});
card(); // { padding: 16, transform: [{ translateX: 8 }], margin: 8 }
card({ active: false }); // margin: 4; boolean selection is not treated as missing
```

This corrects earlier native reexports that returned web values such as "16px".
Consumers intentionally needing web styles must use the default web root entry,
not rely on the native-entry mismatch. The root factory's behavior is unchanged;
Flutter recipes still are not a variant-factory output. Package output/conditional
resolution tests are not evidence of Metro or React Native device rendering.

### dotCx

Joins non-empty string arguments and ignores falsy arguments. No style
resolution, token conflict merging, nested arrays or object-map syntax is
provided. It is not a drop-in implementation of the complete clsx input grammar.
Pass conditional strings, not `{ active: true }` or `['p-4', 'm-2']` containers.

```ts
import { dotCx } from "@hua-labs/dot";

dotCx("p-4", isActive && "bg-primary-500", undefined, false, "rounded-lg");
// → "p-4 bg-primary-500 rounded-lg"
```

---

## Class Mode

Import from the `/class` subpath. Produces stable CSS class names and rulesets instead of inline style objects. Suitable for SSR and for utilities that require child combinators (like `divide-x`).

```ts
import { dotClass, dotCSS, dotFlush, dotReset } from "@hua-labs/dot/class";
```

### dotClass

Generates a stable hash-based class name and injects the CSS rule into:

- **Browser**: a shared `<style>` element in `<head>`
- **SSR**: an in-memory buffer (collect with `dotFlush()`)

```ts
const cls = dotClass("p-4 hover:bg-red-500 focus:ring-2");
// → 'dot-a3f2b1'

// Apply to element
<div className={cls} />
```

### dotCSS

Like `dotClass` but also returns the generated CSS string for inspection or manual injection.

```ts
const { className, css } = dotCSS("p-4 hover:bg-red-500 md:p-8");
// className: 'dot-a3f2b1'
// css contains the actual returned selector, padding:16px, md padding:32px,
// and the current configured red-500 hover color. Hash shown above is illustrative.
```

### Composite utility output

`ring-2 ring-blue-500` and `ring-blue-500 ring-2` both resolve to a 2px blue
ring. Width/color are independent parts; conflicting widths or colors still
follow the existing layer/order rules. `shadow-none` removes only the shadow
layer, not a ring. `dotMap` state deltas retain the base parts of a touched
shadow/ring or gradient property before adapting to the target. State space
defaults also preserve an explicit base grid/display/direction.

```ts
dot("ring-2 ring-blue-500");
// { boxShadow: '0 0 0 2px #0079b1' }
dotMap("ring-2 shadow-sm focus:ring-blue-500");
// focus.boxShadow includes the base 2px width and shadow, with blue ring color.
dotCSS("grid space-y-4", { naming: "atomic" });
// className: 'dot-grid dot-space-y-4'; computed display remains grid.
```

In class-based dark mode, group and peer conditions still target the same
element regardless of prefix order. For example,
`dark:group-hover:bg-blue-500` applies to an element under a `.dark`
ancestor when its `.group` ancestor is hovered. The theme can be set on
the group or farther up the tree. This applies to hash and atomic selector
output.

Class mode (hash and atomic) now composes ring/shadow and gradient parts with
private `--dot-c-*` CSS properties. Atomic mode keeps one class per token and
the existing public class naming; it does not silently switch to hash mode.
The generated CSS **shape changes**, including transparent empty shadow layers,
local `:where(...)` resets and fallback declarations. These private variable
names, internal AX marker names and serialized CSS strings are not a supported
override surface; consumers matching exact prior strings must update their
expectations. Root/native/Flutter target adapters still receive ordinary
finalized values, not these new class-only CSS variables.

Private parts are initialized on participating elements/pseudo-elements rather
than inherited from a parent. No global `*` reset or document-wide `@property`
registration is installed. State/media rules change only their parts. Gradient
class output defaults direction to bottom and a missing end color to its start
(transparent when neither is supplied); complete direction/from/to inputs are
recommended. Application semantic variables (for example `--color-ring`) still
need to exist; this does not invent a theme provider.

Space utilities apply a low-specificity flex/column fallback, so explicit
`grid`, `flex`, `flex-row`, grid-column layout and inline display/direction can
win. Inline `boxShadow`/`backgroundImage` overrides still win normal class
declarations; an explicit important utility follows normal CSS important rules.
Atomic conflicts still follow CSS specificity/stylesheet order, not the order
of classes in an element attribute. Use hash mode for per-input ordering.
Within one hash selector/variant bucket, a repeated scalar write moves to its
last declaration position. Thus `p-4 pl-0 p-8` emits the final padding after
the earlier left side, while `p-8 pl-0` keeps the later left override. The same
rule applies inside state/media/dark buckets and to border/radius declarations.
Different selectors still follow browser specificity and stylesheet order;
atomic class-attribute order is unchanged. Cross-property `!important` values
remain present for the browser to prioritize, while repeated writes of the
same scalar property retain the existing last-value policy. This does not merge
independent `dotMap` states or normalize a caller's later style object.
Collection-local deduplication is used for both fresh and cached atomic rules,
so a cached base bundle is not reinserted after its responsive override.

### UI Web migration boundary

`dotClass` is for an ordinary Web `className`, not a UI component prop or an
automatic SSR stylesheet. Keep existing DOM CSS/CSS Modules when they already
own the rule; use the request scopes below when adopting class generation.
UI components use their declared `dot` path inside the selected `WebStylesProvider`
and packaged `@hua-labs/ui/styles/web.css` setup. Their React 19 style resources
do not collect arbitrary DOM `dotClass` calls. Preserve `classDot` only where
that component declares it, and keep measured/state-dependent `style` values.
Neither `className` nor `classDot` is universal across UI components.

Read the selected UI package's `DETAILED_GUIDE.md`, “Web Styles Migration”, for
before/after examples, the copyable workspace consumer and source → tarball →
installed consumer → MCP release gates. The [public UI guide](https://github.com/HUA-Labs/hua-packages/blob/main/packages/hua-ui/DETAILED_GUIDE.md)
tracks the source on main. Published Dot 0.3.0 lacked `/authoring`.
Check the installed adapter's `tools/list` for its available tools.

### dotFlush

Collects CSS from the current collection and resets that buffer's atomic deduplication.
Use the unscoped global collector only for serial rendering; concurrent Node SSR
must use request scopes below. A cached style is collected again for a new render.

```ts
// In a Next.js layout or document
const allCSS = dotFlush();
// → full CSS string of all generated rules

// Inject:
<style dangerouslySetInnerHTML={{ __html: allCSS }} />
```

### dotReset

Clears the class cache and current CSS buffer. Use between test runs, not as a
per-request reset while other requests are rendering. Browser reset does not
remove already inserted style elements.

```ts
dotReset();
```

### Request scopes and configuration

```ts
import {
  dotClass,
  dotRunInScopeAsync,
  syncClassConfig,
} from "@hua-labs/dot/class";
import { createDotConfig } from "@hua-labs/dot";

// Configure once before accepting requests; configuration is process-global.
createDotConfig({ theme: { spacing: { "18": "72px" } } });
// Keep for 0.3.0. In 0.4.1 this resets caches and emission state.
syncClassConfig();

const { result: className, css } = await dotRunInScopeAsync(async () => {
  await Promise.resolve();
  return dotClass("p-18 hover:bg-red-500", { naming: "atomic" });
});
// Include css in this response's stylesheet and className on its element.
```

`dotRunInScopeAsync` awaits Node AsyncLocalStorage initialization and captures
post-await calls. Each scope has its own CSS collection; overlapping atomic
tokens in different requests must each be emitted. `dotRunInScope(fn)` is for
synchronous callbacks and uses already initialized storage. In environments
without Node's `process.getBuiltinModule`, both helpers fall back to the shared
collector: concurrent SSR isolation is **not** guaranteed there. Browser calls
use the existing shared style injection path. This is not per-request theme
configuration; `createDotConfig`/`syncClassConfig` remain global setup.

**Installation boundary:** retain explicit sync on 0.3.0. Version 0.4.0
makes global collecting `dotClass` and `dotCSS` read the active
global configuration on every call, including settings applied after the class
entry was loaded. Manual sync is not required for that configuration update;
the exported `syncClassConfig()` still clears class compilation/cache and emission
state for compatible callers. It does not turn configuration into request-local
state or remove styles already inserted into a browser. The portable example
keeps the call so it also works on the earlier setup contract.

Isolated `createDot(config)` engines retain their initial configuration. Changing the
legacy global configuration does not reconfigure them. Legacy variant factories
still need recreation after global setup changes. Version 0.4.0 supports
[`tabular-nums`](#tabular-numerals-on-web) with the default configuration.

### DotClassOptions

```ts
interface DotClassOptions {
  naming?: "hash" | "atomic"; // 'hash' = one class per input string (default)
  darkMode?: "class" | "media"; // how dark: variants are emitted
}
```

Atomic class-attribute order does not set CSS precedence. Conflicting utilities
follow stylesheet order; use hash mode for per-call ordering. Atomic collection
deduplication is response-local, while browser injection avoids duplicate rules
in the same document.

### divide-x / divide-y — class mode only

The `divide-x-`, `divide-y-` utilities produce child-combinator CSS (`> * + *`) which cannot be expressed as inline styles. They resolve to internal markers in inline mode and are silently stripped. Use class mode:

```ts
const cls = dotClass("divide-y divide-gray-200");
// → child-combinator rules with border-top-width:1px and configured gray-200.
// Provide a visible border style (for example border-solid on the children).
```

---

## Capability System

### CAPABILITY_MATRIX

Static constant mapping utility family → target → support level.

```ts
import { CAPABILITY_MATRIX } from "@hua-labs/dot";

CAPABILITY_MATRIX["gradient"];
// { web: 'native', native: 'unsupported', flutter: 'recipe-only' }

CAPABILITY_MATRIX["shadow"];
// { web: 'native', native: 'approximate', flutter: 'native' }

CAPABILITY_MATRIX["filter"];
// { web: 'native', native: 'unsupported', flutter: 'plugin-backed' }
```

Support levels:

| Level           | Meaning                                                                              |
| --------------- | ------------------------------------------------------------------------------------ |
| `native`        | Target supports the intent directly                                                  |
| `approximate`   | Target produces a similar but not identical effect (e.g., RN shadow via `elevation`) |
| `recipe-only`   | Requires a widget/component recipe, not a flat style (e.g., Flutter gradients)       |
| `plugin-backed` | Needs an ecosystem plugin/package (e.g., `BackdropFilter` on Flutter)                |
| `unsupported`   | Not available on this target                                                         |

### PROPERTY_TO_FAMILY

Maps CSS property names to utility family names for use with `CAPABILITY_MATRIX`.

```ts
import { PROPERTY_TO_FAMILY } from "@hua-labs/dot";

PROPERTY_TO_FAMILY["backgroundImage"]; // 'gradient'
PROPERTY_TO_FAMILY["gridTemplateColumns"]; // 'grid'
PROPERTY_TO_FAMILY["boxShadow"]; // 'shadow'
```

### getCapability

Programmatic per-property capability query. Checks value-level overrides first (e.g., `display: flex` is `native` on RN even though `display: grid` is `unsupported`), then falls back to family-level lookup.

```ts
import { getCapability } from "@hua-labs/dot";

getCapability("padding", "native"); // 'native'
getCapability("filter", "native"); // 'unsupported'
getCapability("backgroundImage", "flutter"); // 'recipe-only'
getCapability("display", "native", "flex"); // 'native'
getCapability("display", "native", "grid"); // 'approximate'
```

### getDotAxCatalog

Read-only package AX catalog derived from `CAPABILITY_MATRIX` and
`PROPERTY_TO_FAMILY`. Use it when tools need target support metadata without
executing `dot()` or `dotExplain()`.

```ts
import { getDotAxCatalog } from "@hua-labs/dot";

const catalog = getDotAxCatalog();

catalog.schemaVersion; // 'dot-ax-catalog.v1'
catalog.sourcePackage; // '@hua-labs/dot'
catalog.targets; // ['web', 'native', 'flutter']
catalog.entries.find((entry) => entry.id === "animation");
// {
//   id: 'animation',
//   label: 'Animation',
//   category: 'visual-effect',
//   support: { web: ..., native: ..., flutter: ... },
//   properties: [...],
//   examples: [...],
//   caveats: [...]
// }
```

Each catalog entry includes a stable family id, label, category, target support
map, source CSS properties, examples, caveats, and provenance. Composed
families such as `ring` and class-mode `divide` also include optional
`composition` metadata describing internal markers and final output properties.

### dotExplain

Resolves a utility string and returns both styles and a full capability report. See [Core API](#core-api) section for examples.

---

## Advanced Features

### Arbitrary values

Supported prefixes accept bracketed values through their resolver and value
guards. This is not unrestricted arbitrary CSS, a general stylesheet sanitizer,
or a promise that the browser/native target accepts the value.

```ts
dot(
  "w-[300px] h-[calc(100vh-64px)] bg-[#ff0000] p-[2rem] text-[clamp(1rem,2.5vw,2rem)]",
);
// { width: '300px', height: 'calc(100vh-64px)', backgroundColor: '#ff0000',
//   padding: '2rem', fontSize: 'clamp(1rem,2.5vw,2rem)' }
```

### Opacity modifiers

Append `/{opacity}` to color utilities to apply alpha.

```ts
dot("bg-primary-500/50 text-gray-900/80 border-blue-500/20");
// backgroundColor: 'rgb(43 108 214 / 0.5)'
// color: 'rgb(18 20 24 / 0.8)'
// borderColor: 'rgb(0 121 177 / 0.2)'
```

### Negative values

Prefix with `-` for negative spacing, translate, rotate, and positioning values.

```ts
dot("-m-4 -translate-x-2 -top-1");
// { margin: '-16px', transform: 'translateX(-8px)', top: '-4px' }
```

### !important modifier

Prefix a utility with `!` to add `!important` to the generated value.

```ts
dot("!p-4 !bg-white !rounded-none");
// { padding: '16px !important', backgroundColor: '#ffffff !important', borderRadius: '0 !important' }

dot("!rotate-45 translate-x-4");
// { transform: 'rotate(45deg) translateX(16px) !important' }

dot("!bg-gradient-to-r from-[#ff0000] !from-25% to-[#0000ff]");
// { backgroundImage: 'linear-gradient(to right, #ff0000 25%, #0000ff) !important' }
```

`!important` propagates through shadow/ring composition — if any layer is flagged, the merged `boxShadow` string gets `!important`.

For same-layer transform/filter/backdrop-filter accumulation, priority belongs
to the complete declaration and appears once at its end. Gradient direction,
color and position flags likewise apply to the completed background image,
outside the function. Root output, `dotMap` states and hash-mode CSS preserve
this syntax. Class gradient variables retain their existing hash/atomic policy.
Selected responsive/dark layers still replace accumulated properties; this does
not introduce a general priority optimizer, transform reordering or concurrent
state/caller-override composition. Ordinary scalar writes retain their existing
last-write behavior.

The returned string is a CSS declaration value, not an imperative DOM priority
setter. Assigning `'16px !important'` to `element.style.padding` is rejected by
CSSOM; use class-mode CSS or `style.setProperty('padding', '16px', 'important')`.
Do not assume every object-style framework interprets this suffix.

### Gradient composition

Multiple gradient utilities are collected as internal markers and composed into a single `backgroundImage` at finalization.

```ts
dot("bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500");
// { backgroundImage: 'linear-gradient(to right, #0079b1, #8650c5, #b33b8a)' }

// With position stops
dot(
  "bg-gradient-to-b from-blue-500 from-10% via-purple-500 via-50% to-pink-500 to-90%",
);
// { backgroundImage: 'linear-gradient(to bottom, #0079b1 10%, #8650c5 50%, #b33b8a 90%)' }

// Arbitrary direction
dot("bg-gradient-to-tr from-emerald-400 to-cyan-400");
// Colors use the current configured emerald-400 and cyan-400 tokens.
```

On Flutter, gradient input produces a `FlutterGradient` inside `recipe.decoration.gradient` instead of `backgroundImage`.

### Ring + shadow composition

`ring-*` keeps width and color as independent internal parts. These parts and
the shadow layer finalize to a single ordinary `boxShadow` value for root/native
adapters; the ring layer comes first. Class output uses the private variables
described in [Composite utility output](#composite-utility-output).

```ts
dot("ring-2 ring-blue-500 shadow-md");
// boxShadow: '0 0 0 2px #0079b1, 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)'

dotMap("focus:ring-2 focus:ring-primary-500");
// focus: { boxShadow: '0 0 0 2px #2b6cd6' }
```

Width/color order no longer resets an explicit width to3px. The earlier F7
failure and original pre-correction example are retained as historical evidence
in `FAMILY_COVERAGE.md` and the frozen PR2597 source. This integrated successor
adopts PR2602; it does not relabel that earlier result as PASS. `ring-offset-*`
still maps to `outlineOffset`, not a separate box-shadow offset ring.

### External CSS dependencies

Semantic utilities emit references such as `var(--color-input)` and
`var(--color-ring)`; the application supplies those variables. An undefined ring
variable can invalidate the entire combined box-shadow declaration, including
its shadow. Use an explicit color or provide the semantic variables in CSS.

`animate-spin` and similar tokens emit an animation declaration, not `@keyframes`.
The application must install the matching keyframes (and requested fonts). For
example, `@keyframes spin { to { transform: rotate(360deg); } }` makes the emitted
spin declaration animate. Neither successful resolution nor `dotExplain`'s web
report proves those external resources exist. Theme CSS containing build-time
directives must be compiled before browser use.

### Custom breakpoints

```ts
createDotConfig({
  breakpoints: ["sm", "tablet", "md", "desktop", "lg"],
  breakpointWidths: {
    tablet: "900px",
    desktop: "1280px",
  },
});

dot("p-4 tablet:p-6 desktop:p-8", { breakpoint: "desktop" });
// { padding: '32px' }  (base + tablet + desktop applied)
```

Class mode uses `breakpointWidths` to generate `@media (min-width: ...)` rules.

### Semantic color tokens

CSS variable-backed color tokens for use with design systems.

```ts
import { semanticVars, createDotConfig } from "@hua-labs/dot";

createDotConfig({
  theme: {
    semanticColors: {
      // Built-in shadcn tokens are pre-registered:
      // background, foreground, card, card-foreground, muted, muted-foreground,
      // accent, accent-foreground, primary, primary-foreground, secondary,
      // secondary-foreground, destructive, destructive-foreground,
      // border, input, ring, popover, popover-foreground

      // Add your own:
      ...semanticVars("sidebar", "sidebar-foreground", "chart-1"),
      brand: "var(--my-brand-color)",
    },
  },
});

dot("bg-sidebar text-sidebar-foreground");
// { backgroundColor: 'var(--color-sidebar)', color: 'var(--color-sidebar-foreground)' }
```

`semanticVars()` helper generates the mapping for you:

```ts
semanticVars("sidebar", "chart-1");
// { sidebar: 'var(--color-sidebar)', 'chart-1': 'var(--color-chart-1)' }

semanticVars({ prefix: "--theme" }, "brand");
// { brand: 'var(--theme-brand)' }
```

---

## Isolated engine instances

Use `createDot(config)` when different configurations coexist in a document or
in overlapping Node SSR requests. It captures nested caller configuration and
owns root/state caches, class caches/collection and bound variants. It reuses the
same resolver/adapters; it never swaps the global configuration around callbacks.

```ts
import { createDot } from "@hua-labs/dot";

const blue = createDot({ theme: { colors: { brand: { 500: "#123456" } } } });
const brown = createDot({ theme: { colors: { brand: { 500: "#654321" } } } });
const input = "bg-brand-500 hover:bg-primary focus:text-foreground";
const [left, right] = await Promise.all([
  blue.dotRunInScopeAsync(async () => blue.dotCSS(input)),
  brown.dotRunInScopeAsync(async () => brown.dotCSS(input)),
]);
// Include each response's css and className. Both can also coexist in one page.
const badge = blue.dotVariants({
  base: "bg-brand-500",
  variants: { size: { sm: "p-2" } },
});
const style = { ...badge({ size: "sm" }), color: "white" };
```

Instance class names include a deterministic captured-config namespace, so
server/client creation order is irrelevant. Hash and atomic naming both use it;
legacy `/class` names are unchanged. Names are implementation identifiers, not a
persistent or cryptographic ID API. Equivalent config snapshots can share names
and declarations. Different instances retain independent caches and collectors.
Each overlapping request must use that instance's `dotRunInScopeAsync`; a config
scope alone is not a request scope. Node requires `process.getBuiltinModule`
for AsyncLocalStorage; other hosts retain a serial collection fallback.

The instance has `dot`, `dotMap`, `dotExplain`, `dotVariants`, `dotCSS`, `dotClass`,
`dotRunInScope`, `dotRunInScopeAsync`, `dotFlush`, `dotReset`, and `clearDotCache`.
There is no instance setter: create another instance for another token config.
Legacy `createDotConfig` and `/class` `syncClassConfig` remain global compatibility
APIs. Changing those does not change captured instances or their lazy variants.
`runtime: "native"` binds instance default output and variants to native data;
Flutter supports root/state recipes but still rejects shallow variant composition.
Target data remains distinct from renderer/device validation.

Semantic references such as `bg-primary` still resolve to `var(--color-primary)`.
Changing scoped CSS variables needs no new engine or cache reset. Dot owns token
resolution and independent state buckets, not events: UI keeps base → hover →
focus → focus-visible, or base → disabled, with its existing caller merge and
host binding owners. A plain consumer must select those states itself. Class
mode uses native CSS specificity and stylesheet order; class attribute order is
not a universal winner. No generic deep composition or UI migration is implied.

The paired Korean public consumer in `test/packed-instance-consumer.ts` shows
A/B inline, hash, atomic and bound-variant output plus live semantic variables.
`tests/packed-instance-core.mjs` runs it from an extracted package and leaves a
standalone HTML/module preview for Tower integration; it does not change staging.

## Caching

`dot()`, `dotMap()`, class results and variant results are deeply readonly
snapshots, including nested native transforms and Flutter recipe arrays. Cache
hits retain identity. Objects and arrays are recursively frozen. Strict writes
throw native `TypeError`; sloppy assignments follow JavaScript semantics and may
do nothing. Neither can change the cached value or another consumer. Disabled
caching does not make results mutable. Caller inputs are copied, not frozen.

This is a compatibility change for consumers that mutated results. Spread flat
web properties into a new object for overrides; copy the nested fields you edit
for native/Flutter data. Results remain plain objects/arrays: `structuredClone`
and JSON round-tripping of JSON-safe data produce independently writable copies.
`createFlutterRecipeWire()` also creates an owned JSON-safe snapshot. Ordinary
React style use, including an idempotent development `Object.freeze`, is supported.
No result protection turns the legacy global configuration into request isolation.

`dot()` uses a 2-layer FIFO cache:

| Layer                 | Key                                  | Capacity     | Purpose                                       |
| --------------------- | ------------------------------------ | ------------ | --------------------------------------------- |
| Layer 1 (input cache) | full input string + options encoding | 500 entries  | Skip parsing + resolving entirely             |
| Layer 2 (token cache) | individual token string              | 1000 entries | Skip resolving; still parses the input string |

Cache keys encode target, active breakpoint, and dark mode flag to avoid cross-context collisions.

FIFO eviction: when at capacity, the oldest entry is deleted before inserting the new one.

```ts
import { clearDotCache, createDotConfig } from "@hua-labs/dot";

// The setter already creates fresh caches; clearDotCache also works independently.
createDotConfig({ theme: { colors: { brand: { 500: "#123456" } } } });
clearDotCache();

// Disable caching entirely (useful for SSR micro-environments)
createDotConfig({ cache: false });

// Resize the input cache
createDotConfig({ cacheSize: 1000 });
```

`dotMap()` uses the same cache with a distinct key prefix to avoid collisions with `dot()` output.

---

## Build-time Code Generation

The public `@hua-labs/dot/codegen` entry exports `extractStylesFromSource`,
`extractStylesFromJSON`, `resolveToIR`, `toIR`, `codegen`, `SwiftEmitter`,
`ComposeEmitter`, `StubEmitter`, and their IR/emitter types. It emits source text,
not running native views. Create a fresh emitter for each output file; emitters
retain fragments and palettes across calls.

```ts
import {
  codegen,
  extractStylesFromJSON,
  SwiftEmitter,
} from "@hua-labs/dot/codegen";

const definitions = extractStylesFromJSON(
  JSON.stringify({
    styles: { card: "p-4 bg-blue-500 rounded-lg", title: "font-bold" },
  }),
);
const result = codegen(definitions, new SwiftEmitter(), {
  target: "swift",
  moduleName: "DotStyles",
  remBase: 16,
});
// Write result.content to result.fileName, then compile it with your target SDK.
```

From the project where you installed Dot, save the style definitions in `styles.json` and run the local CLI:

```sh
npm exec -- dot-codegen --target swift --input styles.json --output Generated --module DotStyles
swiftc -typecheck Generated/DotStyles.swift
npm exec -- dot-codegen --target compose --input styles.json --output Generated
```

Options: `--target/-t` is `swift` or `compose`; `--input/-i` is required;
`--output/-o` defaults to the current directory; `--module/-m` defaults to
`DotStyles`; `--rem-base` defaults to 16; `--watch/-w` watches the input with a
100ms debounce. `--help/-h` prints usage. Existing output is overwritten on
generation; use an owned output directory. Missing input, unsupported extension
or target, invalid JSON and nonpositive rem-base fail. Empty extraction emits no
file. Unknown CLI options are not validated by the current parser.

Input boundaries:

- JSON has `{ "styles": { "card": "p-4" } }`. Supply string values and unique,
  identifier-safe names such as `cardBase`; runtime parsing is not a complete
  schema/name validator. Module and style names are not sanitized by emitters.
- TS/JS/TSX/JSX extraction is a lexical pattern scan for named `const`/`let`
  assignments to literal `dot(...)`, **not** AOT's import-aware parser. It does
  not execute code, resolve imports/configuration, or safely interpret arbitrary
  source, comments, interpolated templates, aliases or escaped literals. Prefer
  explicit JSON definitions for those inputs.
- `resolveToIR(definitions, { dotConfig, remBase })` can install global Dot config;
  it does not restore a previous configuration. `codegen` consumes current global
  tokens and uses the supplied emitter's target. Align the options and emitter.
  `StubEmitter` is diagnostic IR text, not compilable native source.

The following mappings describe the 0.5.0 candidate. Compare the
[card example](./README.md#one-card-five-outputs) before replacing old files.
Core 0.4.1 omits the generated width cap and flex child helpers.

Swift output uses complete `EdgeInsets`, fixed `.frame(width:height:)` followed
by a separate flexible `.frame(minWidth:maxWidth:minHeight:maxHeight:)`, and
`.fontWeight` when no size is supplied. That order is a SwiftUI mapping, not a
claim of identical CSS min/max layout in all parent contexts. Weight-only styles
keep inherited sizing instead of inventing a font size.

Codegen is a bounded mapping: it does not implement every resolver/IR property.
For example, Swift supports single-line forward stacks but omits positioning,
margin, gradients, per-corner radii or font-family loading; border sides are
simplified, shadow spread/inset and line-height are approximate. Supply concrete
colors; CSS variables need application-side resolution, not `Color(hex: var(...))`.
Compile generated files and integrate modifiers with real application layout.
Swift compiler acceptance does not prove visual/device behavior, and does not
verify Compose/Android or Flutter/Dart environments. The Flutter entry is a
separate recipe/wire API, not this CLI's target.

#### Codegen color literals

Concrete CSS hex colors use `#RGB`, `#RGBA`, `#RRGGBB`, or `#RRGGBBAA`.
The emitters expand shorthand and keep the final CSS alpha channel; they do not
interpret CSS eight-digit hex as native ARGB. `transparent` is clear black.
Both modifier colors and collected palettes use this conversion. Hex alpha is
multiplied by a separate IR shadow opacity. Absolute `rgb`/`rgba` functions use
the conversion below; this is not a general CSS color parser or semantic-token resolver.

```ts
import { codegen, SwiftEmitter, ComposeEmitter } from "@hua-labs/dot/codegen";

const definitions = [{ name: "tint", input: "bg-[#11223380]" }];
const swift = codegen(definitions, new SwiftEmitter(), { target: "swift" });
const compose = codegen(definitions, new ComposeEmitter(), {
  target: "compose",
});
void [swift.content, compose.content];
```

That CSS color is RGB `17,34,51`, alpha `128/255`: Swift emits a six-digit
`Color(hex:)` plus opacity, and Compose emits an opaque six-digit RGB/ARGB literal
plus alpha. Generated numeric alpha is rounded to four decimal places. The
generated Swift `Color(hex:)` convenience initializer itself is unchanged; use
the public emitter to convert CSS literals rather than treating it as a CSS
parser. Named/context-dependent colors such as `currentColor`, unresolved
`var(...)`, and other CSS color spaces still need caller-side concrete values.
Compose literal/channel checks are not Android compilation or device rendering.

#### Codegen transform units

Scalar rotation values from existing configured tokens or `toIR` styles normalize
`deg`, `rad`, `grad` and `turn` to IR degrees. Scalar scale percentages become
multipliers (`50%` → `0.5`). Translation keeps fixed `px` and the existing
`rem`/`em` × explicit `remBase` convention. This does not add arbitrary transform
utility syntax or change the web resolver.

```ts
import { createDotConfig } from "@hua-labs/dot";
import { resolveToIR, codegen, SwiftEmitter } from "@hua-labs/dot/codegen";

createDotConfig({
  theme: { rotate: { quarter: "0.25turn" }, spacing: { offset: "2rem" } },
});
const definitions = [
  { name: "offset", input: "rotate-quarter translate-x-offset" },
];
const ir = resolveToIR(definitions, { remBase: 20 });
// transform: { rotate: 90, translateX: 40 }
const swift = codegen(definitions, new SwiftEmitter(), {
  target: "swift",
  remBase: 20,
});
void [ir, swift.content];
```

Percentage/viewport translations, unresolved expressions and unsupported scalar
units are omitted from the numeric IR instead of silently becoming fixed native
pixels. Resolve them to concrete lengths in the caller when target layout is
known; omission is not equivalent native layout support. Inherited `em` metrics,
multi-argument functions, skew/matrix/origin, repeated-function composition and
arbitrary transform ordering remain outside this bounded mapping. Emitters keep
their existing rotation → scale → offset order. Bare numeric values retain their
legacy interpretation. Native compilation/numeric checks do not certify device
rendering; Compose still requires its target SDK validation.

#### Codegen RGB functions

Absolute `rgb()`/`rgba()` accepts legacy comma-separated numeric or percentage
channels, or space-separated channels with optional slash alpha. Modern space
syntax may mix numbers and percentages; comma syntax requires all three RGB
channels to use the same unit. Finite decimal/exponent numbers and case-insensitive
function names are supported. Channels clamp to 0–255 and round to the nearest
8-bit channel; alpha numbers/percentages clamp to 0–1 and emit with four decimal
places. This bounded sRGB conversion does not preserve sub-byte RGB precision.

```ts
import {
  resolveToIR,
  SwiftEmitter,
  ComposeEmitter,
} from "@hua-labs/dot/codegen";

const [ir] = resolveToIR([{ name: "tint", input: "bg-tint" }], {
  dotConfig: { theme: { colors: { tint: "rgb(100% 20% 40% / 25%)" } } },
});
const swift = new SwiftEmitter();
const compose = new ComposeEmitter();
swift.emit(ir);
compose.emit(ir);
void [swift.finalize("RgbStyles"), compose.finalize("RgbStyles")];
```

The example emits RGB `255,51,102`, alpha `0.25`. Configured token values allow
spaces without changing DOT's whitespace-separated token grammar. The existing
explicit IR shadow `opacity` overrides RGB-function alpha; unlike hex alpha it
is not multiplied. This preserves the earlier RGB emitter contract. Relative
colors, `none`, `var()`, `calc()`, named colors and other color spaces still need
caller-side resolution. Unsupported inputs are not converted to sRGB, and the
existing emitter fallback is not a guarantee of valid target source. The Swift
helper is unchanged. Swift execution checks channels, not rendered layout;
Compose output still requires the caller's compiler/device verification.

---

## Type Reference

| Type                   | Description                                                                                                               |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `StyleObject`          | `Record<string, string \| number>` — Web CSSProperties-compatible output                                                  |
| `RNStyleObject`        | `Record<string, RNStyleValue>` — React Native StyleSheet-compatible output                                                |
| `RNStyleValue`         | `string \| number \| RNTransformEntry[] \| RNShadowOffset`                                                                |
| `RNTransformEntry`     | `Record<string, string \| number>` — single RN transform entry, e.g. `{ rotate: '45deg' }`                                |
| `RNShadowOffset`       | `{ width: number; height: number }`                                                                                       |
| `DotTarget`            | `'web' \| 'native' \| 'flutter'`                                                                                          |
| `DotOptions`           | `{ dark?: boolean; breakpoint?: string; target?: DotTarget }`                                                             |
| `DotState`             | `'hover' \| 'focus' \| 'active' \| 'focus-visible' \| 'focus-within' \| 'disabled'`                                       |
| `DotStyleMap<T>`       | `{ base: T; hover?: T; focus?: T; active?: T; 'focus-visible'?: T; 'focus-within'?: T; disabled?: T }`                    |
| `DotToken`             | Parsed token: `{ variants, prefix, value, raw, negative, important }`                                                     |
| `DotUserConfig`        | Full user-facing config shape — see [createDotConfig](#createdotconfig--full-options)                                     |
| `DotConfig`            | Resolved internal config (tokens, cache, breakpointOrder, etc.)                                                           |
| `ResolvedTokens`       | Merged token table (colors, spacing, fontSize, shadows, etc.)                                                             |
| `ResolverFn`           | `(prefix: string, value: string, config: DotConfig) => StyleObject`                                                       |
| `DotAdapterOutput`     | `StyleObject \| RNStyleObject \| FlutterRecipe`                                                                           |
| `CapabilityLevel`      | `'native' \| 'approximate' \| 'recipe-only' \| 'plugin-backed' \| 'unsupported'`                                          |
| `TargetCapability`     | `Record<DotTarget, CapabilityLevel>`                                                                                      |
| `DotCapabilityReport`  | `{ _dropped?, _approximated?, _capabilities?, _details? }`                                                                |
| `AdaptNativeOptions`   | `{ remBase?: number; warnDropped?: boolean }`                                                                             |
| `AdaptFlutterOptions`  | `{ remBase?: number }`                                                                                                    |
| `FlutterRecipe`        | Full widget recipe — see [adaptFlutter](#adaptflutter)                                                                    |
| `FlutterDecoration`    | `BoxDecoration` fields: color, gradient, borderRadius, border, boxShadow                                                  |
| `FlutterEdgeInsets`    | `{ top?, right?, bottom?, left? }` — `EdgeInsets.only()`                                                                  |
| `FlutterConstraints`   | `{ width?, height?, minWidth?, maxWidth?, ..., expandWidth?, expandHeight? }`                                             |
| `FlutterLayout`        | `{ direction?, mainAxisAlignment?, crossAxisAlignment?, wrap? }`                                                          |
| `FlutterFlexChild`     | `{ flex?, flexFit?, order? }`                                                                                             |
| `FlutterPositioning`   | `{ type?, top?, right?, bottom?, left? }`                                                                                 |
| `FlutterTextStyle`     | `{ color?, fontSize?, fontWeight?, fontFamily?, fontFeatures?, letterSpacing?, height?, decoration?, textAlign?, maxLines?, overflow? }` |
| `FlutterTransform`     | `{ rotate?, scaleX?, scaleY?, translateX?, translateY?, skewX?, skewY?, origin? }`                                        |
| `FlutterBoxShadow`     | `{ color, offset: { dx, dy }, blurRadius, spreadRadius }`                                                                 |
| `FlutterBorderSide`    | `{ width?, color?, style? }`                                                                                              |
| `FlutterBorderRadius`  | `{ topLeft?, topRight?, bottomLeft?, bottomRight? }`                                                                      |
| `FlutterGradient`      | `{ type: 'linear', begin, end, colors, stops? }`                                                                          |
| `DotVariantsConfig<V>` | `{ base?, variants?, defaultVariants?, compoundVariants? }`                                                               |
| `DotVariantsFn<V>`     | `(props?: VariantProps<V>) => StyleObject`                                                                                |
| `VariantProps<V>`      | Inferred props type for a `dotVariants` config                                                                            |
| `CompoundVariant<V>`   | `{ conditions: Partial<VariantProps<V>>, dot: string }`                                                                   |
| `VariantShape`         | `Record<string, Record<string, string>>`                                                                                  |
| `DotClassOptions`      | `{ naming?: 'hash' \| 'atomic'; darkMode?: 'class' \| 'media' }`                                                          |
| `DotClassResult`       | `{ className: string; css: string }`                                                                                      |

### Physical border shorthand replacement

The inline/data resolver treats a later `borderWidth`, `borderColor` or
`borderRadius` shorthand as replacing earlier physical sides/corners in that
same family. Following directional tokens still override the selected side.
This applies within the selected responsive/dark layers and within one state
map delta. For example:

```ts
import { dot, dotMap } from "@hua-labs/dot";

const uniform = dot("border-2 border-l-4 border-8");
// { borderWidth: '8px' }, without a stale borderLeftWidth
const following = dot("border-8 border-l-4");
// { borderWidth: '8px', borderLeftWidth: '4px' }
const selected = dotMap(
  "hover:rounded hover:rounded-tl-lg md:hover:rounded-2xl",
  {
    breakpoint: "md",
  },
).hover;
// { borderRadius: '16px' }
```

The same normalized properties feed the native, Flutter and codegen adapters.
Their existing representation limits remain: directional native properties are
style data, Flutter/codegen widths and colors are simplified to a uniform border,
and this change adds no renderer or directional-border schema. Class stylesheet
ordering, logical border properties, caller-object spreads, React style updates,
base/state spreading, simultaneous states and external inheritance are separate
contracts. No target compiler/device result is implied by these data examples.

### Percentage line-height conversion

Finite percentage `theme.lineHeight` values use the effective font-size context:
`150%` at20px means30px in native data, or multiplier1.5 in Flutter/IR. Web keeps
the CSS percentage. For example:

```ts
import { createDotConfig, dot } from "@hua-labs/dot";
import { resolveToIR } from "@hua-labs/dot/codegen";

createDotConfig({
  theme: { fontSize: { sample: "20px" }, lineHeight: { sample: "150%" } },
});
const native = dot("text-sample leading-sample", { target: "native" });
// { fontSize: 20, lineHeight: 30 }
const flutter = dot("text-sample leading-sample", { target: "flutter" });
// textStyle: { fontSize: 20, height: 1.5 }
const ir = resolveToIR([
  { name: "sample", input: "text-sample leading-sample" },
]);
// ir[0].typography: { fontSize: 20, lineHeight: 1.5 }
```

This intentionally replaces the old native percentage string and the erroneous
Flutter/IR numeric prefix (150). Existing unitless/absolute leading, configured
rem font sizes, fallback remBase and one-state font/leading context remain.
CSS `!important` is removed from the effective font context as well as the
converted property. An important20px font still gives30px for150% or1.5 leading;
an important1.5rem font at remBase20 gives45px. The same context rule keeps
Flutter absolute45px leading at multiplier1.5 for that30px font. Important
metadata does not select a different fallback font. Root/native entry output,
direct adapters and borrowed one-state context use the same numeric basis.
Native retains its existing two-decimal rounding convention. Chromium145 was
observed to truncate fractional percentage leading before computing its CSS
length:125.5% at20px reports25px, while the equivalent unitless1.255 reports25.1px.
This conversion preserves the numeric percentage factor, without certifying
cross-renderer pixel equality for fractional percentages. Codegen's explicit
remBase option is still separate from token configuration.

This is conversion data, not inherited CSS font metrics, negative/nonfinite input
validation, full percentage/expression grammar or target/device rendering.
See [generated text styles](./README.md#text-styles-and-limits-in-generated-swiftui-and-compose-code) for the 0.5.0 candidate. DS001 semantic density/font policy remains application-owned.

## Upgrade from 0.3.0

- Move development, CI and Node SSR to the supported Node range before updating.
  The root, class, native, Flutter and codegen entries and the `dot-codegen`
  executable remain available. Use `@hua-labs/dot/authoring` for editor suggestions.
- Copy a resolved value before adding overrides. For example,
  `{ ...dot("p-4"), padding: "19px" }` preserves the cached 16px result.
  Copy nested objects too if you need to modify them.
- Keep the same project settings in SSR and the browser. CSS resolves changed
  settings on the first call, and class identities can change with settings.
  Regenerate CSS and markup together and use the returned class name.
  Use `createDot(config)` for independently configured instances.
- Collect overlapping Node requests in separate
  `dotRunInScope` or `dotRunInScopeAsync` calls. Mount the returned CSS in
  the document or matching Shadow Root. See the class-mode section for
  configuration, scoping and request boundaries. Scope collection does not
  isolate singleton configuration. Edge and other framework hosts need their
  own verification.
- Use a breakpoint for inline responsive resolution, or load generated CSS for
  viewport updates. Use `dotExplain` for approximations and dropped styles.
  Flutter output is recipe data, and native adapters have target-specific limits.
  `tabular-nums` resolves on Web; Native core output drops it. Flutter Text's
  consumer-specific support does not extend to arbitrary Flutter hosts.
