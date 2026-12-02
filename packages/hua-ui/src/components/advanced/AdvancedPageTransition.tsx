"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { composeRefs } from "../../lib/Slot";
import { useInlineWebDotStyle } from "../useInlineWebDotStyle";
import { mergeStyles, resolveDot } from "../../hooks/useDotMap";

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

export interface AdvancedPageTransitionProps {
  children: React.ReactNode;
  /** Web class on the animated content div. */
  className?: string;
  dot?: string;
  style?: React.CSSProperties;
  type?: TransitionType;
  duration?: number;
  easing?: TransitionEasing;
  delay?: number;
  autoStart?: boolean;
  onStart?: () => void;
  onComplete?: () => void;
  showProgress?: boolean;
  progressDot?: string;
  progressStyle?: React.CSSProperties;
}

const transitionKeys = [
  "transition",
  "transitionProperty",
  "transitionDuration",
  "transitionTimingFunction",
  "transitionDelay",
  "transitionBehavior",
] as const;

function useContentTransition(
  merged: React.CSSProperties,
  caller: React.CSSProperties | undefined,
  forwardedRef: React.ForwardedRef<HTMLDivElement>,
) {
  const node = useRef<HTMLDivElement>(null);
  const ref = React.useMemo(
    () => composeRefs(forwardedRef, node),
    [forwardedRef],
  );
  const remaining = { ...merged };
  for (const key of transitionKeys) delete remaining[key];

  // A shorthand resets every earlier longhand. Keep the caller's declaration
  // order here, before React's per-key diff can lose that relationship.
  let declarations: Record<string, string | number> = {};
  const reset = caller?.all;
  const source = caller && (reset || caller.transition) ? caller : merged;
  for (const key of Object.keys(source) as (keyof React.CSSProperties)[]) {
    // The host keeps all in its original style. Only transition declarations
    // following that reset should be written after it.
    if (key === "all" && reset) {
      declarations = {};
      continue;
    }
    if (!transitionKeys.some((property) => property === key)) continue;
    const value = source[key];
    if (value == null || value === "") continue;
    if (key === "transition") declarations = {};
    declarations[key] = value;
  }

  // SSR and hydration use the same initial inline group. After mounting,
  // replace that group together so removing a longhand restores its shorthand.
  const [initial] = useState(declarations);
  const applied = useRef({ declarations: initial, reset });
  React.useLayoutEffect(() => {
    if (
      !node.current ||
      (applied.current.reset === reset &&
        transitionKeys.every(
          (key) => applied.current.declarations[key] === declarations[key],
        ))
    )
      return;
    node.current.style.removeProperty("transition");
    Object.assign(node.current.style, declarations);
    applied.current = { declarations, reset };
  });

  return { ref, style: { ...remaining, ...initial } };
}

export const AdvancedPageTransition = React.forwardRef<
  HTMLDivElement,
  AdvancedPageTransitionProps
