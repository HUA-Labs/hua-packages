# @hua-labs/dot-aot

Build-time static extraction for @hua-labs/dot. Replaces authorized static dot() calls with pre-computed style objects while leaving ambiguous or dynamic calls at runtime. Provides a parser-backed Vite transform and a Babel plugin for explicit Babel pipelines such as Metro. AOT output follows the @hua-labs/dot resolver and AX catalog; this package does not define independent capability truth.

[![npm version](https://img.shields.io/npm/v/@hua-labs/dot-aot.svg)](https://www.npmjs.com/package/@hua-labs/dot-aot)
[![npm downloads](https://img.shields.io/npm/dm/@hua-labs/dot-aot.svg)](https://www.npmjs.com/package/@hua-labs/dot-aot)
[![license](https://img.shields.io/npm/l/@hua-labs/dot-aot.svg)](https://github.com/HUA-Labs/hua-packages/blob/main/LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue)](https://www.typescriptlang.org/)

## Features

- **Static style values — authorized dot() calls replaced with inline JS object literals**
- **Static web styles — compile named roles into the same classes and CSS layers as HUA UI SSR**
- **Vite plugin — enforce: 'pre' transform hook with parser-backed call and import binding authority**
- **Babel plugin — scope-aware CallExpression visitor for Metro and other explicit Babel pipelines**
- **Exact import authority — transforms only named dot imports from @hua-labs/dot; foreign, local, namespace, type-only, and shadowed bindings stay runtime**
- **Static options support — accepts only exact literal target and dark values; unknown, duplicate, computed, spread, nested, and dynamic options stay runtime**
- **Lexical safety — strings, comments, templates, regex literals, JSX text, constructors, member calls, and malformed modules are never rewritten by text matching**
- **Cross-platform output — correct serialization for web, native, and flutter targets**
- **AX boundary — delegates capability truth to @hua-labs/dot/getDotAxCatalog() and preserves target output parity without creating an AOT-specific catalog**
- **Graceful fallback — malformed or unresolvable calls silently left as runtime**
- **Runtime configuration boundary — modules importing createDotConfig or a Dot namespace stay runtime rather than freezing default tokens**
- **styleToObjectLiteral — handles nested structures (RN transform arrays, Flutter recipe objects)**

## Installation

```bash
pnpm add @hua-labs/dot-aot
```

> Peer dependencies: vite >=5.0.0

## Quick Start

```js
import { transformSource } from "@hua-labs/dot-aot";

const source = 'import { dot } from "@hua-labs/dot"; export const style = dot("p-4");';
const result = transformSource(source);
console.log(result.extractions); // 1
console.log(result.code); // The generated style has 16px padding.

```

## API

| Export | Type | Description |
|--------|------|-------------|
| `extractStaticCalls` | function | Parse a source module and return authorized, statically extractable named dot-import calls sorted last-to-first. Options include functionNames and the web/native/flutter default target. Parse failures and ambiguous bindings fail closed. |
| `transformSource` | function | Apply parser-authorized extractions in one pass. Returns { code, extractions } or null if no changes. The source must contain an exact named dot import from @hua-labs/dot. |
| `styleToObjectLiteral` | function | Serialize a resolved style object to a JS object literal string (with wrapping parentheses). Handles nested arrays and objects for RN/Flutter targets. |
| `compileWebStyles` | function | Compile named roles with optional projectConfig and return classes, css, and runtimeEntries. |
| `ExtractedCall` | type | Single extraction result: { start, end, input, options?, result }. start/end are character offsets in the source string. |
| `ExtractOptions` | type | Options for core extraction: functionNames is an allowlist of local names that must still alias the named @hua-labs/dot export; target supplies the default web/native/flutter output. |
| `DotAotViteOptions` | type | Vite plugin options — extends ExtractOptions with include (file extensions) and exclude (path patterns). |
| `DotAotBabelOptions` | type | Babel plugin options — functionNames and target. The plugin verifies Babel's lexical binding resolves to the exact named @hua-labs/dot import. |
| `@hua-labs/dot-aot/vite` | function | Default export: dotAotVite(options?) — returns a Vite Plugin. Logs extraction count in buildEnd hook. |
| `@hua-labs/dot-aot/babel` | function | Default export: dotAotBabel(_babel, options?) — standard Babel plugin factory. Uses CallExpression AST visitor. |

## Detailed Guide

[Detailed Guide](./DETAILED_GUIDE.md) — Configuration limits, actual transform paths, public API and integration examples.

The Detailed Guide is included in the package tarball.

## Runtime Configuration Boundary

Published AOT 0.2.0 extracts static calls using the default Dot settings.
For calls that depend on custom spacing, tokens or other runtime configuration,
exclude their modules from the transform or keep the input dynamic, such as
`dot(tokens)`. For example, static `p-4` extracts to 16px on 0.2.0
even if the application maps spacing 4 to 40px.

In builds that accept projectConfig, supply the same `projectConfig` data to the build
and to the application's
`createDotConfig()` or `createDot()`. The default configuration applies when
`projectConfig` is omitted. The resolver keeps each build's settings local.

In that build, a module with a runtime named `createDotConfig` import (including aliases)
or a namespace import from `@hua-labs/dot`, `@hua-labs/dot/native`, or
`@hua-labs/dot/flutter` is left at runtime by core, Vite and Babel. Type-only
imports are not configuration. This conservative rule also skips an unused
configuration import; it never evaluates whether or when a setter runs.

Cross-module setup, re-exported setters, dynamic imports and later config
changes cannot be discovered from this module-local analysis. If a custom
runtime configuration cannot be supplied to the build, exclude affected modules
from the Vite/Babel transform or keep those calls dynamic, for example
`dot(tokens)`.
CSS-variable values may change in the browser without rerunning extraction;
changing the token-to-variable mapping through createDotConfig is different.

## Web CSS in Vite

This version supports `webStyles` and the root export `compileWebStyles`.
The published 0.2.0 root exports `transformSource`, `extractStaticCalls`, and
`styleToObjectLiteral`. Use the example below with the matching AOT and Dot versions.

Pass `webStyles` for the roles you want to build ahead of time. Import `classes`
from `virtual:hua-dot/web` in the application module. Vite includes the
stylesheet with that module.

```ts
import { defineConfig } from "vite";
import dotAot from "@hua-labs/dot-aot/vite";

const projectConfig = {
  theme: { spacing: { "4": "40px" } },
  breakpoints: ["tablet"],
  breakpointWidths: { tablet: "840px" },
};

export default defineConfig({
  plugins: [
    dotAot({
      projectConfig,
      webStyles: { panel: { dot: "p-4 tablet:p-8 dark:bg-card" } },
    }),
  ],
});
```

In the application entry module:

```js
import { classes } from "virtual:hua-dot/web";

const panel = document.createElement("section");
panel.className = classes.panel;
document.body.append(panel);
```

With the configuration above, the panel has 40px padding below 840px and
32px from 840px. For a static role that
reuses a HUA component, `variantMode: "style"` matches the flat style path and
`"style-map"` matches Pressable state styles. The default mode matches selector
rules used by Box. Use explicit runtime `dot` for dynamic roles and for names in
`runtimeEntries`, including roles with important declarations. Toolchains can
call `compileWebStyles(webStyles, projectConfig)` directly to obtain classes,
CSS, and the runtime entry names.

## AX Boundary

`@hua-labs/dot-aot` is a build-time projection over `@hua-labs/dot`.
It calls the real `dot()` resolver for static, extractable inputs and
serializes that result into source code. Capability metadata remains owned
by `@hua-labs/dot` and its `getDotAxCatalog()` export.

AOT does not publish an independent AX catalog, target support matrix, or
diagnostic source of truth. If a target property is unsupported,
approximate, recipe-only, or plugin-backed, the runtime resolver and the
package-owned dot AX catalog remain the authority. AOT should preserve
target output parity and leave dynamic or unsafe calls at runtime rather
than inventing alternate capability semantics.

## Binding And Parser Boundary

AOT transformation is authorized by syntax and lexical ownership, not by
a matching identifier string. The core/Vite path parses the module and
the Babel path consults Babel bindings. Both require a runtime named
`dot` import from `@hua-labs/dot`; configured aliases are admitted only
when they are aliases of that exact export.

Bare globals, local helpers, foreign packages, namespace/member access,
type-only imports, constructors, and shadowed or ambiguous bindings stay
at runtime. Only a string literal plus an optional flat object containing
exact literal `target` and/or `dark` keys is extractable. Malformed source
and every unsupported option shape fail closed without a partial textual
rewrite. Only an absent or explicit `undefined` plugin target defaults to
Web. Explicit `null` and every other invalid plugin-level target leave
every call at runtime instead of silently falling back to Web output.

## Toolchain Boundary

The Vite entry owns Vite's pre-transform path. The Babel entry runs only
in toolchains configured to execute Babel plugins, including Metro. A
Next.js project that remains on its default SWC pipeline does not execute
this Babel plugin; using it requires an explicit Babel configuration and
accepts Next.js's documented compiler trade-off. Vite filters the module
pathname before query/hash suffixes, then sends every included module to
parser authority without a raw identifier prefilter. Parser-valid escaped
aliases and whitespace, comment, or newline-separated calls therefore
share the same admission path.

## Related Packages

- [`@hua-labs/dot`](https://www.npmjs.com/package/@hua-labs/dot)

## License

MIT — [HUA Labs](https://hua-labs.com)
