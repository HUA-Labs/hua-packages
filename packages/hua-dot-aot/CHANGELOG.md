# @hua-labs/dot-aot

## 0.3.2

### Patch Changes

- Resolve utility classes with Dot 0.5 so compiled text sizes and flex styles agree with runtime output.
- Updated dependencies
  - @hua-labs/dot@0.5.0

## 0.3.1

### Patch Changes

- Generated named Web roles use the corrected Dot selector compiler. Vite, the parser-backed API, and Babel keep a call at runtime when its build-time resolution encounters an unrecognized utility. A separate valid literal still extracts. Dynamic options and expressions retain their runtime behavior.
- Updated dependencies
  - @hua-labs/dot@0.4.1

## 0.3.0

### Minor Changes

- Uses Core 0.4.0. Existing root, Vite and Babel imports remain available,
  and the optional Vite peer remains `>=5`.
- Adds `compileWebStyles` for named roles and accepts a data-only
  `projectConfig` across supported extraction paths. The build and the runtime
  must use the same token definitions; keep dynamic or later-configured
  consumers at runtime if the build cannot reproduce that config.
- Parser- and binding-aware admission leaves unverified, malformed and dynamic
  calls unchanged. The README's named-import `dot("p-4")` extracts one style
  with 16px padding. AOT shares Core target limits. Next.js SWC does not run the
  Babel entry without a Babel pipeline.
- Requires Node `^24.22.3 || ^26.13.1`, up from `>=20.16.0`.

- 6c7fbd8: Update Dot's project-aware CSS and authoring tools, ship the AOT guide and expose the installed MCP discovery contract.

### Patch Changes

- Updated dependencies [6c7fbd8]
  - @hua-labs/dot@0.4.0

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
