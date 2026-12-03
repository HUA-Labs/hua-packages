# UI 3.0, Motion Core 3.0, and Dot release notes

Use Node.js `^24.22.3 || ^26.13.1` for installations, CI, SSR, and editor
or MCP hosts. The Node requirement rises from `>=20.16.0` for the previous
UI and Dot packages and from `>=20.0.0` for npm Motion Core 2.4.2.

| Package | Previous npm version | Release | Detailed changes |
| --- | --- | --- | --- |
| `@hua-labs/dot` | 0.3.0 | 0.4.0 | [Dot changelog](./packages/hua-dot/CHANGELOG.md) |
| `@hua-labs/dot-aot` | 0.2.0 | 0.3.0 | [AOT changelog](./packages/hua-dot-aot/CHANGELOG.md) |
| `@hua-labs/dot-lsp` | 0.1.4 | 0.2.0 | [LSP changelog](./packages/hua-dot-lsp/CHANGELOG.md) |
| `@hua-labs/dot-mcp` | 0.2.0 | 0.3.0 | [Dot MCP changelog](./packages/hua-dot-mcp/CHANGELOG.md) |
| `@hua-labs/ui` | 2.4.1 | 3.0.0 | [UI changelog](./packages/hua-ui/CHANGELOG.md) |
| `@hua-labs/motion-core` | 2.4.2 | 3.0.0 | [Motion Core changelog](./packages/hua-motion-core/CHANGELOG.md) |

## Installation order

Install Dot Core and, when used, Motion Core first. Dot AOT and Dot LSP
depend on Core 0.4.0. Dot MCP depends on Core 0.4.0 and AOT 0.3.0. UI uses
Dot 0.4.0 and accepts stable Motion Core 3.0.0 through its optional
`>=2.4.1` peer. Use React 19 or later, matching React DOM for Web, and
React Native 0.78 or later for Native. Install only the packages needed by
your project. Each package README contains a pinned example.

## Dot and authoring tools

- Dot 0.4.0 provides project-aware CSS, a new `/authoring` entry, and
  request-scoped collection for overlapping Node SSR. Copy cached style
  results before editing them and regenerate CSS and markup together
  after changing configuration. Native adapters and Flutter recipes
  have target-specific limits. Verify style application in the actual host.
- AOT 0.3.0 supports named-role CSS generation and configuration shared with
  the runtime. Vite and Babel imports remain. Dynamic and ambiguous calls
  stay at runtime. LSP 0.2.0 adds project-aware authoring and whole-token
  edits. Feed JSON settings to the editor and keep the project-local stdio
  launch. The first-party VSIX distribution channel is pending.
- Dot MCP 0.3.0 preserves the six tool names from 0.2.0 and adds
  `dot_discover`, `dot_css`, and `dot_aot_transform`. The installed
  nine-tool server provides `hua-dot://capabilities`. Start with
  `tools/list` and use the response shape for that version. Install or
  render returned styles in the consuming application.

## UI and SDUI V1

UI adds `@hua-labs/ui/styles/web.css` to the previous 27 imports.
For React Web, load the stylesheet and use `WebStylesProvider` for
responsive, state, and theme Dot on supported hosts. In Next App Router,
load global CSS in the layout and put the interactive example in a client
module. The public `@hua-labs/ui/sdui` entry exports the V1 validator,
renderer, and host diagnostics.

The Web installation comparison covered 29 normalized V1 host inputs.
With the tested tokens and provider, 10 hosts changed from 16px to 32px
at 390px and 900px, and 19 stayed at 16px. Those observations include
local Checkbox and Switch interactions and the documented overlay wrapper
boundaries. Consult the manifest and host guide for other nodes or styles.
The comparison covers those Web paths and does not establish Native or
general CSS support.

## Motion Core

Web keeps the root entry. Native uses `/native` or the React Native export
condition. Native ESM and CJS declarations work without DOM globals.
`/manifest` provides React-free metadata. `useSequence` remains deprecated
and available. Use `useOrchestration` for new timelines. Its step duration,
absolute step delay, and seek position use seconds. Its `loopDelay` and
the legacy `useSequence` item delay use milliseconds. The opt-in fade,
keyed stagger, and press preview also uses milliseconds for `durationMs`
and `staggerDelayMs`. Reduced motion shows the final state immediately
and the host owns actions and focus. Web preview hooks run in a client
component.

Flutter preview uses the companion Dart source and the shared JSON fixture.
The npm package ships the fixture. Physical iOS and Android rendering was
outside the preview verification. UI and Motion MCP are private adapters
for authorized consumers.
