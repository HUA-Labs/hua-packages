"use client";

import React, {
  useRef,
  useEffect,
  useLayoutEffect,
  useState,
  useMemo,
  useCallback,
} from "react";
import { mergeStyles, resolveDot } from "../../hooks/useDotMap";

/**
 * Marquee 컴포넌트의 props / Marquee component props
 * @property {"left" | "right" | "up" | "down"} [direction="left"] - 이동 방향 / Movement direction
 * @property {number} [speed=50] - 속도 (px/s) / Speed in pixels per second
 * @property {boolean} [pauseOnHover=true] - 호버시 일시정지 / Pause on hover
 * @property {boolean} [pauseOnClick=false] - 클릭시 일시정지 / Pause on click
 * @property {number} [gap=16] - 아이템 간격 (px) / Gap between items in pixels
 * @property {boolean} [gradient=true] - 양쪽 페이드 그라디언트 / Fade gradient on edges
 * @property {string} [gradientColor="var(--color-background)"] - 그라디언트 색상 / Gradient color
 * @property {number} [gradientWidth=100] - 그라디언트 너비 (px) / Gradient width in pixels
 */
export interface MarqueeProps extends React.HTMLAttributes<HTMLDivElement> {
  direction?: "left" | "right" | "up" | "down";
  speed?: number;
  pauseOnHover?: boolean;
  pauseOnClick?: boolean;
  gap?: number;
  gradient?: boolean;
  gradientColor?: string;
  gradientWidth?: number;
  dot?: string;
  style?: React.CSSProperties;
}

/**
 * Marquee 컴포넌트 / Marquee component
 *
 * 무한 스크롤 애니메이션을 제공하는 컴포넌트입니다.
 * 로고, 텍스트, 이미지 등을 자동으로 흐르게 표시합니다.
 *
 * Component that provides infinite scroll animation.
 * Displays logos, text, images, etc. with automatic scrolling.
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * <Marquee>
 *   <span>Item 1</span>
 *   <span>Item 2</span>
 *   <span>Item 3</span>
 * </Marquee>
 *
 * @example
 * // 로고 캐러셀 / Logo carousel
 * <Marquee speed={30} pauseOnHover gradient>
 *   {logos.map(logo => <img key={logo.id} src={logo.src} />)}
 * </Marquee>
 */
// Clone descendants can be rendered by custom components, so inspect the actual
// DOM rather than only cloning direct React children. Originals are untouched.
const CLONE_FOCUSABLE = [
  "a[href]",
  "area[href]",
  "button",
  "input",
  "select",
  "textarea",
  "iframe",
  "object",
  "embed",
  "summary",
  "audio[controls]",
  "video[controls]",
  "[contenteditable]",
  "[tabindex]",
].join(",");

