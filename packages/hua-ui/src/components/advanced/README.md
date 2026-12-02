# Advanced page transitions

These client-side React components and hooks come from
`@hua-labs/ui/advanced/motion`, **not** the root `@hua-labs/ui` export.
Install `@hua-labs/ui` and its React 19 peer; rendering a Web application also
needs React DOM. The [Detailed Guide](../../../DETAILED_GUIDE.md) describes
public subpaths, optional feature peers and theme setup. A workspace directory
is not an independently installable package.

## Component: rendering an entrance

```tsx
"use client";

import { useCallback, useState } from "react";
import { AdvancedPageTransition } from "@hua-labs/ui/advanced/motion";

export function EntranceExample() {
  const [started, setStarted] = useState(false);
  const [completed, setCompleted] = useState(0);
  const onComplete = useCallback(() => setCompleted((n) => n + 1), []);
  return (
    <section>
      <button onClick={() => setStarted(true)}>Show content</button>
      <AdvancedPageTransition
        type="slide-up"
        duration={400}
        easing="smooth"
        autoStart={started}
        onComplete={onComplete}
        showProgress
        progressStyle={{ position: "static" }}
      >
        <p>Page content</p>
      </AdvancedPageTransition>
      <output>Completed: {completed}</output>
    </section>
  );
}
```

`autoStart` defaults to `true`; `false` leaves the initial entrance hidden.
It is a start trigger, **not** a controlled presence/open state: changing it
back to false does not implement an exit transition or modal dismissal. The
component does not provide dialog roles, a focus trap, router navigation or
reduced-motion preference handling. Consumers own those policies. Content is
initially hidden during SSR and animates only after client hydration.

Keep `onStart`/`onComplete` callback identities stable when they update parent
state: the current start effect depends on those callbacks. The forwarded ref
targets the animated inner div; progress is a separate sibling.

### Supported component properties

- `type`: `fade` (default), `slide`, `slide-up`, `slide-down`, `slide-left`,
  `slide-right`, `scale`, `flip`, `morph`, `cube`, `zoom`.
- `duration`: milliseconds, default 500; `delay`: milliseconds, default 0.
  Examples use finite positive duration; non-finite/zero timing is not covered.
- `easing`: `linear`, `ease-in`, `ease-out`, `ease-in-out`, `bounce`, `elastic`,
  `smooth` (default). There is no `custom` easing or `customEasing` prop.
- `onStart`, `onComplete`: component lifecycle callbacks. There is no component
  `onReverse` callback or `direction` prop.
- `dot`, `style`: animated element overrides, after its transition styles.
- `showProgress`, `progressDot`, `progressStyle`: the visual progress sibling.
  `progressClassName` is not supported. Progress text is not an ARIA progressbar.

The `FadePageTransition`, `SlidePageTransition`, `ScalePageTransition`,
`FlipPageTransition`, `MorphPageTransition`, `CubePageTransition` and
`ZoomPageTransition` wrappers fix `type`; do not pass a different `type` to a
wrapper. For `slide-up`, use `AdvancedPageTransition type="slide-up"`.

## Hook: consumer-owned presentation

```tsx
"use client";

import { useState } from "react";
import { usePageTransition } from "@hua-labs/ui/advanced/motion";

export function HookExample() {
  const [completed, setCompleted] = useState(0);
  const [state, controls] = usePageTransition({
    duration: 400,
    easing: "smooth",
  });
  async function start() {
    try {
      await controls.start({ direction: "forward" });
      setCompleted((n) => n + 1);
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) {
        console.error(error);
      }
    }
  }
  return (
    <section>
      <button disabled={state.isTransitioning} onClick={start}>
        Start
      </button>
      <p style={{ opacity: state.isVisible ? 1 : 0 }}>
        Consumer-styled content
      </p>
      <output>Completed: {completed}</output>
    </section>
  );
}
```

The hook returns `[state, controls]`; state contains `isTransitioning`,
`isVisible`, `currentStep`, `progress`. Controls expose `start`, `reverse`,
`pause`, `resume`, `reset`. Unlike the component, the hook does not apply a
transform or opacity to a DOM node; selecting `type` alone does not animate an
element. Initial config is captured on first render. Pass a partial config to
`start` to change it later.

### Completion and cancellation

`start()` and `reverse()` resolve when their own run completes. The configured
`onComplete` runs once before resolution; reverse also invokes `onReverse` and
ends hidden at progress 0. Reset, replacement and unmount reject the cancelled
run with an error named `AbortError`, without calling its completion callback.
Handle cancellation as shown above. Callback exceptions also reject the run.

