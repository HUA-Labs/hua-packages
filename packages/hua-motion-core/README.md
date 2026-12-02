# @hua-labs/motion-core

A collection of 60+ React animation hooks plus package-owned motion intent metadata. The root and native entries are React client runtimes; the /manifest subpath is a React-free server-safe metadata entry. The package bundles no external animation library, but consumers provide its declared React and target peers. Runtime performance depends on the component tree, device, browser or native host, and animation workload; the package does not promise a universal frame rate.

[![npm version](https://img.shields.io/npm/v/@hua-labs/motion-core.svg)](https://www.npmjs.com/package/@hua-labs/motion-core)
[![npm downloads](https://img.shields.io/npm/dm/@hua-labs/motion-core.svg)](https://www.npmjs.com/package/@hua-labs/motion-core)
[![license](https://img.shields.io/npm/l/@hua-labs/motion-core.svg)](https://github.com/HUA-Labs/hua-packages/blob/main/LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-blue)](https://reactjs.org/)

## Features

- **60+ animation hooks — Fade, slide, scale, scroll, interactions, gestures, orchestration**
- **Explicit entry boundaries — React root, React Native, and React-free manifest subpath**
- **No bundled animation library — React and target runtimes remain declared peers**
- **Ref-based Web hooks — style and lifecycle behavior without a universal performance guarantee**
- **SSR import boundary — root can resolve with React, while hooks and components remain client runtime APIs**
- **React Native — 10 native hooks via Animated API with an explicit react-native peer**
- **AX motion intent manifest — typed package-owned metadata for AI builders**
- **Motion intent projection catalog — JSON-serializable read-only contract for future SDUI/MCP consumers**
- **Native reduced motion bridge — boolean preference plus explicit readiness state**

## Installation

```bash
# Published 2.4.2 declares Node >=20.0.0. Keep your existing pin until you can migrate.
# For the next release candidate, first use Node ^24.22.3 || ^26.13.1.
# Set it for local installs, CI, builds, and any Node server that loads the package.
node --version

# After the public version is selected and available in your registry:
# Set MOTION_CORE_VERSION to that exact version before running these commands.
npm view "@hua-labs/motion-core@${MOTION_CORE_VERSION:?Set the selected public Motion Core version}" engines.node
# Confirm this range accepts your Node version before installing.
npm install --engine-strict --save-exact "@hua-labs/motion-core@${MOTION_CORE_VERSION:?Set the selected public Motion Core version}"
```

> Peer dependencies: react >=19.0.0, react-dom >=19.0.0, react-native >=0.78.0

## Quick Start

```tsx
'use client';

import { useFadeIn, useSlideUp } from '@hua-labs/motion-core';

function Hero() {
  const fadeIn = useFadeIn({ duration: 800, autoStart: true });
  const slideUp = useSlideUp({ delay: 200, autoStart: true });

  return (
    <div>
      <h1 ref={fadeIn.ref} style={fadeIn.style}>Welcome</h1>
      <p ref={slideUp.ref} style={slideUp.style}>Animated content</p>
    </div>
  );
}

```

## API

| Export | Type | Description |
|--------|------|-------------|
| `MotionEngine` | class | Zero-dependency pure JavaScript motion engine class |
| `motionEngine` | variable | Singleton instance of MotionEngine |
| `TransitionEffects` | class | Transition effect system class (fade, slide, scale, etc.) |
| `transitionEffects` | variable | Singleton instance of TransitionEffects |
| `useSimplePageMotion` | hook | Simple fade+slide page entrance animation |
| `usePageMotions` | hook | Multi-element page entrance orchestration |
| `useSmartMotion` | hook | Adaptive motion based on device performance |
| `useUnifiedMotion` | hook | All-in-one motion hook with presets |
| `useFadeIn` | hook | Fade-in animation hook |
| `useSlideUp` | hook | Slide-up entrance animation |
| `useSlideLeft` | hook | Slide-left entrance animation |
| `useSlideRight` | hook | Slide-right entrance animation |
| `useScaleIn` | hook | Scale-in entrance animation |
| `useBounceIn` | hook | Bounce-in entrance animation |
| `usePulse` | hook | Repeating pulse animation |
| `useSpringMotion` | hook | Spring physics animation |
| `useGradient` | hook | Animated gradient background |
| `useHoverMotion` | hook | Hover interaction animation |
| `useClickToggle` | hook | Click-triggered toggle animation |
| `useFocusToggle` | hook | Focus-triggered toggle animation |
| `useScrollReveal` | hook | Scroll-triggered reveal animation |
| `useScrollProgress` | hook | Scroll position as 0-1 progress value |
| `useMotionState` | hook | Animation state tracking (idle, running, complete) |
| `useRepeat` | hook | Repeating animation with configurable count |
| `useToggleMotion` | hook | Toggle between two animation states |
| `useSlideDown` | hook | Slide-down entrance animation |
| `useInView` | hook | IntersectionObserver-based visibility detection |
| `useMouse` | hook | Mouse position tracking |
| `useReducedMotion` | hook | Detect prefers-reduced-motion setting |
| `useReducedMotionObject` | hook | Returns { prefersReducedMotion } object (extended form of useReducedMotion) |
| `useWindowSize` | hook | Responsive window size tracking |
| `getMotionIntentManifest` | function | Return typed static motion intent metadata for AI builders and future projections |
| `getNativeMotionParityTable` | function | Return React Native support rows derived from the motion intent manifest |
| `getMotionIntentProjectionCatalog` | function | Return JSON-serializable package-owned motion intent projection metadata for future SDUI/MCP consumers |
| `motionIntentManifest` | variable | Package-owned static motion intent manifest |
| `nativeMotionParityTable` | variable | React Native support table derived from the motion intent manifest |
| `motionIntentProjectionCatalog` | variable | Static read-only motion intent projection catalog derived from the manifest |
| `useGesture` | hook | Multi-gesture handler (drag, swipe, pinch) |
| `useGestureMotion` | hook | Gesture-driven motion animation |
| `useButtonEffect` | hook | Ripple / press feedback effect for buttons |
| `useVisibilityToggle` | hook | Animate an element in/out based on a boolean visibility flag |
| `useScrollToggle` | hook | Toggle animation state based on scroll position threshold |
| `useCardList` | hook | Staggered entrance animation for a list of cards |
| `useLoadingSpinner` | hook | Continuous rotation animation for loading spinners |
| `useNavigation` | hook | Slide/fade animation for navigation transitions |
| `useSkeleton` | hook | Shimmer animation for skeleton loading placeholders |
| `useTypewriter` | hook | Typewriter character-by-character text reveal animation |
| `useCustomCursor` | hook | Custom cursor tracking and animation |
| `useMagneticCursor` | hook | Magnetic cursor attraction effect for interactive elements |
| `useSmoothScroll` | hook | Smooth programmatic scroll with easing |
| `useElementProgress` | hook | Track an element's scroll progress as a 0–1 value |
| `neutral` | variable | Built-in neutral motion profile (minimal, system-respecting) |
| `hua` | variable | Built-in hua motion profile (expressive, brand-aligned) |
| `resolveProfile` | function | Resolve a built-in profile name or MotionProfile object to a MotionProfile |
| `mergeProfileOverrides` | function | Deep-merge overrides into a base MotionProfile |
| `MotionProfileProvider` | component | React context provider that supplies a MotionProfile to the subtree |
| `useMotionProfile` | hook | Hook to read the current MotionProfile from context |
| `observeElement` | function | Shared IntersectionObserver helper — observe an element and invoke a callback on visibility change |
| `linear` | function | Linear easing (no acceleration) |
| `easeIn` | function | Ease-in curve (slow start) |
| `easeOut` | function | Ease-out curve (slow end) |
| `easeInOut` | function | Smooth ease-in-out curve |
| `getEasing` | function | Get easing function by name |
| `applyEasing` | function | Apply an easing function to a raw progress value (throws on invalid) |
| `safeApplyEasing` | function | Apply an easing function to a progress value, falling back to linear on error |
| `isValidEasing` | function | Check whether a string is a recognised EasingType name |
| `getAvailableEasings` | function | Return the list of all registered easing names |
| `isEasingFunction` | function | Type-guard that checks whether a value is a callable EasingFunction |
| `easingPresets` | variable | Map of named easing preset strings to EasingFunction objects |
| `getPresetEasing` | function | Look up an EasingFunction by preset name |
| `calculateSpring` | function | Pure function that computes spring position/velocity for a given time step |
| `useAutoFade` | hook | Auto-looping fade animation |
| `useAutoPlay` | hook | Auto-looping playback animation |
| `useAutoScale` | hook | Auto-looping scale animation |
| `useAutoSlide` | hook | Auto-looping slide animation |
| `useMotionOrchestra` | hook | [DEPRECATED] Use useOrchestration instead. Multi-mode orchestrator (sequential/parallel/stagger) with dynamic step registration |
| `useOrchestration` | hook | rAF-based timeline engine with seek, speed, reverse support |
| `useSequence` | hook | [DEPRECATED] 2.x compatibility bridge for the legacy sequence hook API. Use useOrchestration for new timeline work; removal should only happen in a future major release. |
| `createParallelTimeline` | function | Create parallel useOrchestration timeline steps that share a start offset |
| `createSequenceTimeline` | function | Create sequential useOrchestration timeline steps with cumulative offsets |
| `createStaggerTimeline` | function | Create staggered useOrchestration timeline steps with overlapping start offsets |
| `useLayoutMotion` | hook | Layout change animation with FLIP technique |
| `createLayoutTransition` | function | Factory function to create layout transition configs |
| `useKeyboardToggle` | hook | Keyboard shortcut-triggered toggle animation |
| `useScrollDirection` | hook | Detect scroll direction (up/down) for show/hide patterns |
| `useStickyToggle` | hook | Toggle animation based on sticky scroll threshold |
| `useInteractive` | hook | Combined hover/press/focus interaction state |
| `usePerformanceMonitor` | hook | FPS and frame timing monitor for motion performance |
| `useLanguageAwareMotion` | hook | Direction-aware motion that adapts to LTR/RTL languages |
| `useGameLoop` | hook | Fixed-timestep game loop with state management |
| `useMotion` | hook | Flexible single-element motion hook with from/to config |
| `useViewportToggle` | hook | IntersectionObserver-based viewport visibility toggle (renamed from pro useVisibilityToggle) |
| `useScrollPositionToggle` | hook | pageYOffset-based scroll position toggle (renamed from pro useScrollToggle) |
| `Motion` | component | React wrapper component that applies a motion hook to its child element via ref |
| `useCountUp` | hook | Animated counter that counts up to a target number |
| `useClipReveal` | hook | Clip-path reveal animation (wipe-in effect) |
| `useBlurIn` | hook | Blur-to-clear entrance animation |
| `useStagger` | hook | Orchestrate staggered web entrances, revealing items without a transition when the browser requests reduced motion |
| `MOTION_PRESETS` | variable | Built-in preset configurations keyed by element role (hero, title, button, card, text, image) |
| `PAGE_MOTIONS` | variable | Page-level motion configs keyed by page type (home, dashboard, product, blog) |
| `mergeWithPreset` | function | Merge a MotionPreset with custom overrides |
| `getPagePreset` | function | Get PageMotionsConfig for a given PageType |
| `getMotionPreset` | function | Get a MotionPreset by element role string |
| `useFadeIn (native)` | hook | Native fade-in using Animated.timing |
| `useSlideUp (native)` | hook | Native slide-up using Animated.parallel |
| `useSlideDown (native)` | hook | Native slide-down using Animated.parallel |
| `useSlideLeft (native)` | hook | Native slide-left using Animated.parallel |
| `useSlideRight (native)` | hook | Native slide-right using Animated.parallel |
| `useScaleIn (native)` | hook | Native scale-in using Animated.parallel |
| `useBounceIn (native)` | hook | Native bounce-in using Animated.spring |
| `useSpringMotion (native)` | hook | Native generic spring animation with animateTo() |
| `usePulse (native)` | hook | Native looping pulse using Animated.loop |
| `useStagger (native)` | hook | Native staggered list animation using Animated.stagger |

## Documentation

[Full Documentation](https://docs.hua-labs.com)

## Detailed Guide

[Detailed Guide](./DETAILED_GUIDE.md) — Entry selection, peer boundaries, reduced motion, and measured performance guidance.

The Detailed Guide is included in the package tarball.

## Runtime And Entry Boundaries

Choose the entry from the runtime that will execute it:

| Import | Runtime boundary | Required peer at execution |
| --- | --- | --- |
| `@hua-labs/motion-core` | React/Web client hooks, components, profiles, engines, and metadata | `react`; `react-dom` remains optional and is not imported by the package root |
| `@hua-labs/motion-core/native` | React Native Animated hooks and the shared non-DOM engine surface | `react` and `react-native` |
| `@hua-labs/motion-core/manifest` | Static motion intent manifest and projection catalog | none; `./manifest` is the React-free server-safe metadata entry |

The package root may be resolved by an SSR build when React is present,
but its hooks and components execute on the client. It is not a
peer-absent server utility. The explicit `./manifest` entry is the
peer-absent server-safe choice. The `react-native` export condition on the
package root resolves to the same runtime family as `./native`.

Built ESM root and native entry files carry `"use client"`. CJS outputs,
shared chunks, and the complete manifest import graph do not.

## 2.x Sequence Compatibility

`useSequence` remains available in the 2.x line as a deprecated compatibility bridge for existing applications that imported it from `@hua-labs/motion-core`.

New code should use `useOrchestration`, which is the supported timeline API for seek, speed, reverse playback, and explicit timeline steps. Existing `useSequence` users can keep their current imports while planning a migration; removal should only happen in a future major release with a separate migration window.

The preserved 2.x exports are:

- `useSequence`
- `SequenceConfig`
- `OrchestrationConfig`
- `SequenceOrchestrationConfig`

Copyable migration recipe:

The legacy `useSequence` item delay and the `useFadeIn`/`useSlideUp`
hook durations are milliseconds. The `useOrchestration` step durations
and absolute start delays are seconds.

```tsx
import {
  useFadeIn,
  useSlideUp,
  useSequence,
  useOrchestration
} from '@hua-labs/motion-core';

function LegacySequence() {
  const sequence = useSequence([
    { hook: () => useFadeIn({ autoStart: false }) },
    { hook: () => useSlideUp({ autoStart: false }), delay: 150 }
  ]);

  return <button onClick={sequence.start}>Play</button>;
}

function OrchestratedSequence() {
  const fade = useFadeIn({ autoStart: false, duration: 400 });
  const slide = useSlideUp({ autoStart: false, duration: 400 });
  const timeline = useOrchestration({
    autoStart: false,
    timeline: [
      { id: 'fade', duration: 0.4, onStart: fade.start },
      { id: 'slide', duration: 0.4, delay: 0.15, onStart: slide.start }
    ]
  });

  return (
    <>
      <div ref={fade.ref} style={fade.style}>Title</div>
      <div ref={slide.ref} style={slide.style}>Body</div>
      <button onClick={timeline.play}>Play</button>
    </>
  );
}
```

Control mapping:

- `sequence.start()` -> `timeline.play()`
- `sequence.stop()` -> `timeline.stop()`
- `sequence.pause()` -> `timeline.pause()`
- `sequence.resume()` -> `timeline.play()` after pause. Playback
  continues from the paused position without restarting step callbacks.
- `sequence.reset()` -> `timeline.reset()`

## Timeline Recipe Helpers

Use timeline recipe helpers when `useOrchestration` is the right engine but hand-writing offsets makes the timeline harder to read.

```tsx
import {
  createSequenceTimeline,
  createStaggerTimeline,
  createParallelTimeline,
  useOrchestration
} from '@hua-labs/motion-core';

const sequence = createSequenceTimeline(['title', 'body', 'cta'], {
  duration: 0.3,
  gap: 0.08,
  ease: 'ease-out'
});

const stagger = createStaggerTimeline(['card-1', 'card-2', 'card-3'], {
  duration: 0.3,
  staggerDelay: 0.08
});

const parallel = createParallelTimeline(['image', 'caption'], {
  duration: 0.45
});

function StaggerExample() {
  const timeline = useOrchestration({ autoStart: false, timeline: stagger });
  return <button onClick={timeline.play}>Play stagger</button>;
}
```

These helpers return plain `MotionStep[]` values for `useOrchestration`.
Recipe durations, gaps, delays, and stagger delays are seconds. The
stagger starts at 0, 80, and 160 ms and ends at 460 ms. The start offsets
are measured from the beginning of the timeline. The orchestration
timeline's optional total `duration` and `seek(time)` use seconds too.
`useOrchestration`'s `loopDelay` and the separate `useStagger` hook's
`duration` and `staggerDelay` are milliseconds.
With `loop: true`, `loopCount` counts additional passes after the
first play. Zero plays once, and `-1` repeats indefinitely.
The finite run completes once after the final pass. Stop and reset
cancel a pending repeat.
They do not replace hooks, callbacks, or direct timeline authoring. Use
direct `useOrchestration` steps when each item needs custom callbacks;
use recipe helpers when the timeline shape is the main repetition.

For a stagger that leaves content visible before hydration in
reduced-motion mode and stops when the preference changes, see the
[complete React example](./DETAILED_GUIDE.md#sequence-compatibility).

## AX Motion Intent Manifest

`@hua-labs/motion-core` owns a typed static motion intent manifest for AI builders and future projection layers.

```tsx
import {
  getMotionIntentManifest,
  getNativeMotionParityTable
} from '@hua-labs/motion-core';

const intents = getMotionIntentManifest();
const nativeParity = getNativeMotionParityTable();
```

The manifest separates target availability from support level:

- targets: `web`, `native`, `sdui`, and `mcp`;
- support levels: `direct`, `selected-subset`, `manifest-only`, `planned`, or `unsupported`;
- SDUI is `manifest-only`: schema `1.1.0` can declare catalog-backed motion intent metadata, but renderer execution remains a later adapter gate;
- MCP is `manifest-only` until a later read-only resource/tool projects this package-owned metadata.

For consumers that need a stable projection shape, use the JSON-serializable catalog:

```tsx
import {
  getMotionIntentProjectionCatalog
} from '@hua-labs/motion-core';

const catalog = getMotionIntentProjectionCatalog();
```

The projection includes the schema version, source package name, intent metadata, hook references, profile keys, and per-target support. It is still package-owned metadata: it does not generate SDUI schemas, expose MCP resources, probe runtime state, or grant App-live route authority.

## React Native Motion Parity

The native entry point is a selected React Native Animated subset, not full web parity.

Direct native hooks currently cover fade, slide directions, and scale. Bounce, spring, pulse, and stagger are represented as selected subset behavior. Orchestration is manifest-only on native until a dedicated RN orchestration hook exists.

Native consumers can read reduced-motion preference through
`AccessibilityInfo`. Use the state form when the initial asynchronous
readiness boundary matters:

```tsx
import { Animated, Text } from 'react-native';
import {
  useFadeIn,
  useReducedMotionState
} from '@hua-labs/motion-core/native';

function NativeCard() {
  const fade = useFadeIn({ duration: 400, autoStart: true });
  const { prefersReducedMotion, isReady } = useReducedMotionState();

  return (
    <Animated.View style={fade.style}>
      <Text>
        {!isReady ? 'Checking preference' : prefersReducedMotion ? 'Static' : 'Animated'}
      </Text>
    </Animated.View>
  );
}
```

`useReducedMotionState` exposes readiness while
`AccessibilityInfo.isReduceMotionEnabled()` resolves and then listens for
`reduceMotionChanged`. `useReducedMotion()` remains the boolean convenience
form and initially returns `false` until that asynchronous read completes.

## Performance Evidence Limits

The Web hooks use a mix of React state, refs, CSS transitions,
`requestAnimationFrame`, timers, observers, and direct element style
updates. The exact path depends on the selected hook. The package does not
guarantee a universal frame rate or that every hook bypasses React
reconciliation.

Measure the actual component tree on the target browser or native host.
Use `usePerformanceMonitor` as a diagnostic input, not as proof that a
workload is fast. Limit concurrent work, clean up observers and timers,
respect reduced-motion preference, and profile long lists or complex
orchestration on representative devices.

## License

MIT — [HUA Labs](https://hua-labs.com)
