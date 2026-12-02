import { useRef, useCallback, useState, useEffect } from "react";
import type { BaseMotionReturn, MotionElement } from "../types/common";

/**
 * The subset of BaseMotionReturn that the legacy useSequence API consumes.
 *
 * @deprecated useSequence is preserved for 2.x compatibility. Prefer
 * useOrchestration for new timeline work.
 */
export type SequenceMotionResult = Pick<
  BaseMotionReturn<MotionElement>,
  "start" | "stop" | "reset" | "ref"
> & {
  pause?: () => void;
  resume?: () => void;
};

/**
 * Options for the deprecated useSequence compatibility hook.
 *
 * @deprecated use useOrchestration for new code. This type remains exported in
 * the 2.x line so existing imports from @hua-labs/motion-core keep compiling.
 */
export interface SequenceConfig {
  autoStart?: boolean;
  loop?: boolean;
}

/**
 * One entry in a legacy useSequence motion list.
 *
 * @deprecated use useOrchestration for new code.
 */
export interface SequenceItem {
  hook: () => SequenceMotionResult;
  delay?: number;
}

/**
 * Return value for the deprecated useSequence compatibility hook.
 *
 * @deprecated use useOrchestration for new code.
 */
export interface SequenceReturn {
  start: () => void;
  stop: () => void;
  pause: () => void;
  resume: () => void;
  reset: () => void;
  isPlaying: boolean;
  currentIndex: number;
  totalMotions: number;
  ref: React.RefObject<MotionElement | null>;
}

/**
 * Deprecated compatibility hook for the published 2.x sequence API.
 *
 * This keeps existing `useSequence` imports working while users migrate to the
 * newer `useOrchestration` timeline API. It intentionally preserves the
 * published 2.4.1 behavior instead of changing legacy timing semantics during a
 * compatibility release.
 *
 * @deprecated use useOrchestration for new code. `useSequence` will only be
 * removed in a future major release.
 */
export function useSequence(
  sequence: SequenceItem[],
  options: SequenceConfig = {},
): SequenceReturn {
  const { autoStart = true, loop = false } = options;

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const motionsRef = useRef<SequenceMotionResult[]>([]);
  const timeoutsRef = useRef<number[]>([]);

  const motions = sequence.map((item) => item.hook());

  const clearTimeouts = useCallback(() => {
    timeoutsRef.current.forEach((timeout) => window.clearTimeout(timeout));
    timeoutsRef.current = [];
  }, []);

  const stop = useCallback(() => {
    setIsPlaying(false);
    setCurrentIndex(0);

    clearTimeouts();

    motionsRef.current.forEach((motion) => {
      motion.stop();
    });
  }, [clearTimeouts]);

  const start = useCallback(() => {
    if (isPlaying) return;

    setIsPlaying(true);
    setCurrentIndex(0);
    clearTimeouts();

    motionsRef.current = motions;

    motionsRef.current[0]?.start();

    sequence.forEach((item, index) => {
      if (index === 0) return;

      const timeout = window.setTimeout(() => {
        motionsRef.current[index]?.start();
        setCurrentIndex(index);
      }, item.delay || 0);

      timeoutsRef.current.push(timeout);
    });

    const totalDelay = sequence.reduce((total, item) => {
      return total + (item.delay || 0);
    }, 0);

    const finalTimeout = window.setTimeout(() => {
      setIsPlaying(false);
      if (loop) {
        start();
      }
    }, totalDelay + 1000);

    timeoutsRef.current.push(finalTimeout);
  }, [sequence, isPlaying, loop, motions, clearTimeouts]);

  const reset = useCallback(() => {
    stop();
    setCurrentIndex(0);

    motionsRef.current.forEach((motion) => {
      motion.reset();
    });
  }, [stop]);

  const pause = useCallback(() => {
    setIsPlaying(false);
    motionsRef.current[currentIndex]?.pause?.();
  }, [currentIndex]);

  const resume = useCallback(() => {
    setIsPlaying(true);
    motionsRef.current[currentIndex]?.resume?.();
  }, [currentIndex]);

  useEffect(() => {
    if (autoStart && !isPlaying) {
      start();
    }
  }, [autoStart, isPlaying, start]);

  useEffect(() => clearTimeouts, [clearTimeouts]);

  return {
    start,
    stop,
    pause,
    resume,
    reset,
    isPlaying,
    currentIndex,
    totalMotions: sequence.length,
    ref: motions[0]?.ref ?? { current: null },
  };
}
