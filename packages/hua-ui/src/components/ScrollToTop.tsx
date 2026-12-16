"use client";

import React from "react";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { Icon } from "./Icon";
import { IconName } from "../lib/icons";
import { useScrollToggle } from "../hooks/useScrollToggle";

/**
 * ScrollToTop 컴포넌트의 props / ScrollToTop component props
 * @typedef {Object} ScrollToTopProps
 * @property {number} [threshold=400] - 표시 임계값 (px, 이 값 초과 스크롤 시 표시) / Display threshold (px, shows when scrolled beyond this value)
 * @property {boolean} [smooth=true] - 부드러운 스크롤 여부 / Smooth scroll
 * @property {IconName} [icon='arrowUp'] - 아이콘 이름 / Icon name
 * @property {"sm" | "md" | "lg"} [size="md"] - 버튼 크기 / Button size
 * @property {"default" | "primary" | "secondary" | "outline" | "ghost"} [variant="default"] - 버튼 스타일 변형 / Button style variant
 * @property {boolean} [showOnMount=false] - 마운트 시 즉시 표시 여부 / Show immediately on mount
 * @property {string} [className] - External CSS classes on the button
 * @extends {React.HTMLAttributes<HTMLButtonElement>}
 */
export interface ScrollToTopProps extends React.HTMLAttributes<HTMLButtonElement> {
  threshold?: number;
  smooth?: boolean;
  icon?: IconName;
  /** Decorative Icon size in pixels; defaults to 20 independently of button size and IconProvider.size. */
  iconSize?: number;
  size?: "sm" | "md" | "lg";
  variant?: "default" | "primary" | "secondary" | "outline" | "ghost";
  showOnMount?: boolean;
  /** Reports the first measured scrollY > threshold and subsequent changes, independent of suppression. */
  onThresholdChange?: (passed: boolean) => void;
  /** Temporarily hide and disable the button without removing its layout box. */
  suppressed?: boolean;
  disabled?: boolean;
  /** dot 유틸리티 스트링 (인라인 스타일로 변환) / dot utility string (converted to inline style) */
  dot?: string;
}

/**
 * ScrollToTop 컴포넌트 / ScrollToTop component
 *
 * 페이지 상단으로 스크롤하는 버튼 컴포넌트입니다.
 * 지정된 임계값을 넘겨 스크롤하면 자동으로 표시됩니다.
 *
 * Button component that scrolls to top of page.
 * Automatically appears when scrolled beyond specified threshold.
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * <ScrollToTop />
 *
 * @example
 * // 커스텀 설정 / Custom settings
 * <ScrollToTop
 *   threshold={500}
 *   variant="primary"
 *   size="lg"
 *   icon="arrowUp"
 * />
 *
 * @param {ScrollToTopProps} props - ScrollToTop 컴포넌트의 props / ScrollToTop component props
 * @returns {JSX.Element} ScrollToTop 컴포넌트 / ScrollToTop component
 */
const ScrollToTop = ({
  threshold = 400,
  smooth = true,
  icon = "arrowUp",
  iconSize = 20,
  size = "md",
  variant = "default",
  showOnMount = false,
  onThresholdChange,
  suppressed = false,
  dot: dotProp,
  style: styleProp,
  onClick,
  ...props
}: ScrollToTopProps) => {
  const { isVisible, scrollToTop, thresholdPassed } = useScrollToggle({
    threshold,
    showOnMount,
    smooth,
  });

  const button = React.useRef<HTMLButtonElement>(null);
  const reported = React.useRef<boolean | undefined>(undefined);
  React.useEffect(() => {
    if (!onThresholdChange) {
      reported.current = undefined;
    } else if (
      thresholdPassed !== undefined &&
      reported.current !== thresholdPassed
    ) {
      reported.current = thresholdPassed;
      onThresholdChange(thresholdPassed);
    }
  }, [thresholdPassed, onThresholdChange]);

  const available = isVisible && !suppressed;
  React.useEffect(() => {
    if (!available && button.current === document.activeElement)
      button.current?.blur();
  }, [available]);

  const sizeClasses = {
    sm: "w-8 h-8 sm:w-10 sm:h-10",
    md: "w-10 h-10 sm:w-12 sm:h-12",
    lg: "w-12 h-12 sm:w-14 sm:h-14",
  };

  const variantClasses = {
    default:
      "bg-white/20 backdrop-blur-md border border-white/30 text-white hover:bg-white/30 dark:bg-muted/20 dark:border-border/50 dark:text-foreground dark:hover:bg-muted/30",
    primary:
      "bg-primary/70 backdrop-blur-md border border-primary/40 text-white hover:bg-primary/80 transition-all duration-300 dark:bg-primary/70 dark:border-primary/40 dark:hover:bg-primary/80",
    secondary:
      "bg-muted/80 backdrop-blur-md border border-border text-foreground hover:bg-muted/90 dark:bg-muted/50 dark:border-border dark:text-foreground dark:hover:bg-muted/60",
    outline:
      "border border-white/40 bg-white/15 backdrop-blur-md text-white hover:bg-white/25 dark:border-border/50 dark:bg-muted/15 dark:text-foreground dark:hover:bg-muted/25",
    ghost:
      "bg-transparent hover:bg-white/15 backdrop-blur-md text-white dark:text-foreground dark:hover:bg-muted/25",
  };

  const visibilityClasses = isVisible
    ? "opacity-100 translate-y-0 pointer-events-auto"
    : "opacity-0 translate-y-4 pointer-events-none";

  const baseClasses = [
    "fixed rounded-full transition-all duration-500 ease-in-out",
    "flex items-center justify-center",
    "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-offset-1 focus-visible:ring-ring/50",
    "transform hover:scale-105 active:scale-95",
    visibilityClasses,
    sizeClasses[size],
    variantClasses[variant],
  ].join(" ");

  return (
    <button
      ref={button}
      type="button"
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) scrollToTop();
      }}
      style={mergeStyles(
        resolveDot(baseClasses),
        resolveDot(dotProp),
        styleProp,
        // Suppression must leave the same rect for app-owned overlap checks.
        suppressed
          ? {
              visibility: "hidden",
              pointerEvents: "none",
              transitionProperty: "none",
            }
          : undefined,
      )}
      aria-label="Scroll to top"
      {...props}
      disabled={!available || props.disabled}
      aria-hidden={!available || props["aria-hidden"]}
      tabIndex={available ? props.tabIndex : -1}
    >
      <Icon name={icon} size={iconSize} aria-hidden />
    </button>
  );
};

export { ScrollToTop };
