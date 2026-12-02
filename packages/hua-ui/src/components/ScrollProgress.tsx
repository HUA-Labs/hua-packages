"use client";

import React, { useState, useEffect } from "react";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";

/**
 * ScrollProgress 컴포넌트의 props / ScrollProgress component props
 * @typedef {Object} ScrollProgressProps
 * @property {string} [className] - External CSS classes on the progressbar
 * @property {number} [height=2] - 진행률 바 높이 (px) / Progress bar height (px)
 * @property {'default' | 'primary' | 'secondary' | 'gradient'} [color='gradient'] - 진행률 바 색상 / Progress bar color
 * @property {'top' | 'bottom'} [position='top'] - 표시 위치 / Display position
 * @property {boolean} [animated=true] - 애니메이션 활성화 여부 / Enable animation
 * @property {boolean} [showPercentage=false] - 퍼센트 표시 여부 / Show percentage
 */
export interface ScrollProgressProps {
  /** Accessible name for the measured page scroll progress. */
  "aria-label"?: string;
  "aria-labelledby"?: string;
  className?: string;
  height?: number;
  color?: "default" | "primary" | "secondary" | "gradient";
  position?: "top" | "bottom";
  animated?: boolean;
  showPercentage?: boolean;
  /** dot 유틸리티 스트링 (인라인 스타일로 변환) / dot utility string (converted to inline style) */
  dot?: string;
  style?: React.CSSProperties;
}

/**
 * ScrollProgress 컴포넌트 / ScrollProgress component
 *
 * 페이지 스크롤 진행률을 표시하는 컴포넌트입니다.
 * 페이지 상단 또는 하단에 고정되어 표시됩니다.
 *
 * Component that displays page scroll progress.
 * Fixed at top or bottom of the page.
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * <ScrollProgress />
 *
 * @example
 * // 하단에 표시, 퍼센트 포함 / Display at bottom with percentage
 * <ScrollProgress
 *   position="bottom"
 *   color="primary"
 *   showPercentage
 *   height={4}
 * />
 *
 * @param {ScrollProgressProps} props - ScrollProgress 컴포넌트의 props / ScrollProgress component props
 * @param {React.Ref<HTMLDivElement>} ref - div 요소 ref / div element ref
 * @returns {JSX.Element} ScrollProgress 컴포넌트 / ScrollProgress component
 */
const ScrollProgress = React.forwardRef<HTMLDivElement, ScrollProgressProps>(
  (
    {
      height = 2,
      color = "gradient",
      position = "top",
      animated = true,
      showPercentage = false,
      dot: dotProp,
      style,
      "aria-label": ariaLabel = "Page scroll progress",
      "aria-labelledby": ariaLabelledBy,
      ...props
    },
    ref,
  ) => {
    const [progress, setProgress] = useState(0);

    useEffect(() => {
      const updateProgress = () => {
        const scrollTop = window.scrollY;
        const docHeight =
          document.documentElement.scrollHeight - window.innerHeight;
        const currentProgress =
          docHeight > 0
            ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100))
            : 0;
        setProgress(currentProgress);
      };

      // 초기 실행
      updateProgress();

      window.addEventListener("scroll", updateProgress, { passive: true });
      window.addEventListener("resize", updateProgress, { passive: true });
      // Content can change the denominator without a window resize or scroll.
      const observer =
        typeof ResizeObserver === "undefined"
          ? undefined
          : new ResizeObserver(updateProgress);
      observer?.observe(document.documentElement);
      if (document.body) observer?.observe(document.body);

      return () => {
        window.removeEventListener("scroll", updateProgress);
        window.removeEventListener("resize", updateProgress);
        observer?.disconnect();
      };
    }, []);

    // 색상 옵션 (Teal 브랜드 기반)
    const progressColors: Record<string, string> = {
      default: "bg-foreground",
      primary: "bg-primary",
      secondary: "bg-muted-foreground",
      gradient: "bg-gradient-to-r from-teal-600 via-cyan-500 to-teal-600",
    };

    const positionClasses = {
      top: "top-0 left-0 right-0",
      bottom: "bottom-0 left-0 right-0",
    };

    return (
      <div
        ref={ref}
        style={mergeStyles(
          resolveDot("fixed z-50"),
          resolveDot(positionClasses[position]),
          { height: `${height}px` },
          resolveDot(dotProp),
          style,
        )}
        {...props}
        role="progressbar"
        aria-label={ariaLabelledBy ? undefined : ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
      >
        {/* 배경 바 */}
        <div
          style={resolveDot("absolute inset-0 w-full h-full bg-border/30")}
        />

        {/* 진행률 바 - absolute로 배경 위에 표시 */}
        <div
          style={mergeStyles(
            resolveDot("absolute top-0 left-0 h-full origin-left"),
            animated
              ? resolveDot("transition-all duration-100 ease-out")
              : undefined,
            resolveDot(progressColors[color] || progressColors.gradient),
            { width: `${progress}%`, transformOrigin: "left" },
          )}
        />

        {/* 퍼센트 표시 (선택사항) */}
        {showPercentage && (
          <div
            style={resolveDot(
              "absolute top-2 right-2 text-xs text-muted-foreground bg-card px-2 py-1 rounded border border-border",
            )}
          >
            {Math.round(progress)}%
          </div>
        )}
      </div>
    );
  },
);

ScrollProgress.displayName = "ScrollProgress";

export { ScrollProgress };
