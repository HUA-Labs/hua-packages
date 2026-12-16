# @hua-labs/dot

## 0.5.0

### Minor Changes

- Support explicit flex basis and grow and shrink factors, distinguish text lengths from colors, and carry layout constraints into SwiftUI and Compose output. Regenerate native layouts with the updated compiler.

## 0.4.1

### Patch Changes

- Class-based dark styling combines with group and peer conditions in either prefix order. For example, dark group hover now works when the theme is on a group ancestor or higher in the tree. Hash and atomic class names and media dark mode retain their existing behavior. Web variants require installed class CSS or the supported UI provider path. React Native receives native style values. Flutter receives recipe data for a consumer to render.

## 0.4.0

### Minor Changes

- Added `/authoring` for bounded project-aware token completion and inspection.
  The root, class, native, Flutter, and codegen entries and the `dot-codegen`
  command continue to work. Use `createDot(config)` for independent engine instances.
- CSS generation resolves project configuration on the first call. Configured
  classes keep separate cache identities, and class and inline resolution agree
  for shared settings such as `rounded-lg`. Regenerate CSS and markup together
  after changing config and use the returned class name.
- Request-scoped Node CSS collection isolates overlapping requests, including
  the first synchronous call after import. The production Next Docs comparison
  observed distinct initial-request rules and correct styles across client
  navigation. Use explicit scopes for concurrency and the matching stylesheet
  or Shadow Root. Edge rendering remains outside that observation.
- Resolver updates cover composition and priority, state maps, geometry and
  units, gradients, shadows, and Web `tabular-nums`. Inspect adapter drops and
  approximations using `dotExplain`. Flutter wire output remains recipe data.
  Native core drops `tabular-nums`; a target-specific Text host can support it.
- Cached style output is deeply frozen. Copy values before applying explicit
  overrides. For example, spread `dot("p-4")` into a new object; the installed
  example retains the 16px base value. Copy nested state/recipe values at the
  level you change.
- All four Dot packages move from Node `>=20.16.0` to
  `^24.22.3 || ^26.13.1`. Upgrade development, CI and SSR before installing.

- 6c7fbd8: Update Dot's project-aware CSS and authoring tools, ship the AOT guide and expose the installed MCP discovery contract.

## 0.3.0

### Minor Changes

- 1671abf: Release the reviewed Dot-to-UI source train: Dot adds the Flutter wire entry, Dot AOT adds fail-closed static option extraction, Dot LSP aligns installed server identity and Node support, Dot MCP adds Flutter wire tooling with manifest-derived identity, and UI projects the reviewed public component profile.

## 0.2.2

### Patch Changes

- Restore npm provenance enforcement for dot-family releases and keep the public dot README concise.

## 0.2.1

### Patch Changes

- Align public documentation claims with current dot resolver and AX catalog evidence.

## 0.2.0

### Minor Changes

- Dot style engine improvements: semantic tokens (info/success/warning), space-y auto-flex, native codegen (Swift & Compose), test stability fixes.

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
