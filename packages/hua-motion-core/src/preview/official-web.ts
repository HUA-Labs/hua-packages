import { useCallback, useState, type CSSProperties } from "react";
import {
  useElementProgressForHost,
  type ElementProgressOptions,
} from "../hooks/useElementProgress";
import { useReducedMotionPreference } from "../hooks/useReducedMotion";
import { useStaggerWithPreference } from "../hooks/useStagger";
import { easeOutCubic } from "../utils/easing";

export interface OfficialRevealOptions {
  durationMs: number;
  delayMs?: number;
  motionType?: "fadeIn" | "slideUp" | "slideLeft" | "slideRight" | "scaleIn";
}

export interface OfficialStaggerOptions extends OfficialRevealOptions {
  /** Number of children in the host's bound display order. */
  count: number;
  staggerDelayMs: number;
}

const staticEntrance: CSSProperties = {
  opacity: 1,
  transform: "none",
  transition: "none",
};

/** Viewport entrance for a bound list in the Official Web profile. */
export function useOfficialStagger({
  count,
  durationMs,
  delayMs = 0,
  staggerDelayMs,
  motionType = "slideUp",
}: OfficialStaggerOptions) {
  const reducedMotion = useReducedMotionPreference();
  const preference =
    typeof IntersectionObserver === "undefined" ? true : reducedMotion;
  const [host, containerRef] = useState<HTMLDivElement | null>(null);
  const { styles, isVisible } = useStaggerWithPreference(
    {
      count,
      duration: durationMs,
      baseDelay: delayMs,
      staggerDelay: staggerDelayMs,
      motionType,
    },
    preference,
    null,
    host,
  );

  if (preference !== false) {
    // Keep SSR and the first client render readable before preference is known.
    return { containerRef, styles: styles.map(() => staticEntrance) };
  }
  // The pending entrance may hide offscreen content, so do not animate that change.
  return {
    containerRef,
    styles: isVisible
      ? styles
      : styles.map((style) => ({ ...style, transition: "none" })),
  };
}

/** One viewport entrance for a bound Official Web host. */
export function useOfficialReveal(options: OfficialRevealOptions) {
  const { containerRef, styles } = useOfficialStagger({
    ...options,
    count: 1,
    staggerDelayMs: 0,
  });
  return { ref: containerRef, style: styles[0] };
}

/** The numeric value keeps tracking while the host uses its static visual style. */
export function useOfficialElementProgress<T extends HTMLElement = HTMLElement>(
  { start, end, targetKey }: Pick<ElementProgressOptions, "start" | "end"> & {
    /** The React key of the tracked element. Change it when replacing that element. */
    targetKey: string | number;
  },
) {
  const preference = useReducedMotionPreference();
  const [binding, setBinding] = useState<{ key: typeof targetKey; node: T } | null>(null);
  const ref = useCallback((node: T | null) => {
    setBinding(node ? { key: targetKey, node } : null);
  }, [targetKey]);
  const host = binding?.key === targetKey ? binding : null;
  const result = useElementProgressForHost(
    { start, end, clamp: true },
    null,
    host,
  );
  return {
    ref,
    ...result,
    visualProgress: preference === false ? result.progress : null,
  };
}

/** Resolves a rounded Official counter from the bound visual scroll progress.
 * Pass the adapter's nullable visualProgress and a completion ratio in (0, 1].
 * The host supplies the target value and formats the result in its locale.
 */
export function getOfficialCountUpValue(
  target: number,
  visualProgress: number | null,
  completion: number,
): number {
  if (visualProgress === null) return Math.round(target);
  const progress = Math.max(0, Math.min(visualProgress / completion, 1));
  return Math.round(target * easeOutCubic(progress));
}
