# @hua-labs/dot-mcp

## 0.3.2

### Patch Changes

- Use Dot 0.5 for style resolution and clarify how to inspect dropped and approximated styles with dot_explain.
- Updated dependencies
- Updated dependencies
  - @hua-labs/dot-aot@0.3.2
  - @hua-labs/dot@0.5.0

## 0.3.1

### Patch Changes

- The public stdio server uses the corrected Dot CSS compiler and AOT extraction. When strict validation fails, dot_validate returns its validation payload with valid false, the token error, and no target report if resolution failed. Valid inputs still include target caveats. Start with tools/list for the nine registered tools. Use dot_discover and the capabilities resource for coverage and limits.
- Updated dependencies
- Updated dependencies
  - @hua-labs/dot-aot@0.3.1
  - @hua-labs/dot@0.4.1

## 0.3.0

### Minor Changes

- Retains the six existing tool names and adds `dot_discover`, `dot_css` and
  `dot_aot_transform`. The installed 0.3.0 binary lists nine tools and serves
  `hua-dot://capabilities`. Installed discovery and resource data matched.
  The CSS example returned 16px padding and a responsive query for
  `p-4 md:p-8`. The application owns stylesheet application.
- Admits validated data-only project settings in the relevant tool schemas.
  Completion uses the Core authoring catalog; target diagnostics retain
  dropped/approximated detail. Existing basic payloads remain JSON text.
  New tools use a structured envelope. AOT is bounded and neither evaluates
  input code nor transforms ambiguous runtime calls. Flutter wire is recipe data.
- Uses Core 0.4.0 and AOT 0.3.0 as direct dependencies. Retain the local
  `dot-mcp` stdio command and update client pins. Inspect `tools/list` before
  calling additions. 0.2.0 has neither discovery resource nor CSS/AOT tools.
- Requires Node `^24.22.3 || ^26.13.1`, up from `>=20.16.0`.

- 6c7fbd8: Update Dot's project-aware CSS and authoring tools, ship the AOT guide and expose the installed MCP discovery contract.

### Patch Changes

- Updated dependencies [6c7fbd8]
  - @hua-labs/dot@0.4.0
  - @hua-labs/dot-aot@0.3.0

## 0.2.0

### Minor Changes

- 1671abf: Release the reviewed Dot-to-UI source train: Dot adds the Flutter wire entry, Dot AOT adds fail-closed static option extraction, Dot LSP aligns installed server identity and Node support, Dot MCP adds Flutter wire tooling with manifest-derived identity, and UI projects the reviewed public component profile.

### Patch Changes

- Updated dependencies [1671abf]
  - @hua-labs/dot@0.3.0

## 0.1.3

### Patch Changes

- Restore npm provenance enforcement for dot-family releases and keep the public dot README concise.
- Updated dependencies
  - @hua-labs/dot@0.2.2

## 0.1.2

### Patch Changes

- Updated dependencies
  - @hua-labs/dot@0.2.1

## 0.1.1

### Patch Changes

- Updated dependencies
  - @hua-labs/dot@0.2.0

## 0.1.1

### Patch Changes

- Package consolidation for public release.
  - **ui**: className → dot migration, dashboard decomposition into semantic subpaths, OKLCH color palette, SDUI registry expansion
  - **motion-core**: absorb 18 hooks from hua-pro (auto-play, orchestration, interaction, specialized)
  - **hua**: remove pro re-exports, update umbrella exports for motion-core absorption
  - **i18n**: I18nPlatformAdapter, legal document migration, dependency updates
  - **utils/hooks/state**: dependency updates
  - **security**: remove private flag, public release preparation
  - **eslint-plugin-i18n**: public release with documented API
  - **dot ecosystem**: first public npm publish (dot, dot-aot, dot-lsp, dot-mcp)

- Updated dependencies
  - @hua-labs/dot@0.1.1
