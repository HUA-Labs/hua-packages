# @hua-labs/motion-core

## 3.1.0

### Minor Changes

- Add Web motion presets and hooks for element progress, reveal, stagger, typing, and SDUI entrance effects. Preserve gradient position on pause and cancel pending performance samples during cleanup.

## 3.0.1

### Patch Changes

- On Web and React Native, stopping or resetting useFadeIn from onStart cancels the pending animation cleanly. A nested start retains one active start, and an animation can start again after cancellation. Web press preview multiplies the host CSS scale by pressedScale. A scale of 1.25 pressed with factor 0.96 becomes 1.2 and returns to 1.25 on release or cancel. The default host scale of 1 still presses at 0.96. For an absolute pressed scale, start from a host scale of 1. Existing timeline units carry forward. Orchestration step duration, absolute delay and seek use seconds. Loop wait, legacy sequence item delay and preview duration/stagger use milliseconds. The Flutter preview uses a shared recipe fixture and separate Dart companion. The Motion MCP adapter remains internal.

## 3.0.0

Changes since the npm release 2.4.2.

### Compatibility and migration

- Install with Node `^24.22.3 || ^26.13.1` in local development, CI, builds, and any server that loads Motion Core. npm 2.4.2 allowed Node `>=20.0.0`. React remains `>=19.0.0`. If your app uses React DOM, keep it at 19 or later and aligned with React. The optional React Native peer moves from `>=0.73.0` to `>=0.78.0`.
- Keep Web imports at `@hua-labs/motion-core` and use the `/native` subpath or the root React Native export condition for Native. ESM and CommonJS consumers resolve format-specific declarations. Native types work without DOM globals, including the shared page motion types. Native interpolation and Animated style types now align with the supported React Native peer.
- `useMotion` values accept numbers or strings. Convert other values explicitly. `usePerformanceMonitor().fps` can be `null` during SSR. Native `MotionStateManager.initializeElement` accepts the page motion configuration as its second argument. See the [migration examples](./DETAILED_GUIDE.md#migration-and-troubleshooting).

### Features and fixes

- Added the React-free `/manifest` entry with a typed motion intent catalog, target support, execution boundaries, and surface metadata. Added the Web timeline recipe helpers alongside the deprecated `useSequence`. Existing timeline helpers still use seconds. Added Native reduced-motion preference and readiness to the Native entry.
- Added opt-in app recipes for fade on mount, keyed stagger, and press-scale feedback through `/preview`, `/preview/web`, and `/preview/native`. The exported JSON fixture provides the same examples for both targets. Preview timing fields `durationMs` and `staggerDelayMs` use milliseconds. New keys animate in order, retained keys retain their hosts, and release or cancellation returns to neutral scale. Reduced motion shows the final state immediately and the host handles actions and focus.
- Fixed duplicate delayed starts and stale completions in Web fade, scale, slide, and bounce. The directional slide wrappers retain fixed directions. Auto Fade, Scale, and Slide run once per enable when repetition is off. AutoPlay pauses during the initial delay and clears pending work on stop or unmount. Typewriter restarts and handles changes to text. Pulse, Repeat, CountUp, and frame-driven hooks clear expired or cancelled work. Orchestration resumes, replays, and honors finite repetitions.
- Fixed scroll reveal when the target attaches after the first render, progress when resize removes the scrollable range, exact element-progress endpoints, idle direction after a small trailing move, and superseded scroll-toggle callbacks. Smooth scroll resumes after re-enabling.
- Fixed gesture cancellation on stop and reset, drag-release ownership, pending mouse frames after leaving the target, the keyboard toggle event phase and key release, React focus-in and focus-out handlers, pointer and hover feedback, and Web and Native stagger behavior with reduced motion.

### Preview and verification limits

- App recipes are a preview. The Flutter companion consumes the same explicit neutral fixtures and uses a linear curve. Web and Native can differ at intermediate frames. See the [Flutter example and input limits](./DETAILED_GUIDE.md#flutter-preview-consumer). The adapter and Dart examples come from the companion source. The npm archive contains the shared JSON fixture.
- Verified examples include Web entrance and keyed rows, Native press feedback and DOM-free declarations, and server-side metadata. The Web hook checks included browser fixtures. Native used hosted React Native tests, and Flutter used a host test engine and Chromium touch input. Physical iOS and Android rendering remains unverified.
- Public consumers use the installed Core catalog and validator. Motion MCP discovery was verified through the private adapter for teams with access.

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
