# @hua-labs/ui

## 4.0.0

### Major Changes

- Remove TransactionsTable and its DataTable alias. Update imports from @hua-labs/ui/data and @hua-labs/ui/advanced/dashboard that use these exports before upgrading. Use EntityList for entity lists. Add CandlestickChart and improve chart keyboard navigation, responsive dashboard grids, and timeline hydration. Import charts and metrics from @hua-labs/ui/data when drag and drop is unnecessary.

### Patch Changes

- Updated dependencies
  - @hua-labs/dot@0.5.0

## 3.1.0

### Minor Changes

- Add range selection to DatePicker, optional DOT colors to ColorPicker, custom SVG and motion options to LoadingSpinner, selectable CodeBlock headers, and container-scoped DotNav. Improve keyboard focus, contrast, overlays, dashboard controls, and localized feedback.

## 3.0.1

### Patch Changes

- The public /sdui V1 validator reports the path of malformed nodes, invalid props, children, style or event containers, and legacy fields in the same descriptor. Valid descriptors still use the same renderer. Render after validation succeeds and show the issue paths when validation fails. Modal, Drawer and Popover preserve an initial focus target that can receive focus or forwards it inside the panel. Otherwise they try the available controls and fall back to the panel. A heading can opt in with tabIndex -1. Escape returns focus to the trigger. The README shows public Web CSS and a responsive Box, then links to V1 validation and rendering. The UI MCP adapter remains internal.
- Updated dependencies
  - @hua-labs/dot@0.4.1

## 3.0.0

Upgrade from the previous npm release, 2.4.1.

### Added and improved

- Added the public `@hua-labs/ui/styles/web.css` entry for React Web. Pair it
  with `WebStylesProvider` for responsive, state, and theme Dot on supported
  hosts. Apps can compose those tokens with their own Web classes and explicit
  styles. UI uses Dot 0.4.0.
- Expanded public Web class support on form controls, feedback, navigation,
  overlays, dashboard cards and tables, Kanban parts, and landing sections.
  The detailed guide explains the style inputs and the host-specific boundaries.
- Added explicit Landing and ActionToolbar styling inputs alongside legacy
  calls. Updated responsive styling on supported form and overlay hosts,
  Avatar image and fallback, code displays, theme and language controls,
  motion cards, and Carousel.
- The retained `@hua-labs/ui/sdui` entry exposes V1 schema validation,
  manifest/host diagnostics, and rendering examples. Registered Web host
  handling now covers more form, layout, feedback, navigation, and overlay
  paths. Verified examples include Box with Label/Input, the Card family
  and Header/Spacer. Check the manifest for your node and the host's style
  capabilities.
- Updated Select form, keyboard and accessible-name behavior, and fixed
  YearlyHeatmap dropping the current day in a 53-week leap-year edge case.
  Added the missing React DOM peer classification for Web portal entry points.
- Shipped a public quick start, an installed detailed guide, and an AI guide
  that does not require the internal UI MCP adapter.

### Compatibility and migration

- Node `^24.22.3 || ^26.13.1` replaces `>=20.16.0`. React 19 remains the
  minimum. The optional React Native peer now starts at 0.78.0. Use matching
  React DOM for Web. The optional Motion Core minimum is now 2.4.1.
  Stable Motion Core 3.0.0 is in range. Existing in-range stable versions
  can be retained. A 3.0.0 prerelease is outside the declared peer range.
- All 27 public import paths from 2.4.1 remain; `/styles/web.css` makes 28.
  The V1 validator is exposed by `/sdui`; `/sdui/validation` and `/ax`
  remain workspace-only. Register an app-provided Lucide resolver if using
  Lucide icons. See the detailed guide for optional Kanban peers.
- Add a visible associated `Label` or an explicit `aria-label` to every
  Select. Native options continue to use the browser's picker.
- Markdown raw HTML is escaped. Review snapshots and content that relied on
  raw markup rendering. Directional overrides can change the shape of a
  merged style object; compare computed values or the resulting longhands.
- Existing legacy Dot inputs on Landing and ActionToolbar still work.
  Prefer the new explicit Dot and app class props when adding styles.

### Support boundaries

