"use client";

import React, {
  useRef,
  useEffect,
  useCallback,
  useState,
  useMemo,
} from "react";
import { mergeStyles, resolveDot } from "../../hooks/useDotMap";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import { composeRefs } from "../../lib/Slot";

/**
 * Parallax 컴포넌트의 props / Parallax component props
 * @property {number} [speed=0.5] - 패럴렉스 속도 (0-1, 1이 가장 빠름) / Parallax speed (0-1, 1 is fastest)
 * @property {"up" | "down" | "left" | "right"} [direction="up"] - 이동 방향 / Movement direction
 * @property {number} [offset=0] - 시작 오프셋 (px) / Starting offset in pixels
 * @property {boolean} [disabled=false] - 패럴렉스 비활성화 / Disable parallax
 * @property {boolean} [scale=false] - 스케일 효과 추가 / Add scale effect
 * @property {boolean} [opacity=false] - 투명도 효과 추가 / Add opacity effect
 * @property {boolean} [rotate=false] - 회전 효과 추가 / Add rotation effect
 * @property {boolean} [disableOnMobile=false] - 모바일(768px 미만)에서 자동 비활성화
 */
export interface ParallaxProps extends React.HTMLAttributes<HTMLDivElement> {
  speed?: number;
  direction?: "up" | "down" | "left" | "right";
  offset?: number;
  disabled?: boolean;
  scale?: boolean;
  opacity?: boolean;
  rotate?: boolean;
  rotateDirection?: "cw" | "ccw";
  disableOnMobile?: boolean;
  dot?: string;
  style?: React.CSSProperties;
}

/* ────────────────────────────────────────
   Shared scroll listener — 모든 Parallax가
   하나의 scroll/resize 리스너를 공유
   ──────────────────────────────────────── */
type ScrollCallback = () => void;
const subscribers = new Set<ScrollCallback>();
let listening = false;
let rafId = 0;

function tick() {
  subscribers.forEach((cb) => cb());
}

function onScroll() {
  cancelAnimationFrame(rafId);
  rafId = requestAnimationFrame(tick);
}

function subscribe(cb: ScrollCallback) {
  subscribers.add(cb);
  if (!listening && subscribers.size > 0) {
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    listening = true;
  }
  return () => {
    subscribers.delete(cb);
    if (listening && subscribers.size === 0) {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(rafId);
      listening = false;
    }
  };
}

/**
 * Parallax 컴포넌트 / Parallax component
 *
 * 스크롤에 반응하여 패럴렉스 효과를 제공하는 컴포넌트입니다.
 * 다양한 방향과 속도, 추가 효과(스케일, 투명도, 회전)를 지원합니다.
 *
 * 성능 최적화:
 * - 모든 인스턴스가 하나의 scroll/resize 리스너 공유
 * - IntersectionObserver로 뷰포트 밖 요소 업데이트 건너뛰기
 * - ref 기반 직접 DOM 조작 (React 리렌더 없음)
 *
 * @component
 * @example
 * <Parallax speed={0.3}>
 *   <img src="/background.jpg" alt="background" />
 * </Parallax>
 *
 * @example
 * // 모바일에서 비활성화
 * <Parallax speed={0.5} disableOnMobile>
 *   <div style={{ position: 'absolute', inset: 0 }} />
 * </Parallax>
 */
