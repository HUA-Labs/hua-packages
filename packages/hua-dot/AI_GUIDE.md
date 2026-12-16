# @hua-labs/dot AI Guide

[Install Dot](./README.md#installation) and [run one card through five outputs](./README.md#one-card-five-outputs).
Use Web, React Native or Flutter for runtime data. For SwiftUI and Jetpack
Compose, pass the same JSON to `dot-codegen --target swift` or
`dot-codegen --target compose` during the build.

The install commands pin a reproducible baseline. Core 0.4.1 pairs with
AOT 0.3.1, LSP 0.2.1 and MCP 0.3.1.
The candidate set is Core 0.5.0, AOT 0.3.2, LSP 0.3.0 and MCP 0.3.2.
Check availability before upgrading. Run
`npm ls @hua-labs/dot @hua-labs/dot-aot @hua-labs/dot-lsp @hua-labs/dot-mcp`
in each installation. Updating the app alone can leave tools resolving
tokens with a different Core.

Check the installed version before generating files. With npm
`0.4.1`, the card's generated Swift and Kotlin omit the maximum width.
Use `text-base` for 16px on the default scale. The 0.5.0 candidate resolves
`text-[16px]` as a font size and supports [numeric flex factors](#flex-children)
such as `grow-2`. See [generated text limits](./README.md#text-styles-and-limits-in-generated-swiftui-and-compose-code)
and the [Compose row example](#compose-row-from-json-to-text).

For Web inline styles, try
`dot("p-4")` for `{ padding: "16px" }`. When the browser should handle hover
or breakpoints, generate a CSS class. When your component owns interaction
state, use `dotMap()` and apply the state buckets from that component.

For React Native styles, import `dot` from `@hua-labs/dot/native`. For Flutter
recipes, import it from `@hua-labs/dot/flutter`. To inspect either adapter
from Node, import `dotExplain` from the default `@hua-labs/dot` entry and
pass `target: "native"` or `target: "flutter"`.

## Start with MCP when it is connected

For style questions, use the public [Dot MCP server](https://www.npmjs.com/package/@hua-labs/dot-mcp).
Call `tools/list` and, when available, `dot_discover({})` to see the installed
tools and supported routes. Try `dot_validate({ input: "p-4", target: "web" })`
to check a token or `dot_css({ input: "p-4 md:p-8" })` for responsive CSS.
Use the same project settings as the app. Run the style in the app when
your task depends on the rendered result.

For a single card, the MCP diagnostics give you a quick inspection. For a batch
of candidate styles, use the SDK in one process so you can compare structured
results with your project tokens. For Web classes, see the [same-input comparison of runtime and build CSS](./README.md#which-css-entry-point-should-i-use).

If MCP is unavailable, use `dotExplain()` for diagnostics or the local
`@hua-labs/dot/class` entry for CSS. The examples below work with those
package APIs.

## Choose The Right Surface

| Need                                                          | Prefer                                                     | Reason                                                           |
| ------------------------------------------------------------- | ---------------------------------------------------------- | ---------------------------------------------------------------- |
| Web inline spacing, color, layout, typography                 | `dot()`                                                    | Produces plain style data.                                       |
| Web hover/focus maps for component code                       | `dotMap()`                                                 | Makes states explicit.                                           |
| Web selectors, pseudo elements, group/peer, child combinators | `@hua-labs/dot/class` or CSS                               | Inline style cannot express selectors.                           |
| Responsive web classes                                        | `@hua-labs/dot/class` or app CSS                           | `dot()` only resolves one selected breakpoint at a time.         |
| React Native style objects                                    | `dot(..., { target: "native" })` or `@hua-labs/dot/native` | Unsupported web props are dropped.                               |
| Flutter integration                                           | `dot(..., { target: "flutter" })`                          | Output is a recipe for widget composition.                       |
| Reusable hero/effect/motion systems                           | `@hua-labs/ui` / `@hua-labs/motion-core` recipe            | Keeps semantic effects out of primitive token parsing.           |
| Swift / Compose code output                                   | `dot-codegen` / `@hua-labs/dot/codegen`                    | Build-time code generation, not runtime style resolution.        |
| MCP inspection or CSS generation                              | `@hua-labs/dot-mcp` tools                                  | Projects this engine contract; does not mount a target renderer. |

MCP `dot_resolve` selects one `dot()` context; it does not return `dotMap()`
buckets or apply events. Use the package state-map API for explicit state data,
or `dot_css` for selector/media rules. Capability rows are family-level guidance,
not acceptance of every value, unit or target shape. Inspect the concrete output
and report as well as the family level.

## Copyable examples

### Web Inline Style

```tsx
import { dot } from "@hua-labs/dot";

const style = dot("flex items-center gap-3 rounded-lg bg-white p-4 shadow-md");
```

Good fit: one element, normal properties, no selector dependency.

### Explicit State Maps

```tsx
import { dotMap } from "@hua-labs/dot";

const button = dotMap(
  "bg-white hover:bg-gray-100 focus:ring-2 disabled:opacity-50",
);
```

Good fit: your component can apply `button.base`, `button.hover`, and related
state objects intentionally.

Each state is relative to the selected base, not to another active state or a
later caller override. Native/Flutter typography uses that base conversion
context; Flutter text fields need their own merge. See the
[state-map contract](./DETAILED_GUIDE.md#dotmapinput-options).
UI hooks own their event and SSR policies separately; follow the
[UI owner guide](https://github.com/HUA-Labs/hua-packages/blob/main/packages/hua-ui/DETAILED_GUIDE.md)
rather than inferring them from Dot options or class media rules.

### React Native

In the app, the native entry returns a style object with numeric spacing.

```js
import { dot } from "@hua-labs/dot/native";

const cardStyle = dot("p-4"); // { padding: 16 }
```

For a capability report, run this example in a Node script using the default
package export. A bundler selecting the `react-native` condition loads the
native entry, which omits `dotExplain`. An MCP client can request the same
report with `dot_explain` and `target: "native"`.

```js
import { dotExplain } from "@hua-labs/dot";

const { styles, report } = dotExplain(
  "p-4 rounded-xl shadow-lg grid grid-cols-2 blur-md",
  { target: "native" },
);
```

Read `styles` for the values you can apply and `report` for changes made by
the Native adapter. In this example, the report explains what happened to
grid and filter properties.

### Flutter Recipe

```tsx
import { dot } from "@hua-labs/dot";

const recipe = dot("p-4 bg-blue-500 rounded-lg", { target: "flutter" });
```

Hand the resulting recipe to your Flutter renderer for padding, decoration,
layout, and text style. Use the Flutter wire helper when you need to pass it
as versioned JSON.

### Flex children

Use the 0.5.0 candidate for these factors and the Compose row below.
Regenerate Flutter wire data and Swift and Kotlin files with matching tools.
Core 0.4.1 omits child factors and the generated row layout helpers.

```ts
import { dot } from "@hua-labs/dot";
import { createFlutterRecipeWire } from "@hua-labs/dot/flutter";

const first = dot("basis-20 grow"); // 80px at the default scale
const second = dot("basis-[120px] grow-2 shrink-10");
const fractional = createFlutterRecipeWire("grow-[0.25] shrink-[0.25]");
```

Use nonnegative finite integers or bracketed decimals for growth and shrinkage.
The default scale has no `basis-30`. Use `basis-[120px]` for that length.
Check a token alone with `dot(token)` (an empty object means no style for
these inputs). Completion suggestions are examples. For Flutter, inspect
`metadata.dropped` for unsupported units. The wire carries the factors in
`recipe.flexChild`. The parent layout must allocate space using those values.
[Flutter Flexible.flex](https://api.flutter.dev/flutter/widgets/Flexible/flex.html)
requires an integer. Fractional growth omits both compatibility hints
(`flex` and `flexFit`). Use the original factors without rounding.

### Web Class Mode

```tsx
import { dotClass, dotRunInScopeAsync } from "@hua-labs/dot/class";

const { result: html, css } = await dotRunInScopeAsync(async () => {
  const className = dotClass("p-4 hover:bg-gray-100");
  return `<button class="${className}">Save</button>`;
});
```

Use class mode when the desired output is CSS selector behavior. For SSR, scope
and flush generated CSS deliberately.

Hash mode preserves scalar declaration order within one selector/variant bucket,
including a later whole shorthand after an earlier side. Cross-selector
specificity, atomic stylesheet order and browser `!important` behavior remain
separate from `dotMap`/variant object merging. See the
[class composition contract](./DETAILED_GUIDE.md#composite-utility-output).

## Web UI and MCP

For a supported UI component, start with its installed
[Web stylesheet guide](https://github.com/HUA-Labs/hua-packages/blob/main/packages/hua-ui/DETAILED_GUIDE.md#web-stylesheet).
Keep Dot tokens in the component's `dot` prop, measured values such as numeric
`style.width` in `style`, and retain `classDot` where the component documents
it. For ordinary DOM, apply the class and load the generated CSS yourself.
Use [request-scoped collection](./DETAILED_GUIDE.md#request-scopes-and-configuration)
to get those rules during SSR.

When the managed UI MCP adapter is connected, follow the
[UI AI Guide's MCP section](https://github.com/HUA-Labs/hua-packages/blob/main/packages/hua-ui/AI_GUIDE.md#with-an-mcp-connection)
for installed catalog discovery and component examples.

For Dot discovery and CSS tools, check `result.structuredContent.ok` before
reading `data.webAuthoring` or `data.{className,css}`. An installation pinned
to Dot MCP 0.2.0 can use `dot_complete({ partial: "p-" })` and `dot_resolve`.
Read their JSON in `result.content[0].text`. If discovery or CSS generation
is unavailable, the installed component example and the local Dot `/class`
entry provide the same authoring path.

## Check the output for your target

Dot's utility vocabulary is Tailwind-inspired. Check the concrete token and
value you plan to use. Capability families give you a starting point, and
`dotExplain()` shows what the adapter returned for that input. If a Native
property is dropped or approximated, choose a supported style or handle
that behavior in the component. For custom utility support, keep parsing,
resolution, adapter coverage and capability reporting in agreement.

`@hua-labs/dot/flutter` binds `dot()`, `dotMap()` and `dotExplain()` to the
Flutter recipe adapter. Its versioned wire helper produces deterministic,
JSON-safe data for a Dart consumer. A Dart app supplies the renderer and can
verify the recipe on its own target. See the
[`FlutterRecipeWireEnvelope` type](https://github.com/HUA-Labs/hua-packages/blob/main/packages/hua-dot/src/flutter-wire.ts)
for fields. For Web-only `dotVariants`, use its Web entry.

## Common Pitfalls

### Readonly Results And Captured Configuration

`dot()`/`dotMap()`, class and variant results are deeply readonly snapshots.
Cache hits retain identity. Plain objects/arrays are recursively frozen: strict
writes throw native TypeError; sloppy assignments may do nothing, but cannot
change the cache or another consumer. Copy flat web properties or the nested
native/Flutter fields you edit. Caller inputs are not frozen. `structuredClone`
and JSON round-tripping of JSON-safe data produce owned writable copies; the
existing Flutter wire helper remains available.

Use root `createDot(config)` for independent captured configurations, caches,
bound variants and config-namespaced class rules. Its methods reuse the existing
root/class APIs; use each instance's `dotRunInScopeAsync` for each overlapping
Node request. Configuration isolation does not replace request collection.
Semantic CSS variables still change without rebuilding engines. See
[isolated engine instances](./DETAILED_GUIDE.md#isolated-engine-instances).

Legacy `createDotConfig()` remains module-global and returns a detached config
copy. Newer class builds read the active configuration when `dotClass` or
`dotCSS` runs. If your installed version keeps the old setup-time config, call
`syncClassConfig()` after global setup. That helper also clears class
compilation and collected emission state.
Legacy variant factories retain their setup-time/lazy-cache contract; recreate
them after changing global configuration. Captured instance variants stay bound
to their engine. Neither path is a generic state/deep merge or event controller;
UI retains its own event, caller precedence and host-binding contracts.

`dotCx` joins strings and ignores falsy values. It does not implement clsx nested
arrays or object maps. Use `enabled && 'p-4'`, not `{ 'p-4': enabled }`.

### Resolved CSS Still Needs Browser Resources

Semantic variables, fonts and animation keyframes come from application CSS.
An undefined `--color-ring` can invalidate a combined ring/shadow. `animate-spin`
does not install `@keyframes spin`. The web report `{}` is not feature detection.
CSSOM property assignment does not consume a value suffixed with `!important`;
use class CSS or `style.setProperty` with the priority argument. Ring width and
color now compose independently with the shadow layer; a touched `dotMap`
composite retains its base parts. Ring offsets still use outlineOffset. Class
mode's private composition variables are not an override API. See the
[composite contract](./DETAILED_GUIDE.md#composite-utility-output).

Accumulated transform/filter and gradient priority belongs to the completed
declaration, not a component inside its CSS function. This does not introduce
general important-token sorting or simultaneous-state/caller-override merging;
see [declaration priority](./DETAILED_GUIDE.md#important-modifier).

### Target Values Need Their Own Contract

Check the [Native adapter reference](./DETAILED_GUIDE.md#adaptnative) for the
value forms a family accepts, including absolute spacing, circular radii,
rem/em handling, font and line-height context, and opacity normalization.
Use a supported value when an expression or unequal radius axes stay unresolved.

Codegen consumes representable IR and emits source. IR fields, omitted values,
Swift/Compose text, compiler acceptance and device geometry are separate results;
see [code generation](./DETAILED_GUIDE.md#build-time-code-generation).
Check the compiler or renderer when your task depends on that result.

### Compose row from JSON to Text

With `@hua-labs/dot` installed, save this as `menu.json` in the consumer root.

```json
{
  "styles": {
    "menuRow": "flex flex-row gap-3",
    "dish": "w-[88px] h-[88px] shrink-0",
    "remaining": "grow basis-0",
    "dishTitle": "text-base font-bold line-clamp-2"
  }
}
```

Generate into a fresh directory and include the resulting `DotStyles.kt`
in your Compose source set. Regenerating replaces the style file, so combine
your styles in one input when adding to an existing project.

```sh
mkdir generated
./node_modules/.bin/dot-codegen --target compose --input menu.json --output generated
```

In a separate Kotlin file, pass one flex descriptor per direct child in
content order. Give this horizontal layout a bounded width. The fixed box
supports intrinsic measurement for its automatic basis.

```kotlin
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.unit.dp
import com.hualabs.dot.generated.DotStyles

@Composable
fun MenuRow(title: String) {
    with(DotStyles) {
        Layout(
            modifier = Modifier.width(256.dp),
            measurePolicy = dotMenuRowMeasurePolicy(listOf(dotDishFlex, dotRemainingFlex)),
            content = {
                Box(Modifier.dotDish().background(Color.LightGray))
                Text(
                    text = title,
                    style = dotDishTitleTextStyle,
                    maxLines = dotDishTitleMaxLines,
                    overflow = dotDishTitleOverflow
                )
            }
        )
    }
}
```

At 256 dp the title gets 156 dp after the 88 dp box and 12 dp gap.
If you wrap the title and price in a single `Column`, keep two descriptors.
Pass the generated line limit and overflow to `Text` inside that column.

### Inline Styles Cannot Express Selectors

`dot()` returns style data. It cannot represent `:hover`, `::before`, child
selectors, `group-hover`, or `peer-*` as inline style on its own.

Use `dotMap()`, class mode, component state, or normal CSS depending on the
runtime.

### Responsive Tokens Need A Surface

`dot("p-4 md:p-8", { breakpoint: "md" })` resolves one breakpoint selection.
It does not emit media queries.

For media-query CSS, use class mode or app CSS.

### Some Web Features Are Not Mobile Style Data

CSS grid, filters, backdrop filters, transitions, animations, cursor,
selection, and many scroll/table/list behaviors are web-first. React Native may
drop them. Flutter may represent some as recipe-only or plugin-backed.

Check `dotExplain()` and the capability matrix.

### Arbitrary Values Are Guarded

Use the supported arbitrary-value grammar for known design values. For user
input, map choices to known tokens so the resolver can validate each value.

### Class Mode Is Still A CSS Surface

Class mode can express selector behavior, but it also introduces CSS generation
and SSR concerns. Use `dotRunInScope`, `dotRunInScopeAsync`, `dotFlush`, and
`dotReset` intentionally.

### Motion Belongs At The Right Layer

Use primitive animation tokens for simple Web effects. For reusable entrances,
gestures, or sequences, start with a recipe in `@hua-labs/motion-core` or
`@hua-labs/ui` and choose the accessibility behavior and fallback in that layer.

## Troubleshooting

| Symptom                                            | Check                                              | Likely fix                                                                 |
| -------------------------------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------- |
| Style missing on native                            | `dotExplain(input, { target: "native" })`          | Replace unsupported web token or provide native component logic.           |
| Responsive class does not change at viewport width | Are you using `dot()`?                             | Use class mode or CSS media queries.                                       |
| Hover/focus token does nothing                     | Are you applying only `dot()` base style?          | Use `dotMap()` or class mode.                                              |
| Grid/flex layout differs by target                 | Capability report and adapter output               | Keep layout primitive, or write target-specific composition.               |
| Flutter output is hard to apply                    | Is it a recipe, not a widget?                      | Add a renderer/codegen path or map recipe sections manually.               |
| Flutter wire output needs transport                | `@hua-labs/dot/flutter` wire helper and schema     | Serialize the v1 recipe envelope; validate it in the future Dart consumer. |
| Unknown token warning appears                      | Source token not recognized by resolver/class mode | Replace token, add reviewed support, or move to CSS/recipe layer.          |
| Prettier changes package doc templates incorrectly | `scripts/templates/*.hbs`                          | Use `pnpm generate:docs --validate` as the correctness gate.               |

## Verify a change

Match your checks to the surface you changed:

1. Run focused tests for the changed resolver, parser, adapter, class mode, or
   codegen path.
2. Check at least one supported input and one unsupported or approximate input.
3. Verify web output and at least one non-web target when making
   cross-platform claims.
4. Confirm `dotExplain()` and capability metadata match adapter behavior.
5. Run `pnpm generate:docs --validate` when package docs or templates change.
6. Run `npm pack --dry-run --json` when package artifact contents change.

## Release Boundary

This repository can contain a source candidate that is newer than public npm.
Before making public-package claims, verify:

```bash
npm view @hua-labs/dot version time.modified --json
```

Package artifact changes should be verified with:

```bash
cd packages/hua-dot && npm pack --dry-run --json
```

Use the registry version for published behavior and the installed archive for your project.