>(
  (
    {
      children,
      className,
      dot: dotProp,
      style,
      type = "fade",
      duration = 500,
      easing = "smooth",
      delay = 0,
      autoStart = true,
      onStart,
      onComplete,
      showProgress = false,
      progressDot,
      progressStyle,
    },
    ref,
  ) => {
    const [isVisible, setIsVisible] = useState(false);
    const [progress, setProgress] = useState(0);
    const [_isTransitioning, setIsTransitioning] = useState(false);
    const animationRef = useRef<number | null>(null);
    const startTimeRef = useRef<number | null>(null);

    const getEasingFunction = (easingType: TransitionEasing) => {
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
            Math.pow(2, -10 * t) *
              Math.sin(((t - 0.075) * (2 * Math.PI)) / 0.3) +
            1
          );
        },
        smooth: (t: number) => {
          return t * t * (3 - 2 * t);
        },
      };
      return easingFunctions[easingType];
    };

    const animate = useCallback(
      (timestamp: number) => {
        if (!startTimeRef.current) {
          startTimeRef.current = timestamp;
        }

        const elapsed = timestamp - startTimeRef.current;
        const easingFunction = getEasingFunction(easing);

        let currentProgress = Math.min(elapsed / duration, 1);
        currentProgress = easingFunction(currentProgress);

        setProgress(currentProgress);
        setIsVisible(currentProgress > 0.1);

        if (currentProgress < 1) {
          animationRef.current = requestAnimationFrame((t) => animate(t));
        } else {
          setIsTransitioning(false);
          setProgress(1);
          onComplete?.();
        }
      },
      [duration, easing, onComplete],
    );

    const startTransition = useCallback(() => {
      setIsTransitioning(true);
      setProgress(0);
      onStart?.();

      startTimeRef.current = null;
      animationRef.current = requestAnimationFrame(animate);
    }, [animate, onStart]);

    useEffect(() => {
      if (autoStart) {
        const timer = setTimeout(() => {
          startTransition();
        }, delay);

        return () => clearTimeout(timer);
      }
    }, [autoStart, delay, startTransition]);

    useEffect(() => {
      return () => {
        if (animationRef.current) {
          cancelAnimationFrame(animationRef.current);
        }
      };
    }, []);

    const getTransitionStyles = () => {
      switch (type) {
        case "fade":
          return {
            opacity: isVisible ? 1 : 0,
            transform: "none",
          };

        case "slide":
          return {
            opacity: isVisible ? 1 : 0,
            transform: `translateX(${(1 - progress) * 100}%)`,
          };

        case "slide-up":
          return {
            opacity: isVisible ? 1 : 0,
            transform: `translateY(${(1 - progress) * 100}%)`,
          };

        case "slide-down":
          return {
            opacity: isVisible ? 1 : 0,
            transform: `translateY(-${(1 - progress) * 100}%)`,
          };

        case "slide-left":
          return {
            opacity: isVisible ? 1 : 0,
            transform: `translateX(-${(1 - progress) * 100}%)`,
          };

        case "slide-right":
          return {
            opacity: isVisible ? 1 : 0,
            transform: `translateX(${(1 - progress) * 100}%)`,
          };

        case "scale":
          return {
            opacity: isVisible ? 1 : 0,
            transform: `scale(${0.8 + progress * 0.2})`,
          };

        case "flip":
          return {
            opacity: isVisible ? 1 : 0,
            transform: `perspective(1000px) rotateY(${(1 - progress) * 90}deg)`,
          };

        case "morph":
          return {
            opacity: isVisible ? 1 : 0,
            transform: `scale(${0.9 + progress * 0.1}) rotate(${(1 - progress) * 5}deg)`,
          };

        case "cube":
          return {
            opacity: isVisible ? 1 : 0,
            transform: `perspective(1000px) rotateX(${(1 - progress) * 90}deg) rotateY(${(1 - progress) * 45}deg)`,
          };

        case "zoom":
          return {
            opacity: isVisible ? 1 : 0,
            transform: `scale(${0.5 + progress * 0.5})`,
          };

        default:
          return {
            opacity: isVisible ? 1 : 0,
            transform: "none",
          };
      }
    };

    const transitionStyles = getTransitionStyles();
    const { resources, ...host } = useInlineWebDotStyle(
      {
        ...transitionStyles,
        transitionProperty: "all",
        transitionDelay: "0s",
        transitionDuration: `${duration}ms`,
        transitionTimingFunction:
          easing === "smooth"
            ? "cubic-bezier(0.4, 0, 0.2, 1)"
            : easing === "bounce"
              ? "cubic-bezier(0.68, -0.55, 0.265, 1.55)"
              : easing === "elastic"
                ? "cubic-bezier(0.175, 0.885, 0.32, 1.275)"
                : easing,
      },
      dotProp,
      className,
      style,
    );

    const content = useContentTransition(host.style, style, ref);

    return (
      <div style={{ position: "relative" }}>
        {resources}
        {showProgress && (
          <div
            style={mergeStyles(
              {
                position: "fixed",
                ...resolveDot("top-4"),
                ...resolveDot("right-4"),
                zIndex: 50,
                backgroundColor: "var(--color-background)",
                ...resolveDot("rounded-lg"),
                ...resolveDot("px-3 py-2"),
                boxShadow: "0 10px 15px -3px rgba(0,0,0,0.1)",
                border: "1px solid var(--color-border)",
              },
              resolveDot(progressDot),
              progressStyle,
            )}
          >
            <div
              style={{
                fontSize: "0.875rem",
                fontWeight: 500,
                color: "var(--color-foreground)",
              }}
            >
              Progress: {Math.round(progress * 100)}%
            </div>
            <div
              style={{
                width: "6rem",
                height: "0.5rem",
                backgroundColor: "var(--color-muted)",
                borderRadius: "9999px",
                ...resolveDot("mt-2"),
              }}
            >
              <div
                style={{
                  height: "100%",
                  backgroundColor: "var(--color-primary)",
                  borderRadius: "9999px",
                  transition: "width 100ms",
                  width: `${progress * 100}%`,
                }}
              />
            </div>
          </div>
        )}

        <div className={host.className} {...content}>
          {children}
        </div>
      </div>
    );
  },
);

AdvancedPageTransition.displayName = "AdvancedPageTransition";

// 편의 컴포넌트들
export const FadePageTransition = React.forwardRef<
  HTMLDivElement,
  Omit<AdvancedPageTransitionProps, "type">
>((props, ref) => <AdvancedPageTransition ref={ref} type="fade" {...props} />);

export const SlidePageTransition = React.forwardRef<
  HTMLDivElement,
  Omit<AdvancedPageTransitionProps, "type">
>((props, ref) => <AdvancedPageTransition ref={ref} type="slide" {...props} />);

export const ScalePageTransition = React.forwardRef<
  HTMLDivElement,
  Omit<AdvancedPageTransitionProps, "type">
>((props, ref) => <AdvancedPageTransition ref={ref} type="scale" {...props} />);

export const FlipPageTransition = React.forwardRef<
  HTMLDivElement,
  Omit<AdvancedPageTransitionProps, "type">
>((props, ref) => <AdvancedPageTransition ref={ref} type="flip" {...props} />);

export const MorphPageTransition = React.forwardRef<
  HTMLDivElement,
  Omit<AdvancedPageTransitionProps, "type">
>((props, ref) => <AdvancedPageTransition ref={ref} type="morph" {...props} />);

export const CubePageTransition = React.forwardRef<
  HTMLDivElement,
  Omit<AdvancedPageTransitionProps, "type">
>((props, ref) => <AdvancedPageTransition ref={ref} type="cube" {...props} />);

export const ZoomPageTransition = React.forwardRef<
  HTMLDivElement,
  Omit<AdvancedPageTransitionProps, "type">
>((props, ref) => <AdvancedPageTransition ref={ref} type="zoom" {...props} />);

// displayName 설정
FadePageTransition.displayName = "FadePageTransition";
SlidePageTransition.displayName = "SlidePageTransition";
ScalePageTransition.displayName = "ScalePageTransition";
FlipPageTransition.displayName = "FlipPageTransition";
MorphPageTransition.displayName = "MorphPageTransition";
CubePageTransition.displayName = "CubePageTransition";
ZoomPageTransition.displayName = "ZoomPageTransition";
