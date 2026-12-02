"use client";

import { useState, useEffect, useCallback, useRef } from "react";

export type TransitionType =
  | "fade"
  | "slide"
  | "scale"
  | "flip"
  | "morph"
  | "cube"
  | "zoom"
  | "slide-up"
  | "slide-down"
  | "slide-left"
  | "slide-right";

export type TransitionEasing =
  | "linear"
  | "ease-in"
  | "ease-out"
  | "ease-in-out"
  | "bounce"
  | "elastic"
  | "smooth";

export interface TransitionConfig {
  type: TransitionType;
  duration: number;
  easing: TransitionEasing;
  delay?: number;
  stagger?: number;
  direction?: "forward" | "backward";
  onStart?: () => void;
  onComplete?: () => void;
  onReverse?: () => void;
}

export interface PageTransitionState {
  isTransitioning: boolean;
  isVisible: boolean;
  currentStep: number;
  progress: number;
}

export interface PageTransitionControls {
  /** Resolves on completion; reset, replacement and unmount reject with AbortError. */
  start: (config?: Partial<TransitionConfig>) => Promise<void>;
  reverse: () => Promise<void>;
  pause: () => void;
  resume: () => void;
  reset: () => void;
}

interface TransitionRun {
  config: TransitionConfig;
  resolve: () => void;
  reject: (reason: unknown) => void;
  frame: number | null;
  timer: ReturnType<typeof setTimeout> | null;
  startedAt: number | null;
  delayStartedAt: number | null;
  elapsed: number;
  remainingDelay: number;
  paused: boolean;
}

function cancelScheduled(run: TransitionRun) {
  if (run.frame !== null) cancelAnimationFrame(run.frame);
  if (run.timer !== null) clearTimeout(run.timer);
  run.frame = null;
  run.timer = null;
}

function aborted() {
  const error = new Error("Page transition cancelled");
  error.name = "AbortError";
  return error;
}

