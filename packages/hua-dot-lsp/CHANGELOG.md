# @hua-labs/dot-lsp

## 0.3.0

### Minor Changes

- Complete flex factors and basis values in plain text and snippet clients. Replace the current token as a unit and validate it against Dot 0.5.

### Patch Changes

- Updated dependencies
  - @hua-labs/dot@0.5.0

## 0.2.1

### Patch Changes

- Hover returns the token under the cursor when utilities are separated by tabs or newlines. In strict projects, target diagnostics report a typo alongside caveats for the recognized styles in the same expression. Existing editor stdio setup and application strict behavior carry forward.
- Updated dependencies
  - @hua-labs/dot@0.4.1

## 0.2.0

### Minor Changes

- Uses Core 0.4.0 and its bounded project-aware authoring catalog. JSON
  `initializationOptions.dot.projectConfig` enables configured tokens and
  breakpoint prefixes across completion, hover and diagnostics. Updates
  replace a snapshot. No project code is executed.
- Whole-token completion edits preserve variants and handle mid-token input.
  Hover reports style values and diagnostics report target caveats. The
  installed `dot-lsp --stdio` launch and initialize identity still apply.
  The 500-result completion cap and target limits apply independently of editor
  integration. The first-party VSIX remains channel-pending.
- Update the Node path used by the editor from the old `>=20.16.0` contract
  to `^24.22.3 || ^26.13.1`. Install the version in the project and point the
  editor at its local executable.

- 6c7fbd8: Update Dot's project-aware CSS and authoring tools, ship the AOT guide and expose the installed MCP discovery contract.

### Patch Changes

- Updated dependencies [6c7fbd8]
  - @hua-labs/dot@0.4.0

## 0.1.4

### Patch Changes

- 1671abf: Release the reviewed Dot-to-UI source train: Dot adds the Flutter wire entry, Dot AOT adds fail-closed static option extraction, Dot LSP aligns installed server identity and Node support, Dot MCP adds Flutter wire tooling with manifest-derived identity, and UI projects the reviewed public component profile.
- Updated dependencies [1671abf]
  - @hua-labs/dot@0.3.0

## 0.1.3

### Patch Changes

- Restore npm provenance enforcement for dot-family releases and keep the public dot README concise.
- Updated dependencies
  - @hua-labs/dot@0.2.2

## 0.1.2

### Patch Changes

- Align public documentation claims with current dot resolver and AX catalog evidence.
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
