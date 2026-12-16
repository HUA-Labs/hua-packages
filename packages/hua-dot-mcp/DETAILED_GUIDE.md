# @hua-labs/dot-mcp Detailed Guide

## Supported environment and first run

The install commands pin a reproducible baseline. Core 0.4.1 pairs with
AOT 0.3.1, LSP 0.2.1 and MCP 0.3.1. The candidate set is Core 0.5.0, AOT 0.3.2, LSP 0.3.0 and MCP 0.3.2.
Check availability before upgrading. Run
`npm ls @hua-labs/dot @hua-labs/dot-aot @hua-labs/dot-lsp @hua-labs/dot-mcp`
in each installation. Updating the app alone can leave tools resolving
tokens with a different Core.
Check the binary path in your MCP client. Restart the server and call
`tools/list` before relying on its installed Core and AOT.

Use Node.js `^24.22.3 || ^26.13.1` for this release. Run `node --version`
in the process that will install or run the package.

```sh
npm install --engine-strict --save-exact @hua-labs/dot-mcp@0.3.1
```

Continue to [Installation & Setup](#installation--setup) for setup and examples.

MCP server for the [@hua-labs/dot](https://www.npmjs.com/package/@hua-labs/dot) style engine.

---

## Table of Contents

1. [Architecture](#architecture)
2. [Installation & Setup](#installation--setup)
3. [Core Concepts](#core-concepts)
4. [Tool Reference](#tool-reference)
   - [dot_resolve](#dot_resolve)
   - [dot_explain](#dot_explain)
   - [dot_flutter_wire](#dot_flutter_wire)
   - [dot_complete](#dot_complete)
   - [dot_capabilities](#dot_capabilities)
   - [dot_validate](#dot_validate)
   - [Additional tools and coverage resource](#additional-tools-and-coverage-resource)
5. [Client Configuration](#client-configuration)
6. [Advanced Usage](#advanced-usage)
7. [Troubleshooting](#troubleshooting)

---

## Architecture

### MCP Protocol

`@hua-labs/dot-mcp` implements the [Model Context Protocol (MCP)](https://modelcontextprotocol.io), which defines a standard way for AI assistants to invoke external tools. The server acts as an MCP provider — it advertises a set of tools, receives structured JSON calls from the client, and returns structured JSON responses.

### stdio Transport

The server communicates exclusively over **stdio transport**. It reads newline-delimited JSON from `stdin` and writes responses to `stdout`. This means:

- No HTTP port is opened.
- The host process (Claude Desktop, VS Code, etc.) spawns the server as a child process.
- Lifecycle is tied to the host: the server exits when the host closes the pipe.

### 9 Tools Overview

| Tool                | Purpose                                                                     |
| ------------------- | --------------------------------------------------------------------------- |
| `dot_resolve`       | Resolve utility strings into style objects for a target platform            |
| `dot_explain`       | Capability report showing what works, what is dropped, what is approximated |
| `dot_flutter_wire`  | Produce the canonical versioned Flutter recipe wire JSON                    |
| `dot_complete`      | Completion suggestions for partial utility tokens                           |
| `dot_capabilities`  | Read-only query over the package-owned AX capability catalog                |
| `dot_validate`      | Validate tokens — check that each resolves to at least one CSS property     |
| `dot_discover`      | Read adapter/package coverage, limits and host exclusions                   |
| `dot_css`           | Generate className and CSS from the public class entry                      |
| `dot_aot_transform` | Transform bounded in-memory source without evaluating it                    |

### Request / Response Flow

```
AI Assistant
    │
    │  MCP tool call (JSON)
    ▼
dot-mcp process (stdio)
    │
    │  calls @hua-labs/dot engine
    ▼
dot engine
    │
    │  style object / report / suggestions
    ▼
dot-mcp process
    │
    │  MCP response: { content: [{ type: "text", text: "<JSON string>" }] }
    ▼
AI Assistant
```

Successful registered handlers in this package return result data through a
text content item, normally as JSON. SDK or schema validation can fail before a
registered handler runs, so clients must also handle the MCP SDK's protocol
error envelope instead of assuming every response reached package code.

---

## Installation & Setup

Start `./node_modules/.bin/dot-mcp` in the MCP client's stdio
configuration and call `tools/list`. Version 0.3.1 lists nine tools:
`dot_resolve`, `dot_explain`, `dot_flutter_wire`, `dot_complete`,
`dot_capabilities`, `dot_validate`, `dot_discover`, `dot_css` and
`dot_aot_transform`.

Call `dot_discover` with `{}` or read `hua-dot://capabilities`. Both expose
the same installed coverage data. Call `dot_css` with
`{"input":"p-4 md:p-8"}` to inspect class names, padding and the media rule.
The application must install the stylesheet. See the client configuration
below for the stdio launch shape.

The previous 0.2.0 supports Node.js `>=20.16.0` and reports the first six
tools only. It has no discovery resource or CSS/AOT operations.

---

## Core Concepts

### MCP Tool Model

Each tool is a named operation with a JSON Schema-defined parameter set. There
is no caller-owned conversation/session mutation. Process-local engine caches
are reused, so this is not a claim that the process has no state. CSS collection
is scoped to each call. The six legacy payload shapes and the additional three
enveloped payloads must be distinguished below.

### How the dot Engine is Exposed

`@hua-labs/dot-mcp` is a thin protocol adapter over `@hua-labs/dot`. It:

1. Receives a tool call with parameters (e.g., `input`, `target`, `dark`, `breakpoint`).
2. Calls the appropriate dot engine function (`dot()`, `dotExplain()`, or validation logic), delegates Flutter wire bytes to `@hua-labs/dot/flutter`, or reads the shared Dot authoring catalog.
3. Serializes the result to a JSON string and returns it inside the MCP `content` array.

Version 0.3.0 uses the default Dot settings when the request omits project data.
Its `dot_complete`, `dot_resolve`, `dot_explain`, `dot_validate`, `dot_css`, and
`dot_aot_transform` accept the same data-only `projectConfig` object as the
LSP and AOT build. For BIT exports, pass the selected mode's Dot configuration
object. Configuration is scoped to the request.

Use advertised `dot_discover` to find the installed tools and read their diagnostic
limits. For a specific input, use `dot_validate` to check token recognition and
`dot_explain` to read styles and target exclusions. Both diagnostic tools return
JSON in `content[0].text`. Discovery uses the `hua.package-mcp.v1` envelope. See
the [web and Native example](#example-web-and-native-numerals).

### Choose discovery or diagnosis

- **A DOM utility needs hover and breakpoint CSS.** Call `dot_discover({})`
  after `tools/list`. In the `dot_discover` response, read
  `structuredContent.data.webAuthoring.dom` for the tool and input and
  `structuredContent.data.limitations` for checks the app needs to perform.
  The installed example calls
  `dot_css({ input: "p-4 md:p-8 hover:bg-gray-100" })`. From the `dot_css`
  response, apply `data.className` to the element and load `data.css` in the
  stylesheet.
- **Native grid columns disappear.** Call
  `dot_explain({ input: "grid grid-cols-3 p-4", target: "native" })`.
  Parse `content[0].text` as JSON. The output keeps `styles.padding: 16`,
  lists `gridTemplateColumns` in `report._dropped` and lists `display` in
  `report._approximated`. If the intended layout is a single row, try
  `flex flex-row p-4` with the same target. The next call returns
  `{ "display": "flex", "flexDirection": "row", "padding": 16 }` in
  `styles` and an empty `report`. Use a Native layout for multi-column grids.
  Pass the app's `projectConfig`, `dark` or `breakpoint` when those affect
  your input.

For repeated comparisons in one process, use the same
`dotExplain(input, { target: "native" })` workflow in the installed SDK.
The [Dot AI Guide](https://github.com/HUA-Labs/hua-packages/blob/main/packages/hua-dot/AI_GUIDE.md#start-with-mcp-when-it-is-connected)
covers SDK batching and project tokens.

### Engine contract for agents

Choose the data/map/class/target/codegen route with the
[Dot AI Guide](https://github.com/HUA-Labs/hua-packages/blob/main/packages/hua-dot/AI_GUIDE.md).
Its [Detailed Guide](https://github.com/HUA-Labs/hua-packages/blob/main/packages/hua-dot/DETAILED_GUIDE.md)
owns composition, priority, state/cascade, configuration/cache and unit/radius
limits. MCP projects that contract; it does not own a second token or capability
schema. `dot_discover` and `hua-dot://capabilities` expose this owner link.

`dot_resolve` selects one context and returns data, not state-event handling or
media rules. Use the package `dotMap()` for state buckets and `dot_css` for CSS
selectors/media. Custom token configuration belongs to package setup; these
tools do not expose a configuration setter. CSS collection scopes do not make
engine configuration request-local. Native/Flutter output and generated source
remain data/text until consumed by a target renderer/compiler.

### Target Platforms

| Target    | Description                           | Style Object Shape                                |
| --------- | ------------------------------------- | ------------------------------------------------- |
| `web`     | Default. CSS for browser environments | `CSSProperties`-compatible (string/number values) |
| `native`  | React Native StyleSheet               | Numeric sizes, camelCase property names           |
| `flutter` | Flutter widget recipe                 | `FlutterRecipe` object                            |

Platform support varies by property. Use `dot_explain` to surface which properties are dropped or approximated on a given target.

---

## Tool Reference

### dot_resolve

Resolve a dot utility string into a style object for web, native (React Native), or Flutter targets.

**Parameters:**

| Name         | Type                                    | Required | Description                                                                    |
| ------------ | --------------------------------------- | -------- | ------------------------------------------------------------------------------ |
| `input`      | `string`                                | Yes      | Space-separated dot utility string, e.g. `"p-4 flex items-center bg-blue-500"` |
| `target`     | `"web" \| "native" \| "flutter"`        | No       | Target platform (default: `"web"`)                                             |
| `dark`       | `boolean`                               | No       | Apply dark mode styles                                                         |
| `breakpoint` | `"sm" \| "md" \| "lg" \| "xl" \| "2xl"` | No       | Active breakpoint for responsive styles                                        |

**Response Shape:**

`content[0].text` contains a JSON-stringified style object. Shape varies by target:

- `web` — `CSSProperties`-compatible object with string/number values
- `native` — React Native `StyleSheet`-compatible object (numeric sizes, camelCase)
- `flutter` — Flutter recipe object (`FlutterRecipe`)

`dot_resolve` intentionally returns only the style object. It does not wrap the
response with `report` or `summary`; use `dot_explain` or target-aware
`dot_validate` when you need dropped, approximated, recipe-only, or
plugin-backed capability evidence.

**Example — web target:**

Input:

```json
{
  "input": "p-4 flex items-center bg-blue-500",
  "target": "web"
}
```

`content[0].text` parsed:

```json
{
  "padding": "16px",
  "display": "flex",
  "alignItems": "center",
  "backgroundColor": "#0079b1"
}
```

**Error Response:**

An owner-handler exception can return the following shape. Invalid parameter
types may instead be refused by the SDK before this handler; the Error prefix
is not a universal transport/validation guarantee:

```json
{
  "content": [{ "type": "text", "text": "Error: <message>" }],
  "isError": true
}
```

---

### dot_explain

Resolve a dot utility string and get a capability report showing what works, what is dropped, and what is approximated on the target platform. Most useful when `target` is `"native"` or `"flutter"`.

**Parameters:**

| Name         | Type                                    | Required | Description                                                               |
| ------------ | --------------------------------------- | -------- | ------------------------------------------------------------------------- |
| `input`      | `string`                                | Yes      | Space-separated dot utility string, e.g. `"p-4 blur-md grid grid-cols-3"` |
| `target`     | `"web" \| "native" \| "flutter"`        | No       | Target platform (default: `"web"`)                                        |
| `dark`       | `boolean`                               | No       | Apply dark mode styles                                                    |
| `breakpoint` | `"sm" \| "md" \| "lg" \| "xl" \| "2xl"` | No       | Active breakpoint for responsive styles                                   |

**Response Shape:**

`content[0].text` is a JSON string with this shape:

```ts
{
  styles: StyleObject,           // resolved styles (same as dot_resolve)
  report: {
    _dropped?: string[],         // CSS properties not supported on the target
    _approximated?: string[],    // properties with limited/approximate support
    _capabilities?: Record<string, "native" | "approximate" | "recipe-only" | "plugin-backed" | "unsupported">,
    _details?: Record<string, string[]>  // extra notes, e.g. shadow approximation reasons
  },
  summary: string                // human-readable summary
}
```

Version 0.3.0 returns `No target exclusions reported for resolved properties`
when no properties were dropped or approximated. Otherwise `summary` reports both
counts. The report can also include notes about recipe-only properties.

The summary covers properties resolved in the selected context. Use
`dot_validate` to check input recognition. Web returns an empty target report.
Check CSSOM assignment, stylesheet loading, cascade and native rendering in the
consuming host. Treat a returned `!important` suffix as declaration data.

**Example — native target with unsupported properties:**

Input:

```json
{
  "input": "p-4 blur-md grid grid-cols-3",
  "target": "native"
}
```

`content[0].text` parsed:

```json
{
  "styles": { "padding": 16 },
  "report": {
    "_dropped": ["filter", "gridTemplateColumns"],
    "_approximated": ["display"],
    "_capabilities": {
      "filter": "unsupported",
      "display": "approximate",
      "gridTemplateColumns": "unsupported"
    }
  },
  "summary": "2 properties dropped, 1 approximated"
}
```

---

### dot_flutter_wire

Produce the exact versioned Flutter recipe wire string owned by
`@hua-labs/dot/flutter`. The tool is pre-bound to Flutter and does not accept a
target selector. The input object is strict: `target` and every other unknown
member fail MCP input validation rather than being stripped or ignored.

**Parameters:**

| Name         | Type                                    | Required | Description                                                     |
| ------------ | --------------------------------------- | -------- | --------------------------------------------------------------- |
| `input`      | `string`                                | Yes      | Space-separated dot utility string, e.g. `"p-4 cursor-pointer"` |
| `dark`       | `boolean`                               | No       | Apply dark mode styles                                          |
| `breakpoint` | `"sm" \| "md" \| "lg" \| "xl" \| "2xl"` | No       | Active breakpoint for responsive styles                         |

**Response Contract:**

On success, `content[0].text` is byte-for-byte equal to:

```ts
serializeFlutterRecipeWire(
  createFlutterRecipeWire(input, { dark, breakpoint }),
);
```

The executable schema, version, recipe, and metadata contract remains owned by
the public `@hua-labs/dot/flutter` helpers. This MCP guide intentionally does
not maintain a second field inventory.

Input:

```json
{
  "input": "p-4 cursor-pointer",
  "dark": false,
  "breakpoint": "md"
}
```

The response text is canonical compact JSON recipe data. It preserves the
core producer's supported recipe output and dropped/capability evidence, but
it is not a Dart runtime, Flutter widget, renderer, device-parity test, or
proof that a Dart consumer used the recipe.

Failures return `isError: true` with a bounded error message.

---

### dot_complete

Get completion suggestions for a partial dot utility token.

Published 0.2.0 supports basic completion with `partial` and `limit`.
Version 0.3.0 uses the bounded `@hua-labs/dot/authoring` catalog
shared with the LSP. When 0.3.0 receives `projectConfig`, suggestions
include `detail` from that request's catalog. Use `dot_resolve` or
`dot_explain` to check utility behavior on a particular target.

**Parameters:**

| Name            | Type     | Required | Description                                                                |
| --------------- | -------- | -------- | -------------------------------------------------------------------------- |
| `partial`       | `string` | Yes      | Partial token to complete, e.g. `"p-"`, `"bg-"`, `"flex"`, `"text-"`       |
| `limit`         | `number` | No       | Maximum suggestions to return (default: `20`)                              |
| `projectConfig` | `object` | No       | 0.3.0. Data-only Dot configuration shared with the build and LSP. |

**Matching Logic:**

1. Tokens that **start with** the partial string are returned first.
2. Tokens that **contain** the partial string (but do not start with it) are appended.
3. Results are trimmed to `limit`.

When `partial` is empty, one representative token from each category is returned (up to `limit`).

**Token Categories:**

`spacing`, `colors`, `sizing`, `typography`, `layout`, `border`, `effects`, `transitions`, `transforms`, `interactivity`, `accessibility`, `gradient`

**Response Shape:**

```ts
{
  partial: string,
  count: number,
  suggestions: Array<{ token: string, category: string, detail?: string }>
}
```

**Example:**

Input:

```json
{ "partial": "p-4" }
```

`content[0].text` parsed:

```json
{
  "partial": "p-4",
  "count": 2,
  "suggestions": [
    { "token": "p-4", "category": "spacing" },
    { "token": "gap-4", "category": "spacing" }
  ]
}
```

---

### dot_capabilities

Query the package-owned AX capability catalog without resolving styles or
executing target adapters. Use this before `dot_resolve` when an AI assistant
needs to understand target support by utility family.

The levels are family-level guidance from `getDotAxCatalog`, not a per-input
grammar or renderer test. A `native` row can still have omitted unsupported
values or target representation limits; use the engine's value-specific
contracts and concrete resolve/explain output. Do not copy the catalog into a
second MCP support matrix.

For example, query `dot_capabilities` with `{ "family": "textOverflow" }` to
find Web support and notes for the non-Web text hosts. Native
`dot_explain` reports `textOverflow` and `whiteSpace` dropped from the
style result. HUA UI Native `Text` consumes the composed `truncate` through
Dot's Text-specific entry, which supplies one line with tail ellipsis.
`dot_flutter_wire` with `{ "input": "truncate" }` returns
`recipe.textStyle.maxLines: 1` and `recipe.textStyle.overflow: "ellipsis"`;
apply these as Flutter Text widget props. For `line-clamp-2`, inspect
`styles.numberOfLines` on Native and `styles.textStyle` on Flutter for
the two-line recipe.

**Parameters:**

| Name                 | Type                                                                                                          | Required | Description                                                             |
| -------------------- | ------------------------------------------------------------------------------------------------------------- | -------- | ----------------------------------------------------------------------- |
| `target`             | `"web" \| "native" \| "flutter"`                                                                              | No       | Return support for a single target                                      |
| `category`           | `"box-model" \| "color" \| "layout" \| "typography" \| "visual-effect" \| "interaction" \| "platform-detail"` | No       | Filter by capability category                                           |
| `level`              | `"native" \| "approximate" \| "recipe-only" \| "plugin-backed" \| "unsupported"`                              | No       | Filter by support level; with `target`, only that target row is matched |
| `family`             | `string`                                                                                                      | No       | Exact capability family id, such as `"gradient"` or `"interactivity"`   |
| `limit`              | `number`                                                                                                      | No       | Maximum capability rows to return (default: `20`, max: `100`)           |
| `includeProperties`  | `boolean`                                                                                                     | No       | Include source CSS property names for each family                       |
| `includeExamples`    | `boolean`                                                                                                     | No       | Include representative utility examples for each family                 |
| `includeComposition` | `boolean`                                                                                                     | No       | Include internal marker composition metadata for composed families      |

**Response Shape:**

```ts
{
  schemaVersion: string,
  sourcePackage: "@hua-labs/dot",
  sourceExport: "getDotAxCatalog",
  filters: object,
  totalEntries: number,
  totalMatches: number,
  count: number,
  truncated: boolean,
  targets: Array<"web" | "native" | "flutter">,
  surfaces: string[],
  entries: Array<{
    id: string,
    label: string,
    category: string,
    description: string,
    support: object,
    caveats: string[],
    properties?: string[],
    examples?: string[],
    composition?: {
      kind: "finalized-style" | "class-child-selector",
      markers: string[],
      outputProperties: string[],
      notes: string[]
    }
  }>
}
```

**Example:**

Default compact input:

```json
{ "target": "native", "level": "unsupported", "limit": 2 }
```

`content[0].text` parsed:

```json
{
  "sourceExport": "getDotAxCatalog",
  "filters": { "target": "native", "level": "unsupported", "limit": 2 },
  "entries": [
    {
      "id": "animation",
      "support": { "target": "native", "level": "unsupported" }
    },
    {
      "id": "backdropFilter",
      "support": { "target": "native", "level": "unsupported" }
    }
  ]
}
```

Composition metadata is opt-in and remains separate from property details.
The marker names below describe the current internal output; they are not an
override API. The response is projected from Dot's catalog, not a second schema:

```json
{ "family": "ring", "includeComposition": true }
```

```json
{
  "entries": [
    {
      "id": "ring",
      "composition": {
        "kind": "finalized-style",
        "markers": [
          "__dot_ringWidth",
          "__dot_ringColor",
          "__dot_ringDefaultColor"
        ],
        "outputProperties": ["boxShadow"]
      }
    }
  ]
}
```

---

### dot_validate

Validate token recognition in a Dot utility string. With non-empty input, an
explicit `target` also requests target-specific style diagnostics. Empty or
whitespace-only input returns `{"valid":true,"errors":[],"resolved_count":0}`
and omits `report` and `summary`, even with a target.

`valid:true` means these recognition checks found no errors. It does not prove
CSSOM/cascade semantics, complete value grammar, target compilation or pixels.
The zero-exclusion summary has the same meaning described for `dot_explain`.

**Parameters:**

| Name         | Type                                    | Required | Description                                    |
| ------------ | --------------------------------------- | -------- | ---------------------------------------------- |
| `input`      | `string`                                | Yes      | Space-separated dot utility string to validate |
| `target`     | `"web" \| "native" \| "flutter"`        | No       | Target platform for capability caveats         |
| `dark`       | `boolean`                               | No       | Apply dark mode styles                         |
| `breakpoint` | `"sm" \| "md" \| "lg" \| "xl" \| "2xl"` | No       | Active breakpoint for responsive styles        |

**Validation Logic:**

- Each token is stripped of variant prefixes (e.g. `dark:`, `hover:`) and `!` (important flag) before resolution.
- A token is flagged as unrecognized if `dot(token)` returns an empty object, except for `sr-only` and `not-sr-only` (which produce no inline properties but are valid).
- `resolved_count` counts top-level keys in the full input's target output.
  For example, Flutter recipe metadata can contribute to the count.
- With non-empty input and an explicit `target`, `report` carries the same
  target diagnostics as `dot_explain`. A recognized utility can be dropped on
  that target with `valid: true`.
- For non-empty input with an explicit `target`, errors take summary priority.
  The summary is `Input validation failed. See errors and the target report.`
  The target report is still returned. With no errors, the summary follows
  `dot_explain`'s counts. Omitting `target` omits both `report` and `summary`.

**Response Shape:**

```ts
{
  valid: boolean,
  errors: string[],      // empty array when valid
  resolved_count: number, // number of top-level keys in the resolved output
  report?: DotCapabilityReport,
  summary?: string
}
```

**Example — valid input:**

Input:

```json
{ "input": "p-4 flex items-center" }
```

`content[0].text` parsed:

```json
{
  "valid": true,
  "errors": [],
  "resolved_count": 3
}
```

#### Example: web and Native numerals

Using the installed server, call each tool with the input shown
and parse `content[0].text` as JSON.

| Tool           | Input                                                         | Relevant result                                                                                                   |
| -------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `dot_explain`  | `{"input":"tabular-nums","target":"web"}`                     | `styles.fontVariantNumeric` is `"tabular-nums"` and `report` is empty.                                            |
| `dot_validate` | `{"input":"tabular-nums","target":"native"}`                  | `valid: true`, `resolved_count: 0`, and `report._dropped` lists `"fontVariantNumeric"`.                           |
| `dot_validate` | `{"input":"p-2 tabular-nums tabular-numz","target":"native"}` | `valid: false`. `errors` names the typo `tabular-numz`, and `report._dropped` still lists `"fontVariantNumeric"`. |

Native `dot_explain` returns empty `styles` and the same style-only drop report.
HUA UI Native Text and `dotText` can apply `fontVariant: ["tabular-nums"]`
on a Text host. Query `dot_capabilities` with `family: "numericTypography"`
for this distinction.

For `target: "flutter"`, `dot_explain` returns
`styles.textStyle.fontFeatures: ["tnum"]`. The property is recipe-only and
is absent from the drop list. A Flutter Text consumer maps the feature to
`FontFeature.tabularFigures()`. Check the selected archive when using a
pinned public install.

**Example — native target caveat:**

Input:

```json
{ "input": "p-4 blur-md", "target": "native" }
```

`content[0].text` parsed:

```json
{
  "valid": true,
  "errors": [],
  "resolved_count": 1,
  "report": {
    "_dropped": ["filter"],
    "_capabilities": {
      "filter": "unsupported"
    }
  },
  "summary": "1 properties dropped, 0 approximated"
}
```

**Example — invalid token:**

Input:

```json
{ "input": "p-4 fake-utility" }
```

`content[0].text` parsed:

```json
{
  "valid": false,
  "errors": ["Unrecognized or unsupported utility: \"fake-utility\""],
  "resolved_count": 1
}
```

When strict project settings reject an unknown token, `dot_validate` returns `valid: false` with the token in `errors`. A target report is omitted if the styles could not be resolved. Valid target inputs still include their capability report.


---

### Additional tools and coverage resource

These three tools use a strict `hua.package-mcp.v1` result envelope, not the
legacy payload shapes above. `dot_discover({})` returns adapter versions, package
coverage, tools, limits and exclusions. The adapter version matches MCP
`initialize`. The Dot, AOT and LSP versions identify the package manifests
used to build the adapter. Run the selected `dot-lsp --stdio` and check its LSP
`initialize` response to identify the server your editor actually uses.

`dot_css` accepts input≤8192characters,
optional naming(hash/atomic) and darkMode(class/media). For example:

```json
{ "input": "p-4", "naming": "hash" }
```

The actual result's parsed text and structuredContent match:

```json
{
  "schemaVersion": "hua.package-mcp.v1",
  "ok": true,
  "data": { "className": "dot-377dxy", "css": ".dot-377dxy { padding: 16px }" }
}
```

Class-name hashes are generated identifiers, not human API names. CSS is returned
without mounting a browser. Underlying class/target limits still apply.

`dot_aot_transform` accepts source≤32768characters and≤65536UTF8bytes,
optional target(web/native/flutter), and optional functionNames(1–16 identifier
strings, each≤80characters). It delegates to the **direct** dot-aot dependency:

```json
{
  "source": "import { dot } from '@hua-labs/dot'; export const style = dot('p-4');"
}
```

Success data has code/extractions/changed. Dynamic, unsupported or malformed
source can be returned unchanged with changed:false; this is not source execution
or syntax acceptance. No project loading, provider/native/editor execution or
file writes are offered. AOT follows its selected dependency's parsing/config
boundaries; this tool does not add whole-program analysis.

New-tool success is `{schemaVersion:"hua.package-mcp.v1",ok:true,data:{...}}`;
handled failure is `{schemaVersion:"hua.package-mcp.v1",ok:false,error:{code,message}}`
with isError:true. Identical normalized JSON appears in structuredContent and
one text block. Codes: INVALID_INPUT, UNSUPPORTED_CAPABILITY, OPERATION_FAILED,
RESULT_TOO_LARGE. SDK validation/unknown-tool/transport errors can have the SDK's
own envelope before handler code. Raw exceptions are not exposed by new handlers.

Only these new handlers enforce inputJSON256KiB/depth16/10000nodes, strings65536,
arrays100 and objects256keys per level; output512KiB. Domain schemas are smaller
and strict about unknown/prototype-sensitive fields. Transport parsing and six
legacy handlers are separate boundaries, not covered by a universal limit claim.

`resources/list` advertises `hua-dot://capabilities`; `resources/read` returns
application/json text containing the versioned success envelope with DOT_COVERAGE.
It is a read-only package description, not a live LSP/VS Code session. The Dot
core stays independent of MCP; this optional server package has its own required
SDK/Zod/Dot/AOT dependencies. There is no stable packaged JS factory/type API.

---

## Client Configuration

Use the absolute path to the installed project binary as the stdio command.
For example, replace the project path in `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "dot-mcp": {
      "command": "/absolute/path/to/project/node_modules/.bin/dot-mcp"
    }
  }
}
```

Other stdio clients can spawn the same executable with no arguments.

---

## Advanced Usage

### Chaining Tools

The nine tools can be chained, but first handle protocol errors and isError.
Parse successful legacy text according to its tool, or unwrap the new envelope's
data. Neither an envelope nor a successful capability query proves device support.

### Cross-Platform Workflow: capabilities → validate → resolve → explain

After connecting the client, pass each JSON object below to the MCP SDK’s
`client.callTool()`. These are the `params` of a `tools/call` request.

**Step 1 — Inspect target capability families first:**

```json
{ "name": "dot_capabilities", "arguments": { "target": "native", "level": "unsupported" } }
```

This is a read-only package metadata query. It does not execute `dot()` or a
target adapter.

**Step 2 — Validate the utility string:**

```json
{ "name": "dot_validate", "arguments": { "input": "p-4 blur-md grid grid-cols-3" } }
```

Confirms all tokens are recognized before committing to a target.

**Step 3 — Resolve for the target platform:**

```json
{
  "name": "dot_resolve",
  "arguments": { "input": "p-4 blur-md grid grid-cols-3", "target": "native" }
}
```

Read the resolved style object from the JSON text response. For this input, the Native adapter returns `{ "padding": 16 }`.

**Step 4 — Explain what was dropped:**

```json
{
  "name": "dot_explain",
  "arguments": { "input": "p-4 blur-md grid grid-cols-3", "target": "native" }
}
```

For the input resolved in Step 3, `report._dropped` lists `filter` and `gridTemplateColumns`, and `report._approximated` lists `display`. Use these details to choose a layout the app can render.

**Step 5 — Complete alternative tokens if needed:**

```json
{ "name": "dot_complete", "arguments": { "partial": "shadow" } }
```

Discover available tokens in a category to replace dropped properties.

---

## Upgrade from 0.2.0

Upgrade Node in the process that launches the MCP server and update any
client pin to 0.3.1. The project-local `dot-mcp` stdio command remains valid.
0.3.1 installs Core 0.4.1 and AOT 0.3.1 as direct dependencies.

Use version-specific discovery. The previous 0.2.0 listed six tools and
provided no `hua-dot://capabilities` resource. Version 0.3.0 keeps the six
tool names and adds discovery, CSS and AOT. Basic resolution/completion
continue using the legacy JSON text payload. Read `structuredContent.data`
from the new success envelope and check `structuredContent.ok`. Schema and
protocol errors can occur before a handler. Use the local binary command and
`tools/list` when a client's result differs from the examples.

## Troubleshooting

### Server Not Connecting

- Run the configured absolute path in a terminal and check that it starts the installed server.
- Check the MCP client logs. stdio transport errors (broken pipe, spawn failure) appear there, not in the terminal.
- Check `node --version` against the selected package floor above.

### Empty Responses or `{}`

- For a successful registered handler, parse the tool's documented text content shape. SDK/schema failures can use a protocol-level error envelope before package code runs.
- For `dot_resolve` with a `native` or `flutter` target, properties that are not supported on that platform are silently dropped. Use `dot_explain` to see what was omitted.
- For `dot_complete` with an empty `partial`, the response is limited to one representative token per category (up to `limit`). Provide a non-empty prefix to get targeted suggestions.

### Error Handling

SDK or schema validation can fail before a registered handler runs. Those
protocol-level failures are owned by the MCP SDK. Handler-owned failures use
the bounded error shape implemented by that tool; some currently return
`isError: true` with an `Error: ` text item, but that prefix is not a universal
SDK or package guarantee.

One current handler-owned shape is:

```json
{
  "content": [{ "type": "text", "text": "Error: <message>" }],
  "isError": true
}
```

Check the error message for parameter type mismatches (e.g., passing a number where a string is expected for `input`). All required parameters are marked in the Tool Reference above.
