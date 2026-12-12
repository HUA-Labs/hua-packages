"use client";

import React from "react";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { joinWebClassNames } from "../lib/web-classname";
import {
  LoadingMotionStyles,
  LOADING_SPIN,
  LOADING_PULSE,
  LOADING_DOTS,
  LOADING_BARS,
  LOADING_RIPPLE,
} from "../lib/loading-motion";

type SpinnerSvgProps = React.SVGProps<SVGSVGElement>;

type SpinnerMotion = "spin" | "pulse" | "none" | { animation: string };

const assetColors = {
  default: "inherit",
  primary: "var(--color-primary, currentColor)",
  secondary: "var(--color-muted-foreground, currentColor)",
  success: "var(--color-success, #16a34a)",
  warning: "var(--color-warning, #ca8a04)",
  error: "var(--color-destructive, #dc2626)",
  glass: "white",
};

function indicatorAnimation(motion: SpinnerMotion) {
  switch (motion) {
    case "spin":
      return LOADING_SPIN;
    case "pulse":
      return LOADING_PULSE;
    case "none":
      return "none";
    default:
      return motion.animation;
  }
}

/**
 * LoadingSpinner 컴포넌트의 props / LoadingSpinner component props
 * @typedef {Object} LoadingSpinnerProps
 * @property {"sm" | "md" | "lg" | "xl"} [size="md"] - Spinner 크기 / Spinner size
 * @property {"default" | "dots" | "bars" | "ring" | "ripple"} [variant="default"] - Spinner 애니메이션 타입 / Spinner animation type
 * @property {string} [text] - Spinner 아래 표시할 텍스트 / Text to display below spinner
 * @property {"default" | "primary" | "secondary" | "success" | "warning" | "error" | "glass"} [color="default"] - Spinner 색상 / Spinner color
 * @property {string} [dot] - dot 유틸리티 스트링 (인라인 스타일로 변환) / dot utility string (converted to inline style)
 * @property {React.CSSProperties} [style] - 추가 인라인 스타일 / Additional inline style
 */
export interface LoadingSpinnerProps {
  size?: "sm" | "md" | "lg" | "xl";
  variant?: "default" | "dots" | "bars" | "ring" | "ripple";
  /** Trusted static SVG element or component. Replaces the variant artwork. */
  asset?:
    | React.ReactElement<SpinnerSvgProps>
    | React.ComponentType<SpinnerSvgProps>;
  /** Replaces the variant animation. SVG assets spin by default.
   * For custom motion, supply a CSS animation shorthand and define the keyframes in your app.
   */
  motion?: SpinnerMotion;
  /** Localized status name. Defaults to the visible text, then "Loading". */
  "aria-label"?: string;
  text?: string;
  color?:
    | "default"
    | "primary"
    | "secondary"
    | "success"
    | "warning"
    | "error"
    | "glass";
  /** Opaque Web class bytes applied to the outer wrapper. */
  className?: string;
  /** Remove only the outer wrapper flex and centering defaults. */
  unstyled?: boolean;
  /** dot 유틸리티 스트링 (인라인 스타일로 변환) / dot utility string (converted to inline style) */
  dot?: string;
  style?: React.CSSProperties;
}

/**
 * LoadingSpinner 컴포넌트 / LoadingSpinner component
 *
 * 로딩 상태를 표시하는 스피너 컴포넌트입니다.
 * 다양한 애니메이션 타입과 크기를 지원합니다.
 *
 * Spinner component that displays loading state.
 * Supports various animation types and sizes.
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * <LoadingSpinner />
 *
 * @example
 * // 텍스트와 함께 / With text
 * <LoadingSpinner
 *   text="로딩 중..."
 *   size="lg"
 *   color="primary"
 * />
 *
 * @example
 * // 다양한 애니메이션 / Various animations
 * <LoadingSpinner variant="dots" />
 * <LoadingSpinner variant="bars" color="success" />
 * <LoadingSpinner variant="ripple" size="xl" />
 *
 * @param {LoadingSpinnerProps} props - LoadingSpinner 컴포넌트의 props / LoadingSpinner component props
 * @returns {JSX.Element} LoadingSpinner 컴포넌트 / LoadingSpinner component
 */