const Parallax = React.forwardRef<HTMLDivElement, ParallaxProps>(
  (
    {
      children,
      dot: dotProp,
      speed = 0.5,
      direction = "up",
      offset = 0,
      disabled = false,
      scale = false,
      opacity: opacityEffect = false,
      rotate = false,
      rotateDirection = "cw",
      disableOnMobile = false,
      style,
      ...props
    },
    ref,
  ) => {
    const innerRef = useRef<HTMLDivElement>(null);
    const isVisibleRef = useRef(true);
    const [isMobile, setIsMobile] = useState(false);
    const mergedRef = useMemo(() => composeRefs(ref, innerRef), [ref]);

    // Check for reduced motion preference
    const prefersReducedMotion = useReducedMotion();

    // Mobile detection
    useEffect(() => {
      if (!disableOnMobile) return;
      const mq = window.matchMedia("(max-width: 767px)");
      setIsMobile(mq.matches);

      const handleChange = (e: MediaQueryListEvent) => {
        setIsMobile(e.matches);
      };

      mq.addEventListener("change", handleChange);
      return () => mq.removeEventListener("change", handleChange);
    }, [disableOnMobile]);

    const isActive =
      !disabled && !prefersReducedMotion && !(disableOnMobile && isMobile);
    const baseStyle = useMemo(
      () => mergeStyles({ transition: "none" }, resolveDot(dotProp), style),
      [dotProp, style],
    );
    const baseTransform = baseStyle.transform;
    const baseOpacity = baseStyle.opacity;
    const restoreStyles = useCallback(
      (element: HTMLDivElement) => {
        element.style.transform = baseTransform ?? "";
        element.style.opacity =
          baseOpacity === undefined ? "" : String(baseOpacity);
      },
      [baseTransform, baseOpacity],
    );

    const updateTransform = useCallback(() => {
      if (!isActive) return;
      if (!isVisibleRef.current) return;

      const element = innerRef.current;
      if (!element) return;

      const rect = element.getBoundingClientRect();
      const windowHeight = window.innerHeight;

      const elementCenter = rect.top + rect.height / 2;
      const viewportCenter = windowHeight / 2;
      const progress = (viewportCenter - elementCenter) / windowHeight;

      const movement = progress * speed * 100 + offset;

      let x = 0;
      let y = 0;

      switch (direction) {
        case "up":
          y = -movement;
          break;
        case "down":
          y = movement;
          break;
        case "left":
          x = -movement;
          break;
        case "right":
          x = movement;
          break;
      }

      const scaleValue = scale ? 1 + Math.abs(progress) * 0.1 : 1;
      const opacityValue = opacityEffect
        ? Math.max(0.3, 1 - Math.abs(progress) * 0.5)
        : 1;
      const rotateValue = rotate
        ? progress * 10 * (rotateDirection === "cw" ? 1 : -1)
        : 0;

      // 직접 DOM 조작 — React 리렌더 없음
      if (baseTransform === undefined) {
        element.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scaleValue}) rotate(${rotateValue}deg)`;
      }
      if (opacityEffect && baseOpacity === undefined) {
        element.style.opacity = String(opacityValue);
      }
    }, [
      isActive,
      speed,
      direction,
      offset,
      scale,
      opacityEffect,
      rotate,
      rotateDirection,
      baseTransform,
      baseOpacity,
    ]);

    // IntersectionObserver — 뷰포트 밖이면 업데이트 건너뛰기
    useEffect(() => {
      if (!isActive) return;
      isVisibleRef.current = true;
      const element = innerRef.current;
      if (!element) return;

      const observer = new IntersectionObserver(
        ([entry]) => {
          isVisibleRef.current = entry.isIntersecting;
        },
        { rootMargin: "100px" },
      );

      observer.observe(element);
      return () => observer.disconnect();
    }, [isActive]);

    // Restore only the fields this effect owns before applying new options,
    // and when disabling/reducing motion or releasing the subscription.
    useEffect(() => {
      const element = innerRef.current;
      if (!element) return;
      restoreStyles(element);
      if (!isActive) return;

      updateTransform();
      const unsubscribe = subscribe(updateTransform);
      return () => {
        unsubscribe();
        restoreStyles(element);
      };
    }, [updateTransform, isActive, restoreStyles]);

    const computedStyle = mergeStyles(
      isActive ? { willChange: "transform, opacity" } : undefined,
      baseStyle,
    );

    return (
      <div ref={mergedRef} style={computedStyle} {...props}>
        {children}
      </div>
    );
  },
);

Parallax.displayName = "Parallax";

export { Parallax };
