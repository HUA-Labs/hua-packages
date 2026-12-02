"use client";

import React, { useRef, useEffect, useState, useMemo } from "react";
import { mergeStyles, resolveDot } from "../../hooks/useDotMap";
import { composeRefs } from "../../lib/Slot";

export interface HorizontalScrollProps extends Omit<
  React.HTMLAttributes<HTMLDivElement>,
  "onProgress"
> {
  /** 가로 스크롤 컨텐츠 */
  children: React.ReactNode;
  /** 스크롤 높이 배율 (패널 수 × 이 값 = 총 스크롤 높이) @default 1 */
  heightMultiplier?: number;
  /** 스냅 여부 @default false */
  snap?: boolean;
  /** 진행률 콜백 */
  onProgress?: (progress: number) => void;
  /** dot 유틸리티 클래스 (outer wrapper에 적용) */
  dot?: string;
  style?: React.CSSProperties;
}

/**
 * HorizontalScroll - 세로 스크롤을 가로 스크롤로 변환
 *
 * sticky positioning + translateX로 구현.
 * 세로 스크롤 입력을 가로 이동으로 매핑합니다.
 */
const HorizontalScroll = React.forwardRef<
  HTMLDivElement,
  HorizontalScrollProps
>(
  (
    {
      children,
      heightMultiplier = 1,
      snap = false,
      onProgress,
      dot: dotProp,
      style,
      ...props
    },
    ref,
  ) => {
    const outerRef = useRef<HTMLDivElement>(null);
    const innerRef = useRef<HTMLDivElement>(null);
    const [scrollWidth, setScrollWidth] = useState(0);
    const [progress, setProgress] = useState(0);
    const lastProgressRef = useRef<number | undefined>(undefined);
    const mergedRef = useMemo(() => composeRefs(ref, outerRef), [ref]);

    const panelCount = React.Children.count(children);
    const totalHeight = `${panelCount * heightMultiplier * 100}vh`;

    const outerStyle = useMemo(
      () =>
        mergeStyles(
          { position: "relative", height: totalHeight } as React.CSSProperties,
          resolveDot(dotProp),
          style,
        ),
      [totalHeight, dotProp, style],
    );

    // Measure distance and progress together, including restored scroll and
    // geometry changes that do not produce a native scroll event.
    useEffect(() => {
      const outer = outerRef.current;
      const track = innerRef.current;
      const viewport = track?.parentElement;
      if (!outer || !track || !viewport) return;

      const measure = (fromScroll = false) => {
        const distance = Math.max(0, track.scrollWidth - viewport.clientWidth);
        const travel = outer.offsetHeight - window.innerHeight;
        const nextProgress =
          distance > 0 && travel > 0
            ? Math.max(
                0,
                Math.min(1, -outer.getBoundingClientRect().top / travel),
              )
            : 0;
        setScrollWidth(distance);
        setProgress(nextProgress);

        // Initial/layout updates notify on value change. Keep native per-scroll
        // notifications without creating callback→parent-render→measure loops.
        if (fromScroll || lastProgressRef.current !== nextProgress) {
          lastProgressRef.current = nextProgress;
          onProgress?.(nextProgress);
        }
      };
      const handleScroll = () => measure(true);
      const handleResize = () => measure();
      measure();

      const observer = new ResizeObserver(handleResize);
      observer.observe(outer);
      observer.observe(viewport);
      observer.observe(track);
      window.addEventListener("scroll", handleScroll, { passive: true });
      window.addEventListener("resize", handleResize, { passive: true });
      return () => {
        observer.disconnect();
        window.removeEventListener("scroll", handleScroll);
        window.removeEventListener("resize", handleResize);
      };
    }, [children, onProgress, outerStyle]);

    const stickyStyle: React.CSSProperties = {
      position: "sticky",
      top: 0,
      height: "100vh",
      overflow: "hidden",
    };

    const trackStyle: React.CSSProperties = {
      display: "flex",
      height: "100%",
      willChange: "transform",
      transform: `translateX(${-progress * scrollWidth}px)`,
      ...(snap ? { scrollSnapType: "x mandatory" } : {}),
    };

    const panelStyle: React.CSSProperties = {
      flexShrink: 0,
      width: "100vw",
      height: "100%",
      ...(snap ? { scrollSnapAlign: "start" } : {}),
    };

    return (
      <div ref={mergedRef} style={outerStyle} {...props}>
        <div style={stickyStyle}>
          <div ref={innerRef} style={trackStyle}>
            {React.Children.map(children, (child, i) => (
              <div key={i} style={panelStyle}>
                {child}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  },
);

HorizontalScroll.displayName = "HorizontalScroll";

export { HorizontalScroll };
