# @hua-labs/motion-core Detailed Guide

## Contents

- [Supported environments and installation](#supported-environments-and-installation)
- [Usage and examples](#usage-and-examples)
- [API contracts and support](#api-contracts-and-support)
- [Migration and troubleshooting](#migration-and-troubleshooting)
- [Release notes](https://github.com/HUA-Labs/hua-packages/blob/main/packages/hua-motion-core/CHANGELOG.md)

## Supported environments and installation

### Install The Required Peers

Use Node `^24.22.3 || ^26.13.1` for installs, builds, CI, and any Node server
that loads this package. Run `node --version` before installing in each environment.
Use React 19 or later. React DOM 19 or later and React Native 0.78 or later are
optional peers, required by the applications that use those runtimes.

```sh
npm install --engine-strict --save-exact @hua-labs/motion-core@3.1.0
```

Add missing peers with your application's package manager and commit the updated
lockfile.

For a Web or React SSR build that needs React, the npm command is:

```bash
npm install react
```

If your application renders through React DOM, install a React DOM version
that matches the app's React version:

```bash
npm install "react-dom@${REACT_VERSION:?Set the app React version}"
```

For React Native, use your framework's dependency instructions to add any
missing `react` and `react-native` peers at compatible versions. The metadata entry `./manifest` has no React runtime import.
The package still declares React as a required install peer.

The package has no bundled animation-library dependency. Each runtime entry
uses the peers listed in [Choose An Entry](#choose-an-entry).

### Choose An Entry

The package exposes three runtime families. Choose one from the code that will
actually execute it.

| Import                           | Intended runtime                                                   | Required peer at execution |
| -------------------------------- | ------------------------------------------------------------------ | -------------------------- |
| `@hua-labs/motion-core`          | React/Web hooks, components, engines, profiles, and metadata       | `react`                    |
| `@hua-labs/motion-core/native`   | React Native Animated hooks plus shared non-DOM utilities          | `react` and `react-native` |
| `@hua-labs/motion-core/manifest` | Static motion intent metadata and its read-only projection catalog | none                       |

`react-dom` is an optional peer and is not imported by the package root.
`react-native` is also optional for Web and manifest consumers, but it is
required when the native entry executes.

The package root has a `react-native` export condition that resolves to the
same native runtime family as the explicit `./native` import. The explicit
subpath is easier to audit in application code; the condition is useful to
bundlers that select React Native exports automatically.

The stable Web and Native ESM entries (`index.mjs`, `native.mjs`) and the
preview Web and Native adapters (`app-motion-web.mjs`, `app-motion-native.mjs`)
carry `"use client"`. The preview contract (`app-motion.mjs`) and metadata
entry (`manifest.mjs`) are React-free. Use `./manifest` for server-side
metadata. In Next.js App Router, call Web hooks from a client component. The root, `./native`, and `./manifest` provide ESM imports and
CommonJS requires. TypeScript resolves the corresponding `.d.mts` or
`.d.ts` file.

## Usage and examples

### Web And React Usage

Web hooks are client runtime APIs. In a framework with React Server Components,
put the hook call behind the framework's client-component boundary.

```tsx
"use client";

import { useFadeIn, useSlideUp } from "@hua-labs/motion-core";

export function Hero() {
  const title = useFadeIn({ duration: 800, autoStart: true });
  const body = useSlideUp({ delay: 200, autoStart: true });

  return (
    <section>
      <h1 ref={title.ref} style={title.style}>
        Welcome
      </h1>
      <p ref={body.ref} style={body.style}>
        Motion with explicit entry and lifecycle boundaries.
      </p>
    </section>
  );
}
```

Entrance hooks such as `useFadeIn` return their controls at the top level:

```tsx
const fade = useFadeIn({ autoStart: false });

fade.start();
fade.stop();
fade.reset();
```

Options and return shapes vary by hook. Do not assume every hook has a nested
`controls` object or that every hook accepts every option. Use the exported
TypeScript declaration for the selected hook.

On Web, a delayed `useFadeIn`, `useScaleIn`, or `useSlideUp` owns one pending
start. Further `start()` calls while it is waiting leave that delay in place.
`stop()`, `reset()` and unmount cancel the pending start and its completion
callback. When the delay elapses, `onComplete` runs as the hook applies the
visible state and starts the CSS transition. Web `useSlideUp` applies its
visible state without a timer at zero delay. In Web `useFadeIn`, calling
`stop()` or `reset()` from `onStart` cancels the pending completion at any
delay, including zero. A nested `start()` while the same start is pending
keeps that run. A caller can start again after cancellation or completion. Native
`useFadeIn` also respects cancellation within `onStart` and keeps one active
start.

Web `useBounceIn` keeps one timer across the initial delay and the settle
phase. Stopping, resetting or unmounting cancels the pending phase.
`onComplete` runs once when the hook applies the settled scale.

#### Rules of Hooks

The normal React Rules of Hooks apply. Do not call motion hooks inside an
arbitrary `map` callback:

```tsx
// Incorrect: hook count and order can change with items.
items.map((item, index) => useFadeIn({ delay: index * 50 }));
```

Extract one component per item or use a hook designed to own a collection:

```tsx
type Item = { id: string; label: string };

function AnimatedItem({ item, index }: { item: Item; index: number }) {
  const fade = useFadeIn({ delay: index * 50 });
  return (
    <article ref={fade.ref} style={fade.style}>
      {item.label}
    </article>
  );
}

function List({ items }: { items: Item[] }) {
  return items.map((item, index) => (
    <AnimatedItem key={item.id} item={item} index={index} />
  ));
}
```

### React Native Usage

The native entry is a selected Animated-based subset rather than complete Web
parity. It contains fade, directional slide, scale, bounce, spring, pulse,
stagger, and reduced-motion hooks.

For a fade, pass only `fade.style.opacity` to `Animated.View`. The shared
style type also allows animated values for compound fields such as
`shadowOffset`, so passing the entire object fails type checking in React Native 0.78.3.

```tsx
import { Animated, Text } from "react-native";
import { useFadeIn, useReducedMotionState } from "@hua-labs/motion-core/native";

export function NativeCard() {
  const fade = useFadeIn({ duration: 400, autoStart: true });
  const { prefersReducedMotion, isReady } = useReducedMotionState();

  return (
    <Animated.View style={{ opacity: fade.style.opacity }}>
      <Text>
        {!isReady
          ? "Checking preference"
          : prefersReducedMotion
            ? "Static"
            : "Animated"}
      </Text>
    </Animated.View>
  );
}
```

`useReducedMotionState()` begins with
`{ prefersReducedMotion: false, isReady: false }`, resolves
`AccessibilityInfo.isReduceMotionEnabled()`, and then listens for
`reduceMotionChanged`. `useReducedMotion()` is the boolean convenience form; it
returns `false` until the initial asynchronous read completes. Use the state
form when the application must distinguish "not ready" from an observed
`false` preference.

The native `useStagger` waits for that same initial preference result before
starting automatically or honoring an early `start()` call. Reduced motion
shows the final opacity and transform values without scheduling Animated
timings, even when `autoStart: false`. A requested start still calls
`onStart` and `onComplete` once. Revealing an idle manual list calls neither.
An in-flight entrance stops and completes once when reduced motion is enabled.
Explicit `stop()` and `reset()` cancel a queued or active entrance without
calling `onComplete`, including when called from `onStart`. If `onStart`
requests a new entrance, only the new request can complete. Reset keeps the
items readable while reduced motion is enabled. Turning reduced motion off
leaves revealed items in place and does not replay the entrance.

The Node.js module loader is not a React Native runtime. A direct Node import of
the native peer can fail on React Native's source syntax even though Metro and
the package's TypeScript boundary are valid. Test actual behavior with the
application's React Native toolchain and device or simulator.

### Server-Safe Manifest Usage

Use the dedicated manifest subpath when a server, generator, or build tool only
needs static motion metadata:

```ts
import {
  getMotionIntentManifest,
  getMotionIntentProjectionCatalog,
} from "@hua-labs/motion-core/manifest";

const intents = getMotionIntentManifest();
const catalog = getMotionIntentProjectionCatalog();
```

The manifest contains support classification for Web, native, SDUI, and MCP.
`manifest-only` means metadata exists; it does not claim that an SDUI renderer
or MCP runtime executes that motion. The manifest entry does not import React,
React DOM, or React Native, and its complete built relative-import closure is
kept free of those runtime peers.

The root and native entries re-export the same metadata for convenience, but
those entries retain their own React peer boundaries. Do not use a convenient
root re-export to imply peer-absent server safety.

### App Motion Recipe Preview

This opt-in API animates a keyed host in a search, diary or retry flow. Use the
same JSON for the Web and React Native adapters. Read `appMotionCatalog` or
`validateAppMotionRecipe(recipe, target)` from `@hua-labs/motion-core/preview`.
The installed fixture is `@hua-labs/motion-core/preview/app-motion-recipes.v1.json`.
Public consumers can call the Core validator directly and read each issue's
`path` and `allowed` values. The preview adapters leave invalid recipes inactive.
Teams with access to the private Motion MCP can also discover these examples
through `motion_discover` and validate them through `motion_validate_app_recipe`.
Public npm installation uses Motion Core.

```tsx
"use client";

import { appMotionCatalog } from "@hua-labs/motion-core/preview";
import {
  useAppMotionList,
  useAppMotionRecipe,
} from "@hua-labs/motion-core/preview/web";

const { fade, stagger, press } = appMotionCatalog.examples;

function DiaryDetail({ title }: { title: string }) {
  const motion = useAppMotionRecipe<HTMLElement>(fade);
  return <article ref={motion.ref}>{title}</article>;
}
function DiaryRow({ id, order }: { id: string; order: number }) {
  const motion = useAppMotionRecipe<HTMLLIElement>(stagger, order);
  return (
    <li ref={motion.ref}>
      <a href={`/diary/${id}`}>{id}</a>
    </li>
  );
}
function Results({ ids }: { ids: string[] }) {
  const order = useAppMotionList(ids);
  return (
    <ul>
      {ids.map((id) => (
        <DiaryRow key={id} id={id} order={order.get(id)!} />
      ))}
    </ul>
  );
}
function Retry({ retry }: { retry: () => void }) {
  const motion = useAppMotionRecipe<HTMLButtonElement>(press);
  return (
    <button ref={motion.ref} onClick={retry}>
      Retry
    </button>
  );
}
```

On React Native import the two hooks from `@hua-labs/motion-core/preview/native`.
Put the returned style on an `Animated.View` or `Animated.Text`. For a retry
button keep the existing Pressable action and connect the preview feedback:

```tsx
import { Animated, Pressable, Text } from "react-native";
import { appMotionCatalog } from "@hua-labs/motion-core/preview";
import { useAppMotionRecipe } from "@hua-labs/motion-core/preview/native";

export function NativeRetry({ retry }: { retry: () => void }) {
  const motion = useAppMotionRecipe(appMotionCatalog.examples.press);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={retry}
      {...motion.pressHandlers}
    >
      <Animated.View style={motion.style}>
        <Text>Retry</Text>
      </Animated.View>
    </Pressable>
  );
}
```

Use stable, unique IDs for rows. Newly mounted keys start in insertion order
within that update. Reordering existing keys preserves the rendered hosts.
The host owns navigation, clicks and accessibility. Scale returns on release
or cancellation. On Web, `pressedScale` multiplies the host’s CSS scale. A
control styled with `scale: 1.25` and a recipe factor of `0.96` presses to
`1.2` and returns to `1.25`. The system reduced-motion preference shows final content
and neutral scale immediately; SSR also serves visible content.

Each wire has schema `hua.app-motion.preview.v1` and a `motion` object with
the SDUI intent/trigger pair `fade/mount`, `stagger/mount` or `scale/press`.
Optional SDUI fields are `profile` (neutral by default or hua),
`reducedMotion` (skip), `disabled` and a matching `target` (web or native).
Timing overrides belong **outside** the SDUI object: `durationMs` and stagger's
`staggerDelayMs` accept integers from 0 through 60000. Scale's `pressedScale`
is a factor greater than zero and at most one. Omitted values use the built-in
profile's base duration, stagger interval, or interaction duration and scale
baseline. Stable timeline tools still use seconds. Existing SDUI rendering and
stable imports keep their behavior. The preview wire and adapter API may
change before a stable release.

#### Flutter preview consumer

The Dart adapter and runnable example live in the HUA-platform companion source.
With repository access, check out revision `441d62ee` or later and open
`packages/hua-motion-flutter`. Without repository access, request that directory
from the package maintainer. Keep its `pubspec.yaml`, `lib/`, and `example/`
together. From `packages/hua-motion-flutter/example`, run `flutter pub get`
and `flutter test` to check the example. Use the parent package as a pub path
dependency in your application. The npm package supplies the JSON fixture through
`@hua-labs/motion-core/preview/app-motion-recipes.v1.json`. The companion source
supplies the Dart files.

Pass the complete packed fixture to `HuaMotionRecipes.fromJson(jsonDecode(fixtureText))`, even
when using just one of `HuaFadeIn`, `HuaStaggerList` or `HuaPressFeedback`.
The decoder requires the explicit values shown in all three examples,
including `profile: "neutral"`, `reducedMotion: "skip"` and the numeric
timing and scale fields. Omitted defaults, the `hua` profile, `motion.target`,
`motion.disabled` and added `easing` fields raise `FormatException`.

Flutter uses a linear curve, Web uses ease-out and React Native uses the
default Animated.timing curve. Intermediate frame values can differ.
Flutter coverage includes the macOS arm64 test engine and Chromium touch
input. Physical iOS and Android behavior remains unverified.

## API contracts and support

### Sequence Compatibility

`useSequence` remains available in 3.1.0 as a deprecated compatibility export.
Use `useOrchestration` for new timeline work and when migrating existing
sequences. Its step durations and absolute
start delays, optional total duration, and `seek(time)` use seconds.
`loopDelay`, the legacy `useSequence` item delay, and the
`useFadeIn`/`useSlideUp` durations still use milliseconds.

```tsx
"use client";

import { useFadeIn, useOrchestration, useSlideUp } from "@hua-labs/motion-core";

export function Timeline() {
  const title = useFadeIn({ autoStart: false, duration: 400 });
  const body = useSlideUp({ autoStart: false, duration: 400 });
  const timeline = useOrchestration({
    autoStart: false,
    timeline: [
      { id: "title", duration: 0.4, onStart: title.start },
      { id: "body", duration: 0.4, delay: 0.15, onStart: body.start },
    ],
  });

  return (
    <section>
      <button
        type="button"
        onClick={timeline.play}
        disabled={timeline.isPlaying || timeline.progress === 1}
      >
        Play
      </button>
      <h1 ref={title.ref} style={title.style}>
        Title
      </h1>
      <p ref={body.ref} style={body.style}>
        Body
      </p>
    </section>
  );
}
```

This example plays once. The button comes first so the initially transparent
paragraph cannot intercept clicks as it slides up. Replaying the timeline
alone would leave both entrance hooks in their visible state.

The sequence, parallel, and stagger recipe helpers return `MotionStep[]` for
`useOrchestration`. Recipe durations, gaps, delays, and stagger delays use
seconds. The separate `useStagger` hook uses milliseconds for its duration
and stagger delay.

After natural completion, `play()` starts a new run from the beginning.
Call `seek(time)` first to start from an explicit position.

Call `play()` after `pause()` to continue from the paused position. A paused
timeline has both `isPlaying` and `isPaused` set. Resuming clears `isPaused`
and does not repeat callbacks for steps that have already started or finished.
Use `stop()` or `reset()` to return to the beginning.

Set `loop: true` and `loopCount` to the number of additional passes after
the first play. Zero plays once, and `-1` repeats indefinitely. `onLoop(count)`
reports the next repeat before its `loopDelay` wait. A finite run calls
`onComplete` once after its final pass. Pausing during a repeat wait preserves
the remaining delay. Stop and reset cancel that wait.

```tsx
"use client";

import { useEffect, type CSSProperties } from "react";
import {
  createStaggerTimeline,
  useOrchestration,
  useReducedMotion,
} from "@hua-labs/motion-core";

const steps = createStaggerTimeline(["card-1", "card-2", "card-3"], {
  duration: 0.3,
  staggerDelay: 0.08,
});

export function StaggerExample() {
  const prefersReducedMotion = useReducedMotion();
  const timeline = useOrchestration({ autoStart: false, timeline: steps });
  const { isPlaying, stop } = timeline;
  const isRunning = isPlaying && !timeline.isPaused;

  useEffect(() => {
    if (prefersReducedMotion && isPlaying) stop();
  }, [prefersReducedMotion, isPlaying, stop]);

  return (
    <section className="motion-stagger-example">
      <style>{`
        .motion-stagger-example li {
          opacity: var(--stagger-opacity, 1);
        }
        @media (prefers-reduced-motion: reduce) {
          .motion-stagger-example li {
            opacity: 1;
          }
          .motion-stagger-example button {
            display: none;
          }
        }
      `}</style>
      <button
        type="button"
        onClick={timeline.play}
        disabled={prefersReducedMotion || isRunning || timeline.progress === 1}
      >
        {timeline.isPaused ? "Resume stagger" : "Play stagger"}
      </button>
      <button
        type="button"
        onClick={timeline.pause}
        disabled={prefersReducedMotion || !isRunning}
      >
        Pause
      </button>
      <ul>
        {steps.map(({ id }) => (
          <li
            key={id}
            style={
              {
                "--stagger-opacity":
                  timeline.currentTime === 0 ? 0 : timeline.getStepProgress(id),
              } as CSSProperties
            }
          >
            {id}
          </li>
        ))}
      </ul>
    </section>
  );
}
```

This example plays once and can pause and resume during playback. Its play
button is disabled while running and after completion. The three steps start
at 0, 80, and 160 ms. Each lasts 300 ms, so the final step ends at 460 ms of
playback. The browser applies updates on animation frames.

The media query makes the server-rendered items readable and hides the playback
controls before React hydrates in reduced-motion mode. The hook observes later
preference changes and stops an active or paused timeline. When motion is
enabled again after an interruption, the example returns to its idle state and
waits for Play. An already completed timeline stays complete.

`useSequence` removal requires a future major release and a separate migration
decision. Its legacy hook-factory shape should not be introduced into new
code.

### Tracking playback

`useMotionState().state` can be `idle`, `playing`, `paused`, `completed`, or
`error`. To check playback, set `autoStart: false`, wait for `mounted` to
be true and call `play()` from a button click. Display `state`, `elapsed`
and `progress` together. Compare their values across frames after any
configured delay. The `playing` label alone cannot tell you whether time
is advancing.

In a Chromium test with Motion Core 3.0.1 and a 200 ms duration, the state
stayed at `playing` with zero progress and zero elapsed time after 890 ms.

### Web Stagger and Reduced Motion

Web `useStagger` waits for the browser's motion preference before observing
the container. In reduced-motion mode it makes every item visible without
a transform or transition. Changing to reduced motion during an entrance
cancels the transition. Items stay visible if the preference later changes
back. Regular motion still reveals the list on its first intersection with
the configured duration, easing, and per-item delays.

Server-rendered markup and the initial hydration render use the regular
entrance styles because the hook cannot determine the browser preference
on the server. To make the list readable before hydration, apply the
following CSS with the server-rendered page and add `className="stagger-item"`
to each element receiving `stagger.styles[index]`. The scoped declarations
override the hook's inline styles only when the browser requests reduced
motion.

```css
@media (prefers-reduced-motion: reduce) {
  .stagger-item {
    opacity: 1 !important;
    transform: none !important;
    transition: none !important;
  }
}
```

### Pause a Web gradient

In the updated Web hook, pause keeps the current CSS animation in place.
The 3.0.1 hook does not preserve this position. Attach both `ref` and
`style` to the same element. Use a separate button to read `progress`
on demand if you need a snapshot of the current iteration.

```tsx
"use client";

import { useGradient } from "@hua-labs/motion-core";

export function GradientPreview() {
  const gradient = useGradient<HTMLDivElement>({ duration: 6000 });
  return (
    <>
      <div ref={gradient.ref} style={{ ...gradient.style, height: 80 }} />
      <button type="button" onClick={gradient.start}>Start</button>
      <button type="button" onClick={gradient.pause}>Pause</button>
      <button type="button" onClick={gradient.resume}>Resume</button>
      <button type="button" onClick={gradient.reset}>Reset</button>
    </>
  );
}
```

Playback starts idle unless `autoStart` is true. The duration is in
milliseconds. Both `stop()` and `reset()` return to the start. Progress
is zero when idle or when the browser cannot report the animation timing.
The hook does not request a React render on each frame. Keep decorative
motion idle when the user prefers reduced motion.

### Web preview adapters

Use `@hua-labs/motion-core/preview/web` in a client module. These helpers
are separate from the Native entry and require the 3.1.0 preview exports.

- `useOfficialReveal` and `useOfficialStagger` take `durationMs` and optional
  `delayMs`. The stagger also needs `count` and `staggerDelayMs`.
- For `useOfficialElementProgress`, change `targetKey` when replacing the
  tracked element. `getOfficialCountUpValue(target, visualProgress, completion)`
  returns the rounded final value when visual progress is null.
- `useOfficialTypingSequence` takes `active`, positive `characterMs` and
  ordered lines with `id`, `text` and absolute `startMs` offsets. Remount
  the host when replacing the translated lines.
- `useSDUIWebEntrance(element, source, options)` takes a mount or visible
  trigger and `durationMs`. Use the React-free manifest entry for parsing
  before binding an effect to a host. Parsing alone does not render a node.

```js
import { parseSDUIWebMotionEffect } from "@hua-labs/motion-core/manifest";

const result = parseSDUIWebMotionEffect(
  { nodeId: "summary", intent: "fade", trigger: "mount", durationMs: 240 },
  "effects[0]",
);
console.log(result.errors ?? result.effect);
```

### Performance Evidence

Motion Core uses multiple strategies. Some hooks expose CSS transition styles,
some update element styles through refs, and others use React state,
`requestAnimationFrame`, timers, or observers. No single implementation claim
describes every hook.

The package does not guarantee a universal frame rate. Frame rate depends on
the selected hook, number of elements, component tree, device, browser or
native host, concurrent work, and the application's own rendering cost.

Use `usePerformanceMonitor` for a Web diagnostic. The initial browser
value of 60 is a placeholder. Wait for `frameCount > 0` before displaying
a measured rate. Each sample counts animation frames over at least one
second. The hook reports rounded `fps`, the sample's `frameCount` and
`isLowPerformance`. Below `threshold` (default 30), it calls
`onPerformanceIssue(fps)`. The updated hook cancels the pending frame
on unmount and when the threshold or callback changes. Use a stable
callback to avoid restarting the loop. Version 3.0.1 can keep sampling
after unmount.
For a real release decision:

- profile a representative production tree on target devices;
- avoid starting unbounded work for every list item at once;
- keep hook order stable and use collection-oriented hooks where appropriate;
- verify timer, observer, and animation-frame cleanup;
- honor reduced-motion preference;
- record browser or device evidence separately from jsdom and Node tests.

### SSR And Hydration

The package root can resolve in an SSR build when React is installed, but its
hooks and components are client runtime APIs. In Next.js App Router code, use a
client component:

```tsx
"use client";

import { useFadeIn } from "@hua-labs/motion-core";

export default function ClientMotion() {
  const fade = useFadeIn();
  return (
    <div ref={fade.ref} style={fade.style}>
      Content
    </div>
  );
}
```

For server-only metadata, import `@hua-labs/motion-core/manifest` instead. A
successful server import does not prove hydration, browser timing, layout,
visual output, or physical accessibility behavior.

### Evidence Limits

Package tests, type-checks, deterministic build/pack results, and installed
consumer probes establish source and distribution behavior. They do not by
themselves prove a browser frame rate, Metro/device runtime behavior, visual
quality, physical accessibility, npm publication, or deployment state.

## Migration and troubleshooting

### Upgrade From Published 2.4.2

Published `@hua-labs/motion-core@2.4.2` declares Node `>=20.0.0`. Motion Core 3.1.0 declares `^24.22.3 || ^26.13.1` in its package manifest.
Keep your 2.4.2 pin and lockfile until you can adopt these requirements.

1. Select Node 24.22.3 or later within Node 24, or Node 26.13.1 or later within
   Node 26. Use that runtime for installation, CI, builds, and any Node server
   that loads Motion Core. The package engine applies to installs even when
   the application only uses the React-free `./manifest` entry.
2. For 3.1.0, follow the
   [README installation commands](./README.md#installation) with
   that exact version. Check its `engines.node` before installing with engine
   checks enabled. Review the resulting lockfile change.
3. For React Native, upgrade the framework and native peer from 0.73 or later to
   0.78 or later before installing Motion Core 3.1.0. React and React DOM peer
   floors stay at 19.
4. Check the import or require used by your application and keep the relevant
   peers from [Choose An Entry](#choose-an-entry). React/Web uses the root,
   React Native uses `./native`, and server-only metadata uses `./manifest`.

#### Existing calls to check

Existing root and `./native` named imports are retained, including the
deprecated `useSequence`. 3.0.0 adds the `./manifest` entry for
metadata and timeline recipe helpers at the root.

- `useMotion(from, to, options)` and `MotionFromToConfig` use numbers or
  strings for motion values. Convert a boolean or other non-CSS input before
  building the map. For example, set `opacity: visible ? 1 : 0`.
- `usePerformanceMonitor().fps` is `number | null`. In server renders it
  returns `null`. Render a placeholder until a numeric value is available.
  For example, use `fps === null || !frameCount ? "—" : fps.toFixed(0)`.
- `MotionStateManager.initializeElement` in `./native` now types its second
  argument as page motion configuration. Pass the configuration you want
  applied, for example `initializeElement("card", { type: "card", entrance: "fadeIn" })`.

With TypeScript 5.9 Node16 resolution, the package selects CommonJS
declarations for typed requires of the root and `./native`. For example,
`import motion = require("@hua-labs/motion-core/native")` resolves to
`native.d.ts`. Native ESM imports resolve to `native.d.mts`.

### Troubleshooting

#### An entrance hook does not start

Check `autoStart`, not `autoPlay`:

```tsx
const animation = useFadeIn({ autoStart: true });
```

If the hook is observer-driven, also confirm that its ref is attached and the
element reaches the configured intersection threshold.

#### Native reduced-motion initially reports false

Use `useReducedMotionState()` and wait for `isReady`. The boolean convenience
hook cannot distinguish its initial fallback from an observed `false` value.

#### Manifest types cannot be resolved

Verify the installed tarball contains `dist/manifest.d.mts` and that the
package export map still points to that exact target. A source-tree import is
not a substitute for a missing packed declaration.

#### Animating a list breaks hook ordering

Move the hook into a stable child component or use a collection-oriented hook.
Do not call a variable number of hooks from `map`, loops, or conditions.

## License

MIT © HUA Labs