Pause preserves remaining delay and elapsed animation time; resume continues
that run. Timing must be finite and non-negative; invalid timing rejects with
`RangeError` without replacing the active run. After reverse, pass
`direction: "forward"` for the next forward entrance. See the
[hook lifecycle contract](../../../DETAILED_GUIDE.md#page-transition-run-lifecycle)
for the current contract. This does not change the independent component or
manager. Every easing variant and physical animation quality remain outside
the basic example's acceptance.

## Manager: timer bookkeeping, not a renderer

```tsx
"use client";

import { usePageTransitionManager } from "@hua-labs/ui/advanced/motion";

export function HistoryExample() {
  const [state, manager] = usePageTransitionManager({
    defaultDuration: 400,
    enableHistory: true,
  });
  return (
    <section>
      <button onClick={() => void manager.startTransition({ type: "fade" })}>
        Record transition
      </button>
      <output>Completed records: {state.totalTransitions}</output>
    </section>
  );
}
```

`startTransition` returns an ID after scheduling, **not** after completion.
The current manager records a timeout and history; it does not connect to
`usePageTransition`, a DOM element, a router or a component automatically.
The basic enabled-history record is exercised. Concurrent transitions,
pause/resume, history-disabled statistics and cancellation are not established
by that evidence. `enableProgress` is currently unused. Do not treat the
manager as a queue or as proof that a screen transition finished.

## Evidence and boundaries

The public packed ESM consumer `test/packed-advanced-docs.tsx` covers actual
SSR/hydration, explicit component entrance, keyboard-started hook completion,
the historical callback/reverse defects, one manager record, and representative
`@hua-labs/ui/data` dashboard layout and dynamic text. Chromium at 390/800/1200
CSS pixels is not physical-device or assistive-technology certification.
Those callback/reverse defects were subsequently corrected in PR2592; its
separate packed lifecycle proof covers completion and cancellation. The earlier
fixture remains historical evidence, not a rerun against the successor.
There is no measured GPU-acceleration or per-transition tree-shaking guarantee.
Visual effects, emotion and blog-editor exports are separate surfaces; this
page does not certify them or replace their component types.

## BlogEditor native field labels

Content and metadata visible labels target their native fields with stable
per-component React IDs. Existing label translations and active-language suffixes
provide names across SSR/hydration and multiple editor instances. See the
Detailed Guide for the exact eight-field scope; tab/toolbar behavior, validation,
upload sequencing and physical AT remain separate boundaries.

## BlogEditor draft ownership

`BlogEditorProvider` and `useBlogEditor` are public `@hua-labs/ui/advanced`
exports, also used by the compound `BlogEditor`. Untouched initial data stays
unpersisted across development StrictMode Effect replay; restoration and edits
retain the existing debounce. A successful `onSave` clears
only its still-current draft snapshot and cancels its queued auto-save. Edits
made while the callback is pending stay recoverable; callback failure preserves
the draft. See the Detailed Guide's BlogEditor section for key selection,
mount-only create-mode restoration and storage limits. The packed
`test/packed-blog-autosave-consumer.tsx` witness covers this save/draft boundary
with the public content/actions, not the editor's complete feature surface.

Stored draft JSON is checked against the existing data shape before restoration.
Invalid roots, partial records and wrong field types retain initial data without
deleting the stored value. Optional expiry may be absent for older complete
drafts. This does not migrate partial drafts or validate date/URL semantics.

BlogEditor language and format controls use named native button groups, with
aria-pressed for the current language. Tab/Shift+Tab and Enter/Space are the
supported keyboard path; there are no fabricated tabpanel IDs or built-in Ctrl
format shortcuts. See the Detailed Guide for selector compatibility and limits.

## Emotion selection controls

`@hua-labs/ui/advanced/emotion` exposes native non-submit option buttons for all
EmotionSelector variants. Native Tab/Shift+Tab and Enter/Space, `aria-pressed`,
caller-controlled selection and instance-bound intensity labels are described
in the Detailed Guide. Card/chip div selectors must follow the button contract.
Standalone EmotionButton uses children or its emotion fallback; explicit native
button props retain caller authority. This does not establish a radio roving
controller, localized intensity API or physical AT acceptance.

## EmotionMeter numeric display

`@hua-labs/ui/advanced/emotion` exposes EmotionMeter as a non-interactive meter
with its current bounded value and zero-to-max range. Existing ARIA props name
or describe it, and `aria-hidden` can mark a decorative duplicate. The default
name, caller authority and valid-range limits are documented in the Detailed
Guide. This adds no input focus/keyboard behavior or physical AT certification.

## Marquee measured loop

`@hua-labs/ui/advanced/motion` Marquee uses the measured strip plus gap as one
period, with speed expressed in pixels per second and per-instance gap keyframes.
The Detailed Guide describes the validated sizing range and separate interaction
limits. Existing duplicated aria-hidden content can still receive focus through
interactive children; the geometric correction does not resolve that finding or
add an automatic reduced-motion/keyboard policy.
