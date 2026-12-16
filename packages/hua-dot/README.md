# @hua-labs/dot

Resolve utility strings to Web, React Native, or Flutter style data.

[![npm version](https://img.shields.io/npm/v/@hua-labs/dot.svg)](https://www.npmjs.com/package/@hua-labs/dot)
[![npm monthly downloads](https://img.shields.io/npm/dm/@hua-labs/dot.svg)](https://www.npmjs.com/package/@hua-labs/dot)
[![license](https://img.shields.io/npm/l/@hua-labs/dot.svg)](https://github.com/HUA-Labs/hua-packages/blob/main/LICENSE)

Generate SwiftUI or Jetpack Compose source at build time with the local
`dot-codegen` CLI. [Try all five with one card](#one-card-five-outputs).

Use `dot()` for resolved styles and `dotMap()` for base and state styles.
In a Node script, import `dotExplain` from the default `@hua-labs/dot`
entry to inspect output and target capability notes. React Native apps can
import `dot` and `dotMap` from `@hua-labs/dot/native` for native styles.

The install commands pin a reproducible baseline. Core 0.4.1 pairs with
AOT 0.3.1, LSP 0.2.1 and MCP 0.3.1. The candidate set is Core 0.5.0, AOT 0.3.2, LSP 0.3.0 and MCP 0.3.2.
Check availability before upgrading. Run
`npm ls @hua-labs/dot @hua-labs/dot-aot @hua-labs/dot-lsp @hua-labs/dot-mcp`
in each installation. Updating the app alone can leave tools resolving
tokens with a different Core.
Use the local dot-codegen binary from the same Core as the runtime.

On Web, use `@hua-labs/dot/class` for browser-driven breakpoints and hover.
Apply the class returned by `dotClass("p-4 md:p-8 hover:bg-blue-500")` and
ensure its generated CSS is loaded in the page. The Flutter entry returns
recipe data for a consumer to render.

## Installation

Requires Node.js `^24.22.3 || ^26.13.1`.

```bash
npm install --engine-strict --save-exact @hua-labs/dot@0.4.1
```

## Quick Start

**Web · CSS style object**

```js
import { dot } from "@hua-labs/dot";
console.log(dot("p-4").padding); // "16px"
```

**React Native · numeric style**

```js
import { dot } from "@hua-labs/dot/native";
console.log(dot("p-4").padding); // 16
```

**Flutter · JavaScript recipe data for a Flutter consumer**

```js
import { dot } from "@hua-labs/dot/flutter";
console.log(dot("p-4").padding.top); // 16
```

## Which CSS entry point should I use?

| What you need                                      | Call                                                                                                                                     |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| A runtime class for the app's shared configuration | Import `dotCSS` from `@hua-labs/dot/class`. On the server, collect it with that entry's `dotRunInScope`.                                 |
| A runtime class for a project's tokens             | Create the project with `createDot(config)`. Collect `project.dotCSS` with the **same project's** scope.                                 |
| CSS to write to a stylesheet yourself              | Use `compileDotCSS` on the shared entry or the configured project. Use the returned class name in your markup and emit the returned CSS. |

Try this on Node with a fresh installation. The print studio sets spacing token **4** to **20px**. All three calls style the same card.

```js
import { createDot } from "@hua-labs/dot";
import { dotCSS, dotRunInScope } from "@hua-labs/dot/class";

const card = "p-4 hover:p-2";
const studio = createDot({ theme: { spacing: { 4: "20px" } } });

const shared = dotRunInScope(() => dotCSS(card));
const owned = studio.dotRunInScope(() => studio.dotCSS(card));
const build = studio.dotRunInScope(() => studio.compileDotCSS(card));

console.log(shared.css); // Base padding 16px, hover 8px.
console.log(owned.css); // Base padding 20px, hover 8px.
console.log(build.result.css); // Base padding 20px, hover 8px.
console.log(build.css.length); // 0 rules collected into the scope (0 bytes).
```

For this input, the two studio calls return different class names. Pair
`owned.result.className` with `owned.css` for server rendering, or
`build.result.className` with `build.result.css` for a static stylesheet.

## One card, five outputs

Save this as `card.json` beside your consumer's `package.json`.

```json
{
  "styles": { "card": "w-full max-w-64 h-16 p-4 bg-white" }
}
```

Save the following as `card.mjs`. Run `node card.mjs` to inspect the three
runtime results. Apply the first to a Web element and the second to a React
Native View. A Flutter host must render the third as recipe data.

```js
import input from "./card.json" with { type: "json" };
import { dot as web } from "@hua-labs/dot";
import { dot as native } from "@hua-labs/dot/native";
import { dot as flutter } from "@hua-labs/dot/flutter";

const { card } = input.styles;
console.log(web(card).maxWidth); // "256px"
console.log(native(card).maxWidth); // 256
console.log(flutter(card).constraints.maxWidth); // 256
```

For native source, run the installed CLI in the same folder with a fresh
output directory. Add `DotStyles.swift` to the SwiftUI target or `DotStyles.kt`
to the Compose source set. Both expose a `dotCard()` modifier.

```sh
mkdir generated
./node_modules/.bin/dot-codegen --target swift --input card.json --output generated
./node_modules/.bin/dot-codegen --target compose --input card.json --output generated
```

**Version check.** npm `0.4.1` returns the three widths above but omits the
256-unit cap in both generated files. The 0.5.0 candidate emits it.
Check your generated source before relying on the [card sizing](#card-sizing-in-generated-swiftui-and-compose-code)
and [text limits](#text-styles-and-limits-in-generated-swiftui-and-compose-code)
below. For weighted rows see [flex children](./AI_GUIDE.md#flex-children).

## Parent spacing

The gap, stack, sizing and text examples below target the 0.5.0 candidate.

For a style named `list`, `gap-x-2 gap-y-3` gives 8 units between columns
and 12 between rows at the default scale. Apply spacing once on the parent.
Remove any manual separators used to compensate for missing gaps.

| Host | Horizontal stack | Vertical stack |
| --- | --- | --- |
| Flutter recipe | `layout.columnGap` | `layout.rowGap` |
| SwiftUI | `HStack(spacing: Self.dotListColumnGap)` | `VStack(spacing: Self.dotListRowGap)` |
| Compose | `horizontalArrangement = Arrangement.spacedBy(DotStyles.dotListColumnGap)` | `verticalArrangement = Arrangement.spacedBy(DotStyles.dotListRowGap)` |

For a horizontal Flutter Wrap, use the column gap for spacing and the row
gap for runSpacing. Swap them for a vertical Wrap. Update strict wire readers
to accept both optional layout fields. An omitted axis emits no value.
An explicit zero disables spacing on that axis. A modifier alone cannot set
the spacing of its parent stack.

### Single-line stack alignment

Generate a style named `list` from `flex flex-row items-center justify-between gap-2`.
Use the generated parent once. It already includes the minimum gap.

```swift
// Inside a SwiftUI View on iOS 16+ or macOS 13+
Self.dotListLayout {
    Text("Subtotal")
    Text("₩12,000")
}
.frame(width: 240, height: 48)
.dotList()
```

```kotlin
Row(
    modifier = Modifier.width(240.dp).height(48.dp),
    horizontalArrangement = DotStyles.dotListHorizontalArrangement,
    verticalAlignment = DotStyles.dotListVerticalAlignment
) {
    Text("Subtotal")
    Text("₩12,000")
}
```

For `flex-col`, pass the vertical arrangement and horizontal alignment to
Column. SwiftUI keeps the same layout name. Supply finite bounds for extra
space to distribute. Without a finite proposal the SwiftUI layout uses
intrinsic sizes. Children keep their ideal sizes and can overflow a tight frame.

These helpers target fixed or intrinsic children in forward, unwrapped stacks.
Use start, center or end on either axis, or between, around or evenly on the
main axis. A flex container defaults to a row. The helpers use start for an
unspecified alignment and zero when no absolute gap resolves. Handle relative
gaps, stretch, baseline, reverse and wrapping in the host. For flexible
children, supply child factors to the generated SwiftUI layout or Compose
measure policy. See [flex children](./AI_GUIDE.md#flex-children).

## Card sizing in generated SwiftUI and Compose code

For `w-full max-w-64 h-16 p-4 bg-white`, the card fills the available
width up to 256 units under the default scale. In a 320-unit container,
the 16-unit padding leaves 224 units for content. The background includes
the padding. Use a separate parent for outer spacing.

Fixed dimensions follow minimum and maximum bounds. If the minimum exceeds
the maximum, the minimum wins. Host layout constraints still apply.

## Text styles and limits in generated SwiftUI and Compose code

Generate a style named `headline` from `p-4 text-lg font-bold truncate line-clamp-2`. The
explicit clamp sets a two-line limit. Use `truncate` alone for one line.

In SwiftUI, call `Text(title).dotHeadline()` to apply the padding, line
limit and tail truncation together.

In Compose, the modifier applies padding. Pass the generated style and text arguments
to the text component to apply the line limit and ellipsis.

```kotlin
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import com.hualabs.dot.generated.DotStyles
import com.hualabs.dot.generated.DotStyles.dotHeadline

@Composable
fun Headline(title: String) {
    BasicText(
        text = title,
        modifier = Modifier.dotHeadline(),
        style = DotStyles.dotHeadlineTextStyle,
        maxLines = DotStyles.dotHeadlineMaxLines,
        overflow = DotStyles.dotHeadlineOverflow,
    )
}
```

Compose generates a TextStyle property when a style specifies supported
typography or an absolute text color. Font size and absolute leading use sp.
Relative tracking and line height use em. Generated styles omit leading
with unsupported units such as pt and vh. Generic font families map to
SansSerif, Serif or Monospace. Apply custom fonts and contextual colors
in the app. To preserve inherited settings, use
`baseStyle.merge(DotStyles.dotHeadlineTextStyle)`.

Styles without a resolved text limit omit MaxLines and Overflow. When removing
the limit from a style, remove both references from the Compose call.

[Detailed Guide](./DETAILED_GUIDE.md) · [AI Guide](./AI_GUIDE.md)
