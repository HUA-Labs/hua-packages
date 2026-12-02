# @hua-labs/motion-core

## 3.0.0

### Major Changes

- 9e4af0b: Upgrade Node to ^24.22.3 or ^26.13.1 and, for Native consumers, React Native to 0.78 or later before upgrading Motion Core. React 19 or later remains required. Web consumers can keep using the root entry. Native consumers can use the react-native root condition or the explicit /native entry with DOM-free declarations. This release includes Web hook lifecycle fixes, a React-free /manifest entry and opt-in Web and Native app motion recipes for fade, stagger and press feedback. The preview timing fields use milliseconds and preview APIs may change.

## 2.4.2

### Patch Changes

- 96b66f9: Prepare the i18n package set, motion-core, and the hua meta-package for the next
  public release.

  Refresh i18n-core generated documentation metadata so the published README and
  AI docs report the current gzipped size and adapter exports, and keep the hua
  meta-package aligned with the bumped internal packages.

## 2.4.1

### Patch Changes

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

## 2.4.0

### Minor Changes

- Package consolidation for public release.
  - **ui**: className → dot prop migration (MIGRATION NOTE: components no longer accept className), dashboard decomposition into semantic subpaths, OKLCH color palette, SDUI registry expansion
  - **motion-core**: absorb 18 hooks from hua-pro (auto-play, orchestration, interaction, specialized)
  - **hua**: remove pro re-exports, update umbrella exports for motion-core absorption
  - **i18n**: I18nPlatformAdapter, legal document migration, dependency updates
  - **utils/hooks/state**: dependency updates
  - **security**: remove private flag, public release preparation
  - **eslint-plugin-i18n**: public release with documented API

## 2.3.0

### Minor Changes

- Batch IntersectionObserver instances via shared pool, export 7 previously hidden hooks, add motion profile system with hua/neutral presets, shared scroll listener with rAF batching

## 2.2.3

### Patch Changes

- docs: update package READMEs and clean internal references

## 2.2.1

### Patch Changes

- Complete test coverage across all 16 packages (3,255 tests). Regenerate README.md and ai.yaml documentation for all packages. Fix docs-engine vitest compatibility.

## 2.1.0-alpha.3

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

## 2.1.0-alpha.2

### Patch Changes

- f7d08f1: chore: align external dependency versions across all packages
  - Introduce syncpack for automated dependency version management
  - Align @types/node to ^25.0.3 across all packages
  - Align TypeScript to ^5.9.3 across all packages
  - Align React ecosystem packages to consistent versions
  - Add dependency management scripts: deps:check, deps:fix, deps:format

  This ensures consistent behavior across the monorepo and prevents version conflicts.

## 2.1.0-alpha.1

### Minor Changes

- Public alpha release with complete documentation
  - Complete README standardization across all packages
  - Comprehensive DETAILED_GUIDE documentation for each package
  - Optimized npm keywords for better discoverability
  - Professional documentation tone and structure
  - All packages updated to alpha.0.2

## 1.1.0

### Minor Changes

- 31920d5: Update motion-core with latest hooks and improvements
  - Added `useUnifiedMotion` hook for streamlined animation API
  - Enhanced type definitions for better TypeScript support
  - Improved animation performance and stability
  - Updated documentation and examples

## 2.0.0

### Major Changes

- 950a40d: # HUA Motion Core v2.0.0 - React 19 compatibility and essential motion hooks

  **React 19 Migration:**
  - Updated peerDependencies to React >=19.0.0
  - Refactored type definitions for React 19 compatibility
  - Updated ref handling to work with React 19's stricter element types
  - Removed HTMLElement from generic types (React 19 uses more specific element types)
  - Updated style types to support React 19's new CSS properties

  **Breaking Changes:**
  - Minimum React version: 19.0.0 (previously >=16.8.0)
  - Type definitions updated for React 19's stricter typing

  **Migration Guide:**
  - If you're using React 18 or earlier, stay on v1.x
  - For React 19 projects, upgrade to v2.x
  - No code changes required for most use cases
  - TypeScript users may need to update type annotations if using custom element types

  **Other Changes:**
  - 25 essential motion hooks for React applications
  - Full TypeScript support with comprehensive type definitions
  - Zero external dependencies, lightweight and performant
  - SSR ready for Next.js and other frameworks
  - Extensive test coverage (74%+ functions)
  - Intuitive API design for easy integration
  - Covers fade, slide, scale, scroll, and interaction animations
