"use client";

import { useState, useEffect, useRef } from "react";

/**
 * useScrollProgress 훅의 옵션 / useScrollProgress hook options
 * @property {"page" | "element"} [target="page"] - 추적 대상 / Tracking target
 * @property {number} [throttle=16] - 쓰로틀 간격 (ms) / Throttle interval
 */
export interface UseScrollProgressOptions {
  target?: "page" | "element";
  throttle?: number;
}

/**
 * useScrollProgress 훅의 반환값 / useScrollProgress hook return value
 */
export interface UseScrollProgressReturn<T extends HTMLElement = HTMLElement> {
  ref: React.RefObject<T | null>;
  progress: number;
  scrollY: number;
  scrollX: number;
  isScrolling: boolean;
  direction: "up" | "down" | null;
}

/**
 * useScrollProgress 훅 / useScrollProgress hook
 *
 * 페이지 또는 요소의 스크롤 진행률을 추적하는 훅입니다.
 * 스크롤 기반 애니메이션, 진행률 표시 등에 사용합니다.
 *
 * Hook that tracks scroll progress of page or element.
 * Used for scroll-based animations, progress indicators, etc.
 *
 * @example
 * // 페이지 스크롤 / Page scroll
 * const { progress, direction } = useScrollProgress();
 *
 * return (
 *   <div style={{ width: `${progress * 100}%` }} className="progress-bar" />
 * );
 *
 * @example
 * // 요소 스크롤 / Element scroll
 * const { ref, progress } = useScrollProgress<HTMLDivElement>({ target: "element" });
 *
 * return (
 *   <div ref={ref} className="overflow-auto h-[400px]">
 *     <p>Progress: {Math.round(progress * 100)}%</p>
 *   </div>
 * );
 */
export function useScrollProgress<T extends HTMLElement = HTMLElement>(
  options: UseScrollProgressOptions = {},
): UseScrollProgressReturn<T> {
  const { target = "page", throttle = 16 } = options;

  const ref = useRef<T>(null);
  const [progress, setProgress] = useState(0);
  const [scrollY, setScrollY] = useState(0);
  const [scrollX, setScrollX] = useState(0);
  const [isScrolling, setIsScrolling] = useState(false);
  const [direction, setDirection] = useState<"up" | "down" | null>(null);

  useEffect(() => {
    const element = target === "element" ? ref.current : null;
    if (target === "element" && !element) return;
    const eventTarget = element ?? window;
    const contentRoot = element ?? document.body;
    const interval = Number.isFinite(throttle) ? Math.max(0, throttle) : 0;
    let active = true;
    let lastY = element ? element.scrollTop : window.scrollY;
    let lastUpdate = 0;
    let pendingScroll = false;
    let sampleTimeout: ReturnType<typeof setTimeout> | undefined;
    let idleTimeout: ReturnType<typeof setTimeout> | undefined;

    const sample = () => {
      if (!active) return;
      const y = element ? element.scrollTop : window.scrollY;
      const x = element ? element.scrollLeft : window.scrollX;
      const extent = element
        ? element.scrollHeight - element.clientHeight
        : document.documentElement.scrollHeight - window.innerHeight;
      setProgress(extent > 0 ? Math.max(0, Math.min(y / extent, 1)) : 0);
      setScrollY(y);
      setScrollX(x);
      if (pendingScroll && y !== lastY) setDirection(y > lastY ? "down" : "up");
      lastY = y;
      pendingScroll = false;
      lastUpdate = Date.now();
    };
    const schedule = (scrolling = false) => {
      if (!active) return;
      pendingScroll ||= scrolling;
      if (scrolling) {
        setIsScrolling(true);
        clearTimeout(idleTimeout);
        idleTimeout = setTimeout(() => {
          if (active) setIsScrolling(false);
        }, 150);
      }
      const remaining = interval - (Date.now() - lastUpdate);
      if (remaining <= 0) {
        clearTimeout(sampleTimeout);
        sampleTimeout = undefined;
        sample();
      } else if (sampleTimeout === undefined) {
        // Do not drop the last event in a throttle window.
        sampleTimeout = setTimeout(() => {
          sampleTimeout = undefined;
          sample();
        }, remaining);
      }
    };
    const onScroll = () => schedule(true);
    const onGeometry = () => schedule();
    setIsScrolling(false);
    setDirection(null);
    sample();
    eventTarget.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onGeometry, { passive: true });

    // Reuse the existing scroll component's geometry-observer pattern. For an
    // element, its own box may stay fixed while direct flow children grow.
    const resizeObserver =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(onGeometry);
    const observed = new Set<Element>();
    const observeContent = () => {
      if (!active || !resizeObserver || !contentRoot) return;
      const next = new Set<Element>([contentRoot, ...contentRoot.children]);
      if (!element) next.add(document.documentElement);
      for (const child of observed) {
        if (!next.has(child)) {
          resizeObserver.unobserve(child);
          observed.delete(child);
        }
      }
      for (const child of next) {
        if (!observed.has(child)) {
          resizeObserver.observe(child);
          observed.add(child);
        }
      }
    };
    observeContent();
    // Child replacement/text edits can change overflow without resizing the
    // scroll container. No attribute loop or continuous polling.
    const mutationObserver =
      typeof MutationObserver === "undefined"
        ? undefined
        : new MutationObserver(() => {
            observeContent();
            onGeometry();
          });
    if (contentRoot)
      mutationObserver?.observe(contentRoot, {
        childList: true,
        characterData: true,
        subtree: true,
      });

    return () => {
      active = false;
      eventTarget.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onGeometry);
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      clearTimeout(sampleTimeout);
      clearTimeout(idleTimeout);
    };
  }, [target, throttle]);

  return { ref, progress, scrollY, scrollX, isScrolling, direction };
}

export default useScrollProgress;
