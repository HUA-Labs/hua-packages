import { useEffect, useRef, useState } from "react";
import { validateAppMotionRecipe } from "./contract";
export { useAppMotionList } from "./list";

/** Attach to the keyed content element or the actual interactive control. */
export function useAppMotionRecipe<T extends HTMLElement>(
  input: unknown,
  batchIndex = 0,
) {
  const [element, ref] = useState<T | null>(null);
  const result = validateAppMotionRecipe(input, "web");
  const {
    intent,
    durationMs = 0,
    staggerDelayMs = 0,
    pressedScale = 1,
    disabled,
  } = result.ok ? result.plan : {};
  const entrance = !disabled && (intent === "fade" || intent === "stagger");
  const delay =
    intent === "stagger" ? Math.max(0, batchIndex) * staggerDelayMs : 0;
  const timing = useRef({ entrance, durationMs, delay });
  const presented = useRef<T | null>(null);
  const entranceAnimation = useRef<Animation | undefined>(undefined);
  useEffect(() => {
    timing.current = { entrance, durationMs, delay };
    if (!entrance && entranceAnimation.current) {
      presented.current = element;
      entranceAnimation.current.cancel();
    }
  }, [element, entrance, durationMs, delay]);

  // A mount recipe samples the latest committed timing only when its host attaches.
  useEffect(() => {
    const view = element?.ownerDocument.defaultView;
    const initial = timing.current;
    if (!element || element === presented.current) return;
    if (
      !element.animate ||
      !view?.matchMedia ||
      !initial.entrance ||
      !initial.durationMs
    ) {
      presented.current = element;
      return;
    }
    const media = view.matchMedia("(prefers-reduced-motion: reduce)");
    if (media.matches) {
      presented.current = element;
      return;
    }
    const animation = element.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: initial.durationMs,
      delay: initial.delay,
      fill: "backwards",
      easing: "ease-out",
    });
    entranceAnimation.current = animation;
    const preferenceChanged = () => {
      if (media.matches) {
        presented.current = element;
        animation.cancel();
      }
    };
    media.addEventListener("change", preferenceChanged);
    return () => {
      media.removeEventListener("change", preferenceChanged);
      if (animation.playState === "finished") presented.current = element;
      animation.cancel();
      entranceAnimation.current = undefined;
    };
  }, [element]);

  useEffect(() => {
    const view = element?.ownerDocument.defaultView;
    if (
      !element?.animate ||
      !view?.matchMedia ||
      intent !== "scale" ||
      disabled
    )
      return;
    const media = view.matchMedia("(prefers-reduced-motion: reduce)");
    let feedbackRun:
      | { animation: Animation; from: number; to: number }
      | undefined;
    let pointer: number | undefined;
    let key: string | undefined;
    const cancel = () => {
      feedbackRun?.animation.cancel();
      feedbackRun = undefined;
    };
    const reset = () => {
      pointer = undefined;
      key = undefined;
      disabledChanges.disconnect();
      cancel();
    };
    const disabledChanges = new view.MutationObserver(() => {
      if (element.matches(":disabled")) reset();
    });
    const preferenceChanged = () => {
      if (media.matches) reset();
    };
    media.addEventListener("change", preferenceChanged);
    const feedback = (down: boolean) => {
      if (media.matches || element.matches(":disabled")) {
        reset();
        return;
      }
      if (down) {
        // A fieldset can disable a held control without moving keyboard focus.
        const options = { attributeFilter: ["disabled"] };
        disabledChanges.observe(element, options);
        for (
          let fieldset = element.parentElement?.closest("fieldset");
          fieldset;
          fieldset = fieldset.parentElement?.closest("fieldset")
        ) {
          disabledChanges.observe(fieldset, options);
        }
      } else {
        disabledChanges.disconnect();
      }
      // Animate a multiplier over the host's CSS scale, including on release.
      // Sample the old effect before cancelling it to keep interrupted presses smooth.
      const progress =
        feedbackRun?.animation.effect?.getComputedTiming().progress;
      const from =
        feedbackRun && progress != null
          ? feedbackRun.from + (feedbackRun.to - feedbackRun.from) * progress
          : 1;
      const to = down ? pressedScale : 1;
      cancel();
      const animation = element.animate(
        [{ scale: String(from) }, { scale: String(to) }],
        {
          composite: "add",
          duration: durationMs,
          fill: down ? "forwards" : "none",
          easing: "ease-out",
        },
      );
      feedbackRun = { animation, from, to };
    };
    const press = (e: PointerEvent) => {
      if (e.button !== 0 || !e.isPrimary || pointer !== undefined) return;
      pointer = e.pointerId;
      feedback(true);
    };
    const release = (e: PointerEvent) => {
      if (pointer !== e.pointerId) return;
      pointer = undefined;
      if (!key) feedback(false);
    };
    const keyDown = (e: KeyboardEvent) => {
      if (
        (e.key === " " || e.key === "Enter") &&
        !e.repeat &&
        key === undefined
      ) {
        key = e.key;
        feedback(true);
      }
    };
    const keyUp = (e: KeyboardEvent) => {
      if (e.key === key) {
        key = undefined;
        if (pointer === undefined) feedback(false);
      }
    };
    element.addEventListener("pointerdown", press);
    element.addEventListener("pointerleave", release);
    element.addEventListener("lostpointercapture", release);
    view.addEventListener("pointerup", release, true);
    view.addEventListener("pointercancel", release, true);
    element.addEventListener("keydown", keyDown);
    element.addEventListener("keyup", keyUp);
    element.addEventListener("blur", reset);
    view.addEventListener("blur", reset);
    return () => {
      reset();
      media.removeEventListener("change", preferenceChanged);
      element.removeEventListener("pointerdown", press);
      element.removeEventListener("pointerleave", release);
      element.removeEventListener("lostpointercapture", release);
      view.removeEventListener("pointerup", release, true);
      view.removeEventListener("pointercancel", release, true);
      element.removeEventListener("keydown", keyDown);
      element.removeEventListener("keyup", keyUp);
      element.removeEventListener("blur", reset);
      view.removeEventListener("blur", reset);
    };
  }, [element, intent, durationMs, pressedScale, disabled]);
  return { ref, issues: result.ok ? [] : result.issues };
}

export {
  getOfficialCountUpValue,
  useOfficialElementProgress,
  useOfficialReveal,
  useOfficialStagger,
  type OfficialRevealOptions,
  type OfficialStaggerOptions,
} from "./official-web";

export {
  useOfficialTypingSequence,
  type OfficialTypingLine,
  type OfficialTypingLineState,
  type OfficialTypingSequenceOptions,
} from "./official-typing";

export { useSDUIWebEntrance, type SDUIWebEntranceOptions } from "./sdui-web";