The Web provider example and V1 form are available through the public install.
Conditional and SDUI styles vary by host. For example, the Web Checkbox row
and Switch track keep base padding for the tested breakpoint pair, and
Tooltip and Popover apply node Dot to the wrapper. The V1 host examples
document Panel's named style variants and where to check computed styles.
Native picker appearance and device behavior depend on the runtime. The UI MCP adapter remains internal. See
the [upgrade guide](./DETAILED_GUIDE.md#upgrade-from-241) for steps and examples.

## 2.4.1

### Patch Changes

- 832447e: Refresh the public UI package description, keywords, README, Detailed Guide, and AI documentation.

## 2.4.0

### Minor Changes

- 1671abf: Release the reviewed Dot-to-UI source train: Dot adds the Flutter wire entry, Dot AOT adds fail-closed static option extraction, Dot LSP aligns installed server identity and Node support, Dot MCP adds Flutter wire tooling with manifest-derived identity, and UI projects the reviewed public component profile.

### Patch Changes

- Updated dependencies [1671abf]
  - @hua-labs/dot@0.3.0

## 2.3.0

### Minor Changes

- feat(hua-ui): dot token unification, a11y polish, component normalization

  ### @hua-labs/ui (2.2.0 → 2.3.0)
  - Unify raw px/rem spacing to dot tokens across 35+ components
  - Add MotionConfigProvider, useMotionConfig, useComponentMotion exports
  - Card, Text, Pressable, Form a11y improvements (useId, WCAG touch targets)
  - Normalize hover/focus/transition/disabled styles across all interactive components
  - Add primary to all Record<Color> maps
  - className → dot prop migration support
  - Phase D/E/F normalization (disabled, colors, form-size)

  ### @hua-labs/motion-core (2.4.0 → 2.4.1)
  - Fix any types in motion hooks
  - Normalize hover/focus/transition utilities

### Patch Changes

- Updated dependencies
  - @hua-labs/motion-core@2.4.1

## 2.2.0

### Minor Changes

- Rewrite Dropdown with @floating-ui/react: Portal rendering, ARIA listbox, flip/shift/offset positioning, keyboard navigation, full i18n migration

### Patch Changes

- Updated dependencies
  - @hua-labs/motion-core@2.3.0

## 2.1.1

### Patch Changes

- docs: update package READMEs and clean internal references
- Updated dependencies
  - @hua-labs/motion-core@2.2.3

## 2.0.2

### Patch Changes

- Complete test coverage across all 16 packages (3,255 tests). Regenerate README.md and ai.yaml documentation for all packages. Fix docs-engine vitest compatibility.

## [Unreleased] - 2026-01-11

### Added

- **ColorPicker**: Tailwind 색상 팔레트 + HSL 커스텀 피커 지원
  - Tailwind 탭: 전체 Tailwind CSS 색상 프리셋
  - Custom 탭: HSL 2D 피커 + Hue 슬라이더 + HEX 입력
  - Black, White, Transparent 특수 색상 지원
  - `disabled` prop 지원
  - `forwardRef` 지원

- **MicroMotion System**: "스륵 부드럽고 쫀득한" 마이크로 모션
  - `useMicroMotion` 훅
  - `getMicroMotionClasses` 유틸리티
  - CSS 변수 기반 일관된 이징/듀레이션
  - 프리셋: `instant`, `snappy`, `smooth`, `gentle`

- **SDUI (Server-Driven UI)**: 새 엔트리 포인트
  - `@hua-labs/ui/sdui` export 추가
  - 서버 주도 UI 렌더링 지원

### Changed

- **Button hover 효과 개선**
  - `scale`: 1.05 → 1.02 (더 미묘하게) + `active:scale-[0.98]` 클릭 피드백
  - `glow`: 하드코딩 blue/cyan → `shadow-primary/20` 테마 연동
  - `slide`: -1 → -0.5 (더 미묘하게)

- **ESLint v9 Flat Config 마이그레이션**
  - `eslint.config.mjs` 신규 생성
  - `typescript-eslint` ^8.35.1 사용
  - `eslint-plugin-react-hooks` ^5.2.0 사용

- **의존성 업데이트**
  - React: ^19.2.1
  - TypeScript: ^5.9.3
  - ESLint: ^9.39.1
  - lucide-react: ^0.562.0

### Fixed

- **조건부 Hooks 호출 버그 수정** (React rules-of-hooks 위반)
  - `Checkbox.tsx`, `Radio.tsx`, `Switch.tsx`, `Modal.tsx`
  - `id || React.useId()` → `const generatedId = useId(); id || generatedId`

- **ThemeProvider 타입 export 누락**
  - `ThemeProviderProps`, `ThemeProviderState` export 추가

---

## 1.1.0-alpha.5

### Patch Changes

- eb4e132: docs(ui): update icon system documentation (Untitled → Iconsax)
  - Replace all mentions of 'Untitled' with 'Iconsax' in icon documentation
  - Update README_ICONS.md and ICON_SYSTEM.md
  - Addresses copyright concerns with Untitled Icons

## 1.1.0-alpha.4

### Patch Changes

- d997d6b: # npm Provenance & Documentation Improvements

  ## npm Provenance (출처증명)
  - Add npm provenance support for all packages
  - Configure `.npmrc` with `provenance=true`
  - Add `id-token: write` permission to release workflow
  - Enhance supply chain security with package attestations

  ## Documentation Enhancements
  - **Badges**: Standardize badges across all package READMEs
    - Add npm downloads badge to all packages
    - Add TypeScript badge to all packages
    - Ensure consistent badge formatting

  - **Bilingual Support**: Improve Korean-English navigation
    - Add language navigation links to all READMEs
    - Format: `[English](#english) | [한국어](#korean)`
    - Maintain consistent bilingual structure

  ## Affected Packages

  All 9 packages receive patch updates for documentation and provenance:
  - @hua-labs/hua-ux
  - @hua-labs/ui
  - @hua-labs/motion-core
  - @hua-labs/i18n-core
  - @hua-labs/i18n-core-zustand
  - @hua-labs/i18n-loaders
  - @hua-labs/i18n-beginner
  - @hua-labs/state
  - create-hua-ux

- Updated dependencies [d997d6b]
  - @hua-labs/motion-core@2.1.0-alpha.3

## 1.1.0-alpha.3

### Patch Changes

- f7d08f1: chore: align external dependency versions across all packages
  - Introduce syncpack for automated dependency version management
  - Align @types/node to ^25.0.3 across all packages
  - Align TypeScript to ^5.9.3 across all packages
  - Align React ecosystem packages to consistent versions
  - Add dependency management scripts: deps:check, deps:fix, deps:format

  This ensures consistent behavior across the monorepo and prevents version conflicts.

- Updated dependencies [f7d08f1]
  - @hua-labs/motion-core@2.1.0-alpha.2

## 1.1.0-alpha.2

### Patch Changes

- a1aa8e9: fix: Fix package.json exports to use dist instead of src

  Fixed exports configuration in @hua-labs/state and @hua-labs/ui:
  - Changed all import/require paths from src/_.ts to dist/_.js
  - Fixed module field to point to dist/_.js instead of dist/_.mjs
  - This resolves "Module not found" and "Missing module type" errors in Next.js projects

  Affected packages:
  - @hua-labs/state: Fixed main entry and integrations/i18n exports
  - @hua-labs/ui: Fixed main entry and all subpath exports (advanced, form, navigation, feedback, components)

## 1.1.0-alpha.1

### Minor Changes

- Public alpha release with complete documentation
  - Complete README standardization across all packages
  - Comprehensive DETAILED_GUIDE documentation for each package
  - Optimized npm keywords for better discoverability
  - Professional documentation tone and structure
  - All packages updated to alpha.0.2

### Patch Changes

- Updated dependencies
  - @hua-labs/motion-core@2.1.0-alpha.1

## 0.1.0-alpha.0.1

### Minor Changes

- 31920d5: Major update to UI package with advanced features and improved build
  - Updated build system to use tsup for optimal bundling
  - Added advanced UI components including Dashboard and Motion modules
  - Improved component architecture and exports
  - Enhanced TypeScript support with better type definitions
  - Added comprehensive component library (50+ components)

### Patch Changes

- Updated dependencies [31920d5]
  - @hua-labs/motion-core@2.0.1