export const usePageTransition = (
  initialConfig: Partial<TransitionConfig> = {},
): [PageTransitionState, PageTransitionControls] => {
  const [state, setState] = useState<PageTransitionState>({
    isTransitioning: false,
    isVisible: false,
    currentStep: 0,
    progress: 0,
  });

  const activeRef = useRef<TransitionRun | null>(null);
  const mountedRef = useRef(true);
  const configRef = useRef<TransitionConfig>({
    type: "fade",
    duration: 500,
    easing: "smooth",
    delay: 0,
    stagger: 0,
    direction: "forward",
    ...initialConfig,
  });

  const getEasingFunction = useCallback((easing: TransitionEasing) => {
    const easingFunctions = {
      linear: (t: number) => t,
      "ease-in": (t: number) => t * t,
      "ease-out": (t: number) => 1 - Math.pow(1 - t, 2),
      "ease-in-out": (t: number) =>
        t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
      bounce: (t: number) => {
        if (t < 1 / 2.75) return 7.5625 * t * t;
        if (t < 2 / 2.75) return 7.5625 * (t -= 1.5 / 2.75) * t + 0.75;
        if (t < 2.5 / 2.75) return 7.5625 * (t -= 2.25 / 2.75) * t + 0.9375;
        return 7.5625 * (t -= 2.625 / 2.75) * t + 0.984375;
      },
      elastic: (t: number) => {
        return (
          Math.pow(2, -10 * t) * Math.sin(((t - 0.075) * (2 * Math.PI)) / 0.3) +
          1
        );
      },
      smooth: (t: number) => {
        return t * t * (3 - 2 * t);
      },
    };
    return easingFunctions[easing];
  }, []);

  const cancelActive = useCallback(() => {
    const run = activeRef.current;
    if (!run) return;
    activeRef.current = null;
    cancelScheduled(run);
    run.reject(aborted());
  }, []);

  const schedule = useCallback(
    (run: TransitionRun) => {
      if (
        activeRef.current !== run ||
        run.paused ||
        run.frame !== null ||
        run.timer !== null
      )
        return;
      const animate = (timestamp: number) => {
        if (activeRef.current !== run || run.paused) return;
        run.frame = null;
        if (run.startedAt === null) run.startedAt = timestamp - run.elapsed;
        run.elapsed = timestamp - run.startedAt;
        const fraction =
          run.config.duration === 0
            ? 1
            : Math.min(run.elapsed / run.config.duration, 1);
        // Easing can overshoot or cross 1 early. Only elapsed time completes a run.
        const eased =
          fraction === 1 ? 1 : getEasingFunction(run.config.easing)(fraction);
        const progress =
          run.config.direction === "backward" ? 1 - eased : eased;
        setState({
          isTransitioning: fraction < 1,
          progress,
          isVisible: progress > 0.1,
          currentStep: Math.floor(progress * 10),
        });
        if (fraction < 1) {
          run.frame = requestAnimationFrame(animate);
        } else {
          activeRef.current = null;
          try {
            run.config.onComplete?.();
            run.resolve();
          } catch (error) {
            run.reject(error);
          }
        }
      };
      const begin = () => {
        run.timer = null;
        run.remainingDelay = 0;
        run.delayStartedAt = null;
        if (activeRef.current === run && !run.paused)
          run.frame = requestAnimationFrame(animate);
      };
      if (run.remainingDelay > 0) {
        run.delayStartedAt = performance.now();
        run.timer = setTimeout(begin, run.remainingDelay);
      } else begin();
    },
    [getEasingFunction],
  );

  const start = useCallback(
    (config?: Partial<TransitionConfig>) => {
      if (!mountedRef.current) return Promise.reject(aborted());
      const selected = { ...configRef.current, ...config };
      if (
        !Number.isFinite(selected.duration) ||
        selected.duration < 0 ||
        !Number.isFinite(selected.delay ?? 0) ||
        (selected.delay ?? 0) < 0
      ) {
        return Promise.reject(
          new RangeError(
            "Transition duration and delay must be finite and non-negative",
          ),
        );
      }
      cancelActive();
      configRef.current = selected;
      return new Promise<void>((resolve, reject) => {
        const run: TransitionRun = {
          config: selected,
          resolve,
          reject,
          frame: null,
          timer: null,
          startedAt: null,
          delayStartedAt: null,
          elapsed: 0,
          remainingDelay: selected.delay ?? 0,
          paused: false,
        };
        activeRef.current = run;
        const progress = selected.direction === "backward" ? 1 : 0;
        setState({
          isTransitioning: true,
          progress,
          isVisible: progress > 0.1,
          currentStep: progress * 10,
        });
        try {
          selected.onStart?.();
          if (activeRef.current === run && selected.direction === "backward")
            selected.onReverse?.();
          if (activeRef.current === run && !run.paused) schedule(run);
        } catch (error) {
          if (activeRef.current === run) {
            activeRef.current = null;
            cancelScheduled(run);
            setState((prev) => ({ ...prev, isTransitioning: false }));
          }
          reject(error);
        }
      });
    },
    [cancelActive, schedule],
  );

  // Return the same run's promise; never overwrite user callbacks with resolvers.
  const reverse = useCallback(() => start({ direction: "backward" }), [start]);

  const pause = useCallback(() => {
    const run = activeRef.current;
    if (!run || run.paused) return;
    run.paused = true;
    const now = performance.now();
    if (run.delayStartedAt !== null) {
      run.remainingDelay = Math.max(
        0,
        run.remainingDelay - (now - run.delayStartedAt),
      );
      run.delayStartedAt = null;
    }
    if (run.startedAt !== null) run.elapsed = now - run.startedAt;
    run.startedAt = null;
    cancelScheduled(run);
  }, []);

  const resume = useCallback(() => {
    const run = activeRef.current;
    if (!run || !run.paused) return;
    run.paused = false;
    schedule(run);
  }, [schedule]);

  const reset = useCallback(() => {
    cancelActive();
    setState({
      isTransitioning: false,
      isVisible: false,
      currentStep: 0,
      progress: 0,
    });
  }, [cancelActive]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cancelActive();
    };
  }, [cancelActive]);

  return [state, { start, reverse, pause, resume, reset }];
};

// 특정 전환 타입을 위한 편의 훅들
export const useFadeTransition = (config?: Partial<TransitionConfig>) => {
  return usePageTransition({ type: "fade", duration: 400, ...config });
};

export const useSlideTransition = (config?: Partial<TransitionConfig>) => {
  return usePageTransition({ type: "slide", duration: 600, ...config });
};

export const useScaleTransition = (config?: Partial<TransitionConfig>) => {
  return usePageTransition({ type: "scale", duration: 500, ...config });
};

export const useMorphTransition = (config?: Partial<TransitionConfig>) => {
  return usePageTransition({ type: "morph", duration: 800, ...config });
};

export const useCubeTransition = (config?: Partial<TransitionConfig>) => {
  return usePageTransition({ type: "cube", duration: 1000, ...config });
};