export function LoadingSpinner({
  size = "md",
  variant = "default",
  asset,
  motion,
  "aria-label": ariaLabel,
  text,
  color = "default",
  className,
  unstyled = false,
  dot: dotProp,
  style,
}: LoadingSpinnerProps) {
  const sizeClasses = {
    sm: "w-6 h-6", // 24px - 더 넉넉한 크기
    md: "w-8 h-8", // 32px - 더 넉넉한 크기
    lg: "w-12 h-12", // 48px - 더 넉넉한 크기
    xl: "w-16 h-16", // 64px - 더 넉넉한 크기
  };

  // LoadingSpinner는 border 색상을 사용하므로 특화 색상 시스템 사용
  // 다크모드: track(배경)은 밝게, spinner(회전부)는 더 밝게 → 대비 확보
  const spinnerColors: Record<string, string> = {
    default:
      "border-muted-foreground/30 border-t-muted-foreground dark:border-muted-foreground/20 dark:border-t-muted-foreground/80",
    primary:
      "border-primary/30 border-t-primary dark:border-primary/20 dark:border-t-primary/80",
    secondary:
      "border-muted-foreground/30 border-t-muted-foreground dark:border-muted-foreground/20 dark:border-t-muted-foreground/80",
    success:
      "border-green-300 border-t-green-600 dark:border-green-500/50 dark:border-t-green-300",
    warning:
      "border-yellow-300 border-t-yellow-600 dark:border-yellow-500/50 dark:border-t-yellow-300",
    error:
      "border-red-300 border-t-red-600 dark:border-red-500/50 dark:border-t-red-300",
    glass:
      "border-white/50 border-t-white/90 dark:border-slate-400/60 dark:border-t-slate-100",
  };

  const borderSizeClass =
    size === "xl"
      ? "border-[3px]"
      : size === "lg"
        ? "border-[2.5px]"
        : "border-2";

  // An explicit motion owns the whole indicator, including multi-part variants.
  const variantAnimation = (animation: string) =>
    motion === undefined ? animation : undefined;

  const renderSpinner = () => {
    if (asset && typeof asset !== "string") {
      const svgProps = { width: "100%", height: "100%", focusable: false };
      return React.isValidElement<SpinnerSvgProps>(asset)
        ? React.cloneElement(asset, svgProps)
        : React.createElement(asset, svgProps);
    }

    switch (variant) {
      case "dots":
        // 순차 점멸 애니메이션 (... 형태)
        return (
          <>
            <div style={resolveDot("flex space-x-1 items-center")}>
              <div
                data-hua-loading-motion=""
                style={{
                  ...resolveDot("w-2 h-2 bg-current rounded-full"),
                  animation: variantAnimation(LOADING_DOTS),
                  animationDelay: "0ms",
                }}
              />
              <div
                data-hua-loading-motion=""
                style={{
                  ...resolveDot("w-2 h-2 bg-current rounded-full"),
                  animation: variantAnimation(LOADING_DOTS),
                  animationDelay: "200ms",
                }}
              />
              <div
                data-hua-loading-motion=""
                style={{
                  ...resolveDot("w-2 h-2 bg-current rounded-full"),
                  animation: variantAnimation(LOADING_DOTS),
                  animationDelay: "400ms",
                }}
              />
            </div>
          </>
        );
      case "bars":
        return (
          <>
            <div style={resolveDot("flex space-x-0.5 h-full items-center")}>
              <div
                data-hua-loading-motion=""
                style={{
                  ...resolveDot(
                    "w-1 h-full bg-current rounded-sm origin-bottom",
                  ),
                  animation: variantAnimation(LOADING_BARS),
                  animationDelay: "0ms",
                }}
              />
              <div
                data-hua-loading-motion=""
                style={{
                  ...resolveDot(
                    "w-1 h-full bg-current rounded-sm origin-bottom",
                  ),
                  animation: variantAnimation(LOADING_BARS),
                  animationDelay: "100ms",
                }}
              />
              <div
                data-hua-loading-motion=""
                style={{
                  ...resolveDot(
                    "w-1 h-full bg-current rounded-sm origin-bottom",
                  ),
                  animation: variantAnimation(LOADING_BARS),
                  animationDelay: "200ms",
                }}
              />
              <div
                data-hua-loading-motion=""
                style={{
                  ...resolveDot(
                    "w-1 h-full bg-current rounded-sm origin-bottom",
                  ),
                  animation: variantAnimation(LOADING_BARS),
                  animationDelay: "300ms",
                }}
              />
              <div
                data-hua-loading-motion=""
                style={{
                  ...resolveDot(
                    "w-1 h-full bg-current rounded-sm origin-bottom",
                  ),
                  animation: variantAnimation(LOADING_BARS),
                  animationDelay: "400ms",
                }}
              />
            </div>
          </>
        );
      case "ring":
        return (
          <div
            data-hua-loading-motion=""
            style={mergeStyles(
              resolveDot("w-full h-full rounded-full"),
              { animation: variantAnimation(LOADING_SPIN) },
              resolveDot(borderSizeClass),
              resolveDot(spinnerColors[color] || spinnerColors.default),
            )}
          />
        );
      case "ripple":
        return (
          <div style={resolveDot("relative w-full h-full")}>
            <div
              data-hua-loading-motion=""
              style={mergeStyles(
                { animation: variantAnimation(LOADING_RIPPLE) },
                resolveDot("absolute inset-0 rounded-full border-2"),
                resolveDot(spinnerColors[color] || spinnerColors.default),
              )}
            />
            <div
              style={mergeStyles(
                resolveDot("w-full h-full rounded-full border-2"),
                resolveDot(spinnerColors[color] || spinnerColors.default),
              )}
            />
          </div>
        );
      default:
        return (
          <div
            data-hua-loading-motion=""
            style={mergeStyles(
              resolveDot("w-full h-full rounded-full"),
              { animation: variantAnimation(LOADING_SPIN) },
              resolveDot(borderSizeClass),
              resolveDot(spinnerColors[color] || spinnerColors.default),
            )}
          />
        );
    }
  };

  const animation = motion ?? (asset ? "spin" : undefined);

  return (
    <div
      role="status"
      aria-label={ariaLabel || text || "Loading"}
      className={joinWebClassNames(className)}
      style={mergeStyles(
        unstyled
          ? undefined
          : resolveDot("flex flex-col items-center justify-center"),
        resolveDot(dotProp),
        style,
      )}
    >
      <div
        aria-hidden="true"
        data-hua-spinner-indicator=""
        style={mergeStyles(
          resolveDot(sizeClasses[size]),
          asset
            ? { color: assetColors[color] }
            : resolveDot("text-muted-foreground"),
          animation ? { animation: indicatorAnimation(animation) } : undefined,
        )}
      >
        <LoadingMotionStyles />
        {renderSpinner()}
      </div>
      {text && (
        <p style={resolveDot("mt-3 text-sm text-muted-foreground text-center")}>
          {text}
        </p>
      )}
    </div>
  );
}