const Marquee = React.forwardRef<HTMLDivElement, MarqueeProps>(
  (
    {
      children,
      dot: dotProp,
      direction = "left",
      speed = 50,
      pauseOnHover = true,
      pauseOnClick = false,
      gap = 16,
      gradient = true,
      gradientColor = "var(--color-background)",
      gradientWidth = 100,
      style,
      onMouseEnter,
      onMouseLeave,
      onClick,
      onMouseDownCapture,
      onFocusCapture,
      onBlurCapture,
      ...props
    },
    ref,
  ) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const cloneRef = useRef<HTMLDivElement>(null);
    const [cloneReady, setCloneReady] = useState(false);
    const [contentWidth, setContentWidth] = useState(0);
    const [contentHeight, setContentHeight] = useState(0);
    const [isHovered, setIsHovered] = useState(false);
    const [clickPaused, setClickPaused] = useState(false);
    const [pointerDown, setPointerDown] = useState(false);
    const pointerDownRef = useRef(false);
    const releaseTimerRef = useRef<number | undefined>(undefined);
    const [focusOffset, setFocusOffset] = useState<{
      x: number;
      y: number;
    } | null>(null);
    const focusOffsetRef = useRef(focusOffset);

    const isHorizontal = direction === "left" || direction === "right";
    const isReverse = direction === "right" || direction === "down";

    // Keep the animation's phase. A separate translation exposes the actual
    // original focus target without seeking/restarting the moving strip.
    const revealFocusedTarget = useCallback(() => {
      if (pointerDownRef.current) return;
      const track = containerRef.current;
      const viewport = track?.parentElement;
      const original = track?.firstElementChild;
      const target = document.activeElement;
      if (!viewport || !original || !(target instanceof HTMLElement)) return;
      if (!original.contains(target)) return;
      const bounds = viewport.getBoundingClientRect();
      const rect = target.getBoundingClientRect();
      const start = isHorizontal
        ? bounds.left + viewport.clientLeft
        : bounds.top + viewport.clientTop;
      const size = isHorizontal ? viewport.clientWidth : viewport.clientHeight;
      if (size <= 0) return;
      const targetStart = isHorizontal ? rect.left : rect.top;
      const targetEnd = isHorizontal ? rect.right : rect.bottom;
      const targetSize = isHorizontal ? rect.width : rect.height;
      const delta =
        targetSize > size || targetStart < start
          ? start - targetStart
          : targetEnd > start + size
            ? start + size - targetEnd
            : 0;
      const previous = focusOffsetRef.current ?? { x: 0, y: 0 };
      const next = {
        x: isHorizontal ? previous.x + delta : 0,
        y: isHorizontal ? 0 : previous.y + delta,
      };
      if (
        focusOffsetRef.current === null ||
        Math.abs(next.x - previous.x) > 0.01 ||
        Math.abs(next.y - previous.y) > 0.01
      ) {
        focusOffsetRef.current = next;
        setFocusOffset(next);
      }
    }, [isHorizontal]);

    useLayoutEffect(() => {
      if (focusOffsetRef.current !== null) revealFocusedTarget();
    });

    // Mouse focus may land on a partially clipped but visible link. Freeze its
    // hit target through native click before exposing the focused original.
    useEffect(() => {
      const release = () => {
        if (!pointerDownRef.current) return;
        window.clearTimeout(releaseTimerRef.current);
        releaseTimerRef.current = window.setTimeout(() => {
          releaseTimerRef.current = undefined;
          pointerDownRef.current = false;
          setPointerDown(false);
        }, 0);
      };
      // Observe termination before caller propagation decisions. The timer
      // still holds the target through native click. Keep this subscription
      // across axis changes; the next layout pass reveals current focus.
      window.addEventListener("mouseup", release, true);
      window.addEventListener("blur", release);
      return () => {
        window.removeEventListener("mouseup", release, true);
        window.removeEventListener("blur", release);
        window.clearTimeout(releaseTimerRef.current);
      };
    }, []);

    // Measure content size
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const firstChild = container.firstElementChild as HTMLElement;
      if (!firstChild) return;

      const updateSize = () => {
        if (isHorizontal) {
          setContentWidth(firstChild.offsetWidth);
        } else {
          setContentHeight(firstChild.offsetHeight);
        }
        revealFocusedTarget();
      };

      updateSize();

      const resizeObserver = new ResizeObserver(updateSize);
      resizeObserver.observe(firstChild);
      if (container.parentElement)
        resizeObserver.observe(container.parentElement);

      return () => resizeObserver.disconnect();
    }, [isHorizontal, children, revealFocusedTarget]);

    // SSR/prehydration clones stay inert. Once every native Tab stop is
    // suppressed, allow pointer activation (e.g. LogoCloud's native links).
    useEffect(() => {
      const clone = cloneRef.current;
      if (!clone) return;
      const suppressTabStops = () => {
        for (const element of clone.querySelectorAll<HTMLElement>(
          CLONE_FOCUSABLE,
        )) {
          if (element.getAttribute("tabindex") !== "-1") {
            element.setAttribute("tabindex", "-1");
          }
        }
      };
      suppressTabStops();
      const observer = new MutationObserver(suppressTabStops);
      observer.observe(clone, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ["tabindex", "href", "controls", "contenteditable"],
      });
      setCloneReady(true);
      return () => observer.disconnect();
    }, []);

    // Calculate animation duration
    const contentSize = isHorizontal ? contentWidth : contentHeight;
    const duration = contentSize > 0 ? (contentSize + gap) / speed : 0;

    // Pick animation name based on direction/pause state
    const animationName = isHorizontal
      ? isReverse
        ? "marquee-right"
        : "marquee-left"
      : isReverse
        ? "marquee-down"
        : "marquee-up";
    const isPaused =
      focusOffset !== null ||
      pointerDown ||
      (pauseOnHover && isHovered) ||
      (pauseOnClick && clickPaused);

    // Container outer style
    const outerStyle = useMemo<React.CSSProperties>(() => {
      const base: React.CSSProperties = {
        position: "relative",
        overflow: "hidden",
      };
      return mergeStyles(base, resolveDot(dotProp), style);
    }, [dotProp, style]);

    // Inner track style (flex row or col + animation inline)
    const trackStyle = useMemo<React.CSSProperties>(() => {
      return {
        display: "flex",
        flexDirection: isHorizontal ? "row" : "column",
        width: isHorizontal ? "max-content" : undefined,
        ["--marquee-duration" as string]: `${duration}s`,
        ["--marquee-gap" as string]: `${gap}px`,
        // Updating a shorthand would clear an unchanged React longhand such
        // as animationPlayState during live direction/duration changes.
        animationName,
        animationDuration: `${duration}s`,
        animationTimingFunction: "linear",
        animationIterationCount: "infinite",
        animationPlayState: isPaused ? "paused" : "running",
        translate: focusOffset
          ? `${focusOffset.x}px ${focusOffset.y}px`
          : undefined,
      } as React.CSSProperties;
    }, [isHorizontal, duration, gap, animationName, isPaused, focusOffset]);

    // Shared item strip style
    const stripStyle = useMemo<React.CSSProperties>(
      () => ({
        display: "flex",
        flexShrink: 0,
        flexDirection: isHorizontal ? "row" : "column",
        gap,
      }),
      [isHorizontal, gap],
    );

    // Second strip style (offset margin for seamless loop)
    const stripStyle2 = useMemo<React.CSSProperties>(
      () => ({
        ...stripStyle,
        ...(isHorizontal ? { marginLeft: gap } : { marginTop: gap }),
      }),
      [stripStyle, isHorizontal, gap],
    );

    return (
      <div
        ref={ref}
        style={outerStyle}
        onMouseEnter={(e) => {
          setIsHovered(true);
          onMouseEnter?.(e);
        }}
        onMouseLeave={(e) => {
          setIsHovered(false);
          onMouseLeave?.(e);
        }}
        onClick={(e) => {
          if (pauseOnClick) setClickPaused((paused) => !paused);
          onClick?.(e);
        }}
        onMouseDownCapture={(event) => {
          window.clearTimeout(releaseTimerRef.current);
          pointerDownRef.current = true;
          setPointerDown(true);
          onMouseDownCapture?.(event);
        }}
        onFocusCapture={(event) => {
          const original = containerRef.current?.firstElementChild;
          if (original?.contains(event.target)) {
            if (focusOffsetRef.current === null) {
              const offset = { x: 0, y: 0 };
              focusOffsetRef.current = offset;
              setFocusOffset(offset);
            }
            revealFocusedTarget();
          }
          onFocusCapture?.(event);
        }}
        onBlurCapture={(event) => {
          const original = containerRef.current?.firstElementChild;
          if (
            original?.contains(event.target) &&
            !(
              event.relatedTarget instanceof Node &&
              original.contains(event.relatedTarget)
            )
          ) {
            focusOffsetRef.current = null;
            setFocusOffset(null);
          }
          onBlurCapture?.(event);
        }}
        {...props}
      >
        <div ref={containerRef} style={trackStyle}>
          {/* Original content */}
          <div style={stripStyle}>{children}</div>
          {/* Duplicated content for seamless loop */}
          <div
            ref={cloneRef}
            style={stripStyle2}
            aria-hidden="true"
            inert={!cloneReady}
            onMouseDownCapture={(event) => {
              // Preserve native click/href while avoiding mouse focus in an
              // aria-hidden subtree. Touch/AT behavior needs separate evidence.
              event.preventDefault();
            }}
            onFocusCapture={(event) => {
              // tabindex=-1 still permits explicit focus(); never retain that
              // hidden focus or deliver its duplicate bubbling focus event.
              event.stopPropagation();
              event.target.blur();
            }}
          >
            {children}
          </div>
        </div>

        {/* Gradient overlays as DOM elements (replaces ::before/::after) */}
        {gradient && (
          <>
            <div
              aria-hidden="true"
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: 0,
                width: gradientWidth,
                zIndex: 10,
                pointerEvents: "none",
                background: `linear-gradient(to right, ${gradientColor}, transparent)`,
              }}
            />
            <div
              aria-hidden="true"
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                right: 0,
                width: gradientWidth,
                zIndex: 10,
                pointerEvents: "none",
                background: `linear-gradient(to left, ${gradientColor}, transparent)`,
              }}
            />
          </>
        )}

        {/* CSS keyframe definitions for marquee animations */}
        <style
          dangerouslySetInnerHTML={{
            __html: `
          @keyframes marquee-left {
            from { transform: translateX(0); }
            to { transform: translateX(calc(-50% - var(--marquee-gap) / 2)); }
          }
          @keyframes marquee-right {
            from { transform: translateX(calc(-50% - var(--marquee-gap) / 2)); }
            to { transform: translateX(0); }
          }
          @keyframes marquee-up {
            from { transform: translateY(0); }
            to { transform: translateY(calc(-50% - var(--marquee-gap) / 2)); }
          }
          @keyframes marquee-down {
            from { transform: translateY(calc(-50% - var(--marquee-gap) / 2)); }
            to { transform: translateY(0); }
          }
        `,
          }}
        />
      </div>
    );
  },
);

Marquee.displayName = "Marquee";

export { Marquee };
