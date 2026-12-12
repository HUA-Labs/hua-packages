import { useRef, useState, useEffect, MutableRefObject } from "react";

export interface PerformanceMonitorConfig {
  threshold?: number;
  onPerformanceIssue?: (fps: number) => void;
}

export interface PerformanceMonitorState {
  fps: number | null;
  isLowPerformance: boolean;
  frameCount: number;
}

const isBrowser =
  typeof window !== "undefined" &&
  typeof requestAnimationFrame === "function" &&
  typeof performance !== "undefined";

export function usePerformanceMonitor(config: PerformanceMonitorConfig = {}) {
  const { threshold = 30, onPerformanceIssue } = config;

  const ref = useRef<HTMLDivElement | null>(
    null,
  ) as MutableRefObject<HTMLDivElement | null>;
  const [fps, setFps] = useState<number | null>(isBrowser ? 60 : null);
  const [isLowPerformance, setIsLowPerformance] = useState(false);
  const [frameCount, setFrameCount] = useState(0);
  const lastTime = useRef(isBrowser ? performance.now() : 0);
  const frameCountRef = useRef(0);

  useEffect(() => {
    if (!isBrowser) return;

    let disposed = false;
    const measurePerformance = () => {
      if (disposed) return;
      const now = performance.now();
      frameCountRef.current++;

      if (now - lastTime.current >= 1000) {
        const currentFps = Math.round(
          (frameCountRef.current * 1000) / (now - lastTime.current),
        );
        setFps(currentFps);
        setFrameCount(frameCountRef.current);

        const lowPerformance = currentFps < threshold;
        setIsLowPerformance(lowPerformance);

        frameCountRef.current = 0;
        lastTime.current = now;
        if (lowPerformance) onPerformanceIssue?.(currentFps);
      }

      // The callback may synchronously unmount or replace this effect.
      if (!disposed) motionId = requestAnimationFrame(measurePerformance);
    };

    let motionId = requestAnimationFrame(measurePerformance);
    return () => {
      disposed = true;
      cancelAnimationFrame(motionId);
    };
  }, [threshold, onPerformanceIssue]);

  const setRef = (element: HTMLDivElement | null) => {
    if (ref.current !== element) {
      ref.current = element;
    }
  };

  return {
    ref: setRef,
    fps,
    isLowPerformance,
    frameCount,
  };
}
