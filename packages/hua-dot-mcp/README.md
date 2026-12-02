# @hua-labs/dot-mcp

Stdio MCP server for Dot. Published 0.2.0 exposes six tools. A separately installed platform candidate can expose discovery, CSS and AOT tools when they appear in tools/list.

[![npm version](https://img.shields.io/npm/v/@hua-labs/dot-mcp.svg)](https://www.npmjs.com/package/@hua-labs/dot-mcp)
[![npm downloads](https://img.shields.io/npm/dm/@hua-labs/dot-mcp.svg)](https://www.npmjs.com/package/@hua-labs/dot-mcp)
[![license](https://img.shields.io/npm/l/@hua-labs/dot-mcp.svg)](https://github.com/HUA-Labs/hua-packages/blob/main/LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue)](https://www.typescriptlang.org/)

## Features

- **dot_resolve — convert utility strings to style objects (web CSSProperties, RN StyleSheet, Flutter recipe)**
- **dot_explain — resolve + capability report (dropped/approximated properties per target)**
- **dot_flutter_wire — produce the canonical versioned Flutter recipe wire bytes owned by @hua-labs/dot/flutter**
- **dot_complete — autocomplete suggestions with category labels (prefix + substring matching)**
- **Published completion — basic token suggestions from dot_complete in npm 0.2.0**
- **Candidate completion — shares the Dot authoring catalog with LSP and can include detail for supplied projectConfig**
- **dot_capabilities — query the package-owned AX capability catalog without resolving styles**
- **dot_validate — check utility strings for unrecognized tokens**
- **Candidate only: dot_discover — package/tool coverage and host exclusions**
- **Candidate only: dot_css — request-local CSS generation using the public Dot class entry**
- **Candidate only: dot_aot_transform — bounded in-memory source transformation without source evaluation**
- **Candidate only: hua-dot://capabilities — read-only JSON resource describing tool coverage and limits**
- **Cross-platform support — web, native (React Native), and flutter targets**
- **MCP error boundary — SDK or schema validation can fail before a registered handler; handler error text is not universal**

## Installation

```bash
# Set DOT_MCP_VERSION to the exact published version you want to install.
npm install --save-exact "@hua-labs/dot-mcp@${DOT_MCP_VERSION:?Set DOT_MCP_VERSION to the selected published version}"
```

## Quick Start

```bash
# Start the project-local server using stdio.
./node_modules/.bin/dot-mcp

# Inspect tools/list in your MCP client. The historical 0.2.0 lists six tools.
# On the nine-tool adapter, call dot_discover with {} or read hua-dot://capabilities.
```

## API

| Export | Type | Description |
|--------|------|-------------|
| `dot_resolve` | function | Resolve selected-context style data. Params: input, target, dark, breakpoint. State maps use the package dotMap API. Use dot_css for selectors/media when the selected adapter lists it. No event handling or rendering. |
| `dot_explain` | function | Resolve styles and target adapter diagnostics. In the candidate, zero exclusions means no drops or approximations for resolved properties. Verify CSSOM, cascade and renderer behavior in the host. |
| `dot_flutter_wire` | function | Produce the canonical Flutter recipe wire string. Params: input, dark?, breakpoint?. Flutter is fixed; target selectors and other unknown members are rejected. |
| `dot_complete` | function | Get suggestions for partial (string) and limit? (number, default 20). The candidate also accepts data-only projectConfig and includes detail when it is provided. |
| `dot_capabilities` | function | Query package-owned family-level AX guidance, not per-input grammar or renderer proof. Params: target?, category?, level?, family?, limit?, includeProperties?, includeExamples?, includeComposition?. |
| `dot_validate` | function | Check token recognition via valid, errors and resolved_count. With non-empty input, an explicit target adds a report and summary. Empty or whitespace-only input omits both fields. Candidate validation errors take summary priority while target exclusions remain in the report. |
| `dot_discover` | function | Strict empty input returns package-backed tools, versions, engine-contract links, limits and host exclusions in hua.package-mcp.v1. |
| `dot_css` | function | Params: input (max8192 characters), naming? (hash/atomic), darkMode? (class/media). Returns className/css in hua.package-mcp.v1; does not render a browser. |
| `dot_aot_transform` | function | Params: source (max32768 characters/64KiB), target? (web/native/flutter), functionNames? (1–16 identifiers, max80 characters each). Returns code/extractions/changed in hua.package-mcp.v1. Dynamic or unparseable code may remain unchanged. |

## Detailed Guide

[Detailed Guide](./DETAILED_GUIDE.md) — Tool contracts, Flutter wire delegation, completion boundaries, and MCP error handling.

The Detailed Guide is included in the package tarball.

## Engine contract for agents

[Dot AI Guide](https://github.com/HUA-Labs/hua-packages/blob/main/packages/hua-dot/AI_GUIDE.md)
is also packed as `AI_GUIDE.md` in `@hua-labs/dot` and owns route selection; its Detailed Guide owns composition/priority,
state/cascade, cache/configuration and unit/target limits. MCP projects that
authority, not a second token/capability schema. Discovery and the coverage
resource expose the same owner link. These tools do not configure tokens,
handle UI events or mount renderers; CSS scopes collect rules rather than
isolating global engine configuration. See the packed guide for legacy
summary/validation meanings and unchanged response-envelope boundaries.

## Inspect an installed adapter

Pin the selected CLI version and use the client's normal stdio setup.
Call `tools/list` before choosing a tool. Published `dot-mcp@0.2.0`
provides `dot_resolve`, `dot_explain`, `dot_flutter_wire`, `dot_complete`,
`dot_capabilities` and `dot_validate`. Use `dot_complete` for suggestions
and `dot_resolve` for style data. This installed version does not expose
the discovery envelope, CSS/AOT tools or capabilities resource below.

When the installed adapter lists the additional tools, call
`dot_discover` with an empty object. Then use `dot_css` with a finite
literal such as `p-4 md:p-8` to inspect CSS and its media query. The
application owns stylesheet installation, inline styles and browser checks.
Use `dot_aot_transform` only for the supported source and target and
inspect the unchanged/dynamic portions before applying a patch.
The separate Dot editor authoring entry is not a server tool.
UI import discovery belongs to the optional private UI adapter and its
reviewed installed-authority seal.

## Platform candidate tools and resource

The six legacy tools keep their existing payload shapes. The three additional
tools `dot_discover`, `dot_css`, `dot_aot_transform` use `hua.package-mcp.v1`:
success is `{schemaVersion:"hua.package-mcp.v1",ok:true,data:{...}}`; handled
failures use `ok:false,error:{code,message}` and `isError:true`. The same
normalized object appears in `structuredContent` and one JSON text block.
Codes are INVALID_INPUT, UNSUPPORTED_CAPABILITY, OPERATION_FAILED and
RESULT_TOO_LARGE; SDK validation may reject before these handlers.

`dot_css` delegates to `@hua-labs/dot/class` and `dot_aot_transform` to the
direct dependency `@hua-labs/dot-aot`. The core Dot runtime does not depend
on MCP. Supplied code is never evaluated; no project files are read or
written, no provider/editor processes are launched. LSP/VS Code execution
is host-dependent and not supplied by dot_complete or these tools.

New-handler input JSON is bounded to256KiB/depth16/10000nodes, arrays100,
objects256keys per level; output512KiB. Domain schemas impose smaller limits
and reject extra fields/prototype-sensitive names. These limits are not
retroactively asserted for the six legacy handlers or transport parser.
`hua-dot://capabilities` is a read-only application/json resource with the
same versioned coverage envelope. It describes capabilities, not a live
editor/native session or device verification.

## Package Surface

`@hua-labs/dot-mcp` is installed and executed as a CLI/MCP server package.
Its public package surface is the `dot-mcp` binary, which exposes MCP
tools over stdio. The package does not publish a stable JavaScript import
API or TypeScript type surface; tool contracts are documented as MCP
runtime capabilities.

## Tool Authority Boundaries

`dot_flutter_wire` imports `createFlutterRecipeWire` and
`serializeFlutterRecipeWire` from `@hua-labs/dot/flutter`; the Dot Flutter
entry owns the executable recipe schema and canonical bytes.

Published 0.2.0 supports plain `partial` and `limit` completion. In the
platform candidate, `dot_complete` uses `createDotAuthoring` from
`@hua-labs/dot/authoring`, the same owner used by the LSP. Pass a data-only
`projectConfig` when the installed tool schema exposes it. The candidate
then builds the catalog for that request and includes a `detail` string
with each suggestion. Completion does not prove target rendering.

SDK or schema validation can fail before a registered handler runs. Those
failures use the MCP SDK's protocol envelope. Handler-owned failures use
the bounded text/error shapes implemented by the individual tool; neither
boundary is a universal response-wrapper or `Error: ` prefix guarantee.

## Tool Examples

**Published dot_complete:** `{ "partial": "p-4", "limit": 1 }`.

**Candidate dot_complete with project settings:**

```json
{
  "partial": "p-4",
  "limit": 1,
  "projectConfig": { "theme": { "spacing": { "4": "40px" } } }
}
```

The candidate suggestion for `p-4` includes `detail: "padding: 40px"`.
Use the same project settings in the build and LSP when comparing tokens.

**dot_resolve:**
```json
{ "input": "p-4 flex items-center bg-blue-500", "target": "web" }
→ { "padding": "16px", "display": "flex", "alignItems": "center", "backgroundColor": "#0079b1" }
```

**dot_explain (native target):**
```json
{ "input": "p-4 blur-md grid grid-cols-3", "target": "native" }
→ { "styles": {"padding":16}, "report": { "_dropped": ["filter", "gridTemplateColumns"], "_approximated":["display"], "_capabilities": {...} }, "summary":"2 properties dropped, 1 approximated" }
```

**dot_flutter_wire:**
```json
{ "input": "p-4 cursor-pointer", "dark": false, "breakpoint": "md" }
→ "<canonical @hua-labs/dot/flutter recipe wire JSON>"
```

The exact wire schema, version, recipe, and metadata fields are owned by
the exported `createFlutterRecipeWire` and `serializeFlutterRecipeWire`
helpers from `@hua-labs/dot/flutter`. This MCP tool returns those exact
serialized bytes; it does not implement or prove a Dart runtime, Flutter
widget, renderer, or device-parity path.

The input object is strict. `target` and every other unknown member fail
MCP input validation instead of being stripped or ignored.

**dot_validate:**
```json
{ "input": "p-4 bg-bogus flex" }
→ { "valid": false, "errors": ["Unrecognized or unsupported utility: \"bg-bogus\""], "resolved_count": 2 }
```

**Candidate target diagnostics:** pass `tabular-nums` as `input` and
`web` as `target` to `dot_explain` to read `styles.fontVariantNumeric`.
With target `native`, `dot_validate` returns `valid: true` for that input
with `fontVariantNumeric` in `report._dropped` for style-only output.
React Native Text can consume the token through `dotText`. For `flutter`,
`dot_explain` returns `styles.textStyle.fontFeatures: ["tnum"]` as recipe
data for a Text consumer. A typo makes `valid` false and leaves the target
report available. Read the diagnostic payloads in
`content[0].text` even when `dot_discover` is available. See the
[candidate examples](./DETAILED_GUIDE.md#candidate-example-web-and-native-numerals).

**dot_capabilities:**
```json
{ "family": "ring", "includeComposition": true }
→ { "sourceExport": "getDotAxCatalog", "entries": [{ "id": "ring", "composition": { "kind": "finalized-style", ... } }] }
```

## Related Packages

- [`@hua-labs/dot`](https://www.npmjs.com/package/@hua-labs/dot)
- [`@hua-labs/dot-lsp`](https://www.npmjs.com/package/@hua-labs/dot-lsp)

## License

MIT — [HUA Labs](https://hua-labs.com)
