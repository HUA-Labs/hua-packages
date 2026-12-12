import { useState, useEffect, useRef, type RefObject } from "react";
import { subscribeScroll } from "../utils/sharedScroll";

export interface ElementProgressOptions {
  /** 요소가 뷰포트 아래에서 시작되는 위치 (0 = 하단, 1 = 상단) @default 0 */
  start?: number;
  /** 요소가 뷰포트 위에서 끝나는 위치 @default 1 */
  end?: number;
  /** 클램프 여부 @default true */
  clamp?: boolean;
}

export interface ElementProgressReturn<T extends HTMLElement = HTMLElement> {
  /** 대상 요소 ref */
  ref: React.RefObject<T | null>;
  /** 요소의 스크롤 진행률 (0-1) */
  progress: number;
  /** 요소가 뷰포트 안에 있는지 */
  isInView: boolean;
}

/**
 * useElementProgress - 요소 단위 스크롤 진행률 훅
 *
 * useScrollProgress의 확장판. 페이지 전체가 아니라
 * 특정 요소가 뷰포트를 통과하는 진행률을 추적합니다.
 *
 * 공유 스크롤 리스너(subscribeScroll)를 사용해 N개 인스턴스도
 * 단 하나의 scroll/resize 이벤트 + rAF 배칭으로 처리됩니다.
 *
 * @example
 * ```tsx
 * const { ref, progress, isInView } = useElementProgress<HTMLDivElement>()
 * return (
 *   <div ref={ref} style={{ opacity: progress }}>
 *     Fades in as you scroll
 *   </div>
 * )
 * ```
 * @internal
 */
export function useElementProgress<T extends HTMLElement = HTMLElement>(
  options: ElementProgressOptions = {},
): ElementProgressReturn<T> {
  const ref = useRef<T>(null);
  return { ref, ...useElementProgressForHost(options, ref) };
}

/** @internal Shares progress tracking with adapters that react to host changes. */
export function useElementProgressForHost<T extends HTMLElement>(
  options: ElementProgressOptions,
  ref: RefObject<T | null> | null,
  host?: { node: T } | null,
): Pick<ElementProgressReturn<T>, "progress" | "isInView"> {
  const { start = 0, end = 1, clamp = true } = options;

  const initial = { host: undefined, progress: 0, isInView: false };
  const [measurement, setMeasurement] = useState<{
    host: typeof host;
    progress: number;
    isInView: boolean;
  }>(initial);
  const lastMeasurement = useRef(measurement);

  useEffect(() => {
    const el = host?.node ?? ref?.current;
    if (!el || typeof window === "undefined") return;

    const calculate = () => {
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;

      // Element's center relative to viewport
      const elementTop = rect.top;
      const elementBottom = rect.bottom;

      // start=0 means tracking begins when element bottom enters viewport bottom
      // end=1 means tracking ends when element top exits viewport top
      const trackStart = vh * (1 - start);
      const trackEnd = vh * end * -1 + vh;

      // Calculate raw progress
      const range = trackStart - trackEnd;
      const raw = range > 0 ? (trackStart - elementTop) / range : 0;

      const clamped = clamp ? Math.max(0, Math.min(1, raw)) : raw;

      // Publish exact clamped endpoints even when the last movement was small.
      const threshold = clamp && (clamped === 0 || clamped === 1) ? 0 : 0.005;
      const previous = lastMeasurement.current;
      const changedHost = previous.host !== host;
      const progress = changedHost || Math.abs(clamped - previous.progress) > threshold
        ? clamped
        : previous.progress;
      const isInView = elementBottom > 0 && elementTop < vh;
      if (changedHost || progress !== previous.progress || isInView !== previous.isInView) {
        const next = { host, progress, isInView };
        lastMeasurement.current = next;
        setMeasurement(next);
      }
    };

    // Run once immediately for initial state
    calculate();

    // Subscribe to shared scroll/resize listener (rAF-batched)
    return subscribeScroll(calculate);
  }, [start, end, clamp, ref, host]);

  const { progress, isInView } = measurement.host === host ? measurement : initial;
  return { progress, isInView };
}
