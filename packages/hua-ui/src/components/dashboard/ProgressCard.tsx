"use client";

import {
  cardBounds,
  CardValue,
  CardPlaceholder,
  secondaryInk,
} from "./card-content";

import React, { useMemo } from "react";
import { dot as dotFn } from "@hua-labs/dot";
import { mergeStyles, resolveDot } from "../../hooks/useDotMap";
import { Icon } from "../Icon";
import type { IconName } from "../../lib/icons";
import { cardColors, ink } from "./card-colors";
import type { Color } from "../../lib/types/common";
import { webRecipeStyle } from "../web-recipe-style";

const loadingStack = webRecipeStyle("dashboard-loading-stack", {
  display: "flex",
  flexDirection: "column",
  gap: "0.5rem",
});
const currentUnit = webRecipeStyle("dashboard-current-unit", {
  fontSize: "0.875rem",
  marginLeft: "0.25rem",
});
const totalUnit = webRecipeStyle("dashboard-total-unit", {
  marginLeft: "0.25rem",
});

const s = (input: string) => dotFn(input) as React.CSSProperties;

/**
 * ProgressCard 컴포넌트의 props / ProgressCard component props
 * @typedef {Object} ProgressCardProps
 * @property {string} title - 카드 제목 / Card title
 * @property {number} current - 현재 값 / Current value
 * @property {number} total - 전체 값 / Total value
 * @property {string} [unit] - 단위 / Unit
 * @property {string} [description] - 카드 설명 / Card description
 * @property {IconName | React.ReactNode} [icon] - 아이콘 / Icon
 * @property {"blue" | "purple" | "green" | "orange" | "red" | "indigo" | "pink" | "gray" | "cyan"} [color] - 카드 색상 / Card color
 * @property {"default" | "gradient" | "outline" | "elevated"} [variant="default"] - 카드 스타일 변형 / Card style variant
 * @property {boolean} [showPercentage] - 퍼센트 표시 여부 / Show percentage
 * @property {boolean} [showLabel] - 라벨 표시 여부 / Show label
 * @property {"sm" | "md" | "lg"} [size="md"] - 카드 크기 / Card size
 * @property {boolean} [loading] - 로딩 상태 / Loading state
 * @property {string} [dot] - dot 스타일 유틸리티 문자열 / dot utility string
 * @property {React.CSSProperties} [style] - 인라인 스타일 / Inline style
 */
export interface ProgressCardProps extends React.HTMLAttributes<HTMLDivElement> {
  title: string;
  current: number;
  total: number;
  unit?: string;
  description?: string;
  icon?: IconName | React.ReactNode;
  color?: Color;
  variant?: "default" | "gradient" | "outline" | "elevated";
  showPercentage?: boolean;
  showLabel?: boolean;
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  dot?: string;
  style?: React.CSSProperties;
}

// ---------------------------------------------------------------------------
// Size tokens — CSSProperties equivalents of the old Tailwind sizeStyles
// ---------------------------------------------------------------------------
type SizeTokens = {
  containerPadding: React.CSSProperties;
  iconBox: React.CSSProperties;
  iconInner: React.CSSProperties;
  titleSize: React.CSSProperties;
  valueSize: React.CSSProperties;
  progressHeight: number;
};

const SIZE_TOKENS: Record<"sm" | "md" | "lg", SizeTokens> = {
  sm: {
    containerPadding: { padding: "1rem" },
    iconBox: { width: "2rem", height: "2rem" },
    iconInner: { width: "1rem", height: "1rem" },
    titleSize: { fontSize: "0.875rem" },
    valueSize: { fontSize: "1.25rem" },
    progressHeight: 6,
  },
  md: {
    containerPadding: { padding: "1.5rem" },
    iconBox: { width: "3rem", height: "3rem" },
    iconInner: { width: "1.5rem", height: "1.5rem" },
    titleSize: { fontSize: "1rem" },
    valueSize: { fontSize: "1.5rem" },
    progressHeight: 8,
  },
  lg: {
    containerPadding: { padding: "2rem" },
    iconBox: { width: "4rem", height: "4rem" },
    iconInner: { width: "2rem", height: "2rem" },
    titleSize: { fontSize: "1.125rem" },
    valueSize: { fontSize: "1.875rem" },
    progressHeight: 12,
  },
};

/**
 * ProgressCard 컴포넌트 / ProgressCard component
 *
 * 진행률을 표시하는 카드 컴포넌트입니다.
 * 현재 값과 전체 값을 비교하여 진행률을 시각적으로 표시합니다.
 *
 * Card component that displays progress.
 * Compares current value with total value to visually display progress.
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * <ProgressCard
 *   title="목표 달성률"
 *   current={75}
 *   total={100}
 *   unit="%"
 *   description="이번 달 목표"
 * />
 *
 * @example
 * // 퍼센트 표시 / Show percentage
 * <ProgressCard
 *   title="판매 진행률"
 *   current={150}
 *   total={200}
 *   showPercentage
 *   color="green"
 *   variant="gradient"
 * />
 *
 * @param {ProgressCardProps} props - ProgressCard 컴포넌트의 props / ProgressCard component props
 * @param {React.Ref<HTMLDivElement>} ref - div 요소 ref / div element ref
 * @returns {JSX.Element} ProgressCard 컴포넌트 / ProgressCard component
 */
export const ProgressCard = React.forwardRef<HTMLDivElement, ProgressCardProps>(
  (
    {
      title,
      current,
      total,
      unit = "",
      description,
      icon,
      color = "gray",
      variant = "elevated",
      showPercentage = true,
      showLabel = true,
      size = "md",
      loading = false,
      dot: dotProp,
      style,
      ...props
    },
    ref,
  ) => {
    const progressId = React.useId();
    const titleId = `${progressId}-title`;
    const descriptionId = `${progressId}-description`;
    const tokens = useMemo(() => cardColors(color), [color]);
    const sizes = SIZE_TOKENS[size];
    const percentage =
      total > 0 ? Math.min(Math.max((current / total) * 100, 0), 100) : 0;
    const isGradient = variant === "gradient";

    // ------------------------------------------------------------------
    // Container style by variant
    // ------------------------------------------------------------------
    const containerStyle = useMemo((): React.CSSProperties => {
      const base: React.CSSProperties = {
        ...sizes.containerPadding,
        transition: "all 200ms ease-in-out",
        borderStyle: "solid",
        borderWidth: 1,
      };

      switch (variant) {
        case "gradient":
          return {
            ...base,
            borderRadius: "1rem",
            background: tokens.gradientBg,
            borderColor: tokens.from,
            color: "#ffffff",
          };
        case "outline":
          return {
            ...base,
            borderRadius: "1rem",
            borderWidth: 2,
            borderColor: tokens.iconText,
            background: "transparent",
          };
        case "elevated":
          return {
            ...base,
            borderRadius: "1.5rem",
            background: "var(--color-card, #ffffff)",
            borderColor: tokens.defaultBorder,
            boxShadow: "0 2px 6px rgba(0,0,0,.08)",
          };
        case "default":
        default:
          return {
            ...base,
            borderRadius: "1rem",
            background: tokens.defaultBg,
            borderColor: tokens.defaultBorder,
          };
      }
    }, [variant, tokens, sizes.containerPadding]);

    // ------------------------------------------------------------------
    // Icon container style
    // ------------------------------------------------------------------
    const iconContainerStyle = useMemo(
      (): React.CSSProperties => ({
        ...sizes.iconBox,
        borderRadius: "0.5rem",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        background: isGradient ? "rgba(0,0,0,0.16)" : tokens.iconBg,
      }),
      [sizes.iconBox, isGradient, tokens.iconBg],
    );

    // ------------------------------------------------------------------
    // Text colors derived from variant / dark-mode via CSS vars
    // ------------------------------------------------------------------
    const titleStyle = useMemo(
      (): React.CSSProperties => ({
        ...sizes.titleSize,
        fontWeight: 600,
        marginTop: 0,
        marginBottom: "0.25rem",
        color: isGradient ? "#ffffff" : ink,
      }),
      [sizes.titleSize, isGradient],
    );

    const descriptionStyle = useMemo(
      (): React.CSSProperties => ({
        margin: 0,
        fontSize: "0.875rem",
        color: isGradient ? "rgba(255,255,255,0.9)" : secondaryInk,
      }),
      [isGradient],
    );

    const valueStyle = useMemo(
      (): React.CSSProperties => ({
        ...sizes.valueSize,
        color: isGradient ? "#ffffff" : tokens.iconText,
      }),
      [sizes.valueSize, isGradient, tokens.iconText],
    );

    const totalLabelStyle = useMemo(
      (): React.CSSProperties => ({
        fontSize: "0.875rem",
        color: isGradient ? "rgba(255,255,255,0.8)" : secondaryInk,
      }),
      [isGradient],
    );

    const percentageLabelStyle = useMemo(
      (): React.CSSProperties => ({
        fontSize: "0.75rem",
        fontWeight: 600,
        color: isGradient ? "rgba(255,255,255,0.9)" : ink,
      }),
      [isGradient],
    );

    // ------------------------------------------------------------------
    // Progress bar track + fill
    // ------------------------------------------------------------------
    const progressTrackStyle = useMemo(
      (): React.CSSProperties => ({
        width: "100%",
        height: sizes.progressHeight,
        borderRadius: 9999,
        overflow: "hidden",
        background: isGradient
          ? "rgba(255,255,255,0.25)"
          : "var(--color-muted, #e5e7eb)",
      }),
      [sizes.progressHeight, isGradient],
    );

    const progressFillStyle = useMemo(
      (): React.CSSProperties => ({
        height: "100%",
        borderRadius: 9999,
        transition: "width 500ms ease-in-out",
        width: `${percentage}%`,
        background: isGradient
          ? `linear-gradient(90deg, rgba(255,255,255,0.7), rgba(255,255,255,0.9))`
          : tokens.iconText,
      }),
      [percentage, isGradient, tokens.iconText],
    );

    // ------------------------------------------------------------------
    // Merge final container style with dot prop + consumer style override
    // ------------------------------------------------------------------
    const computedStyle = useMemo(
      () => mergeStyles(cardBounds, containerStyle, resolveDot(dotProp), style),
      [containerStyle, dotProp, style],
    );

    // Icon dot style for size
    const iconDot = `w-${size === "sm" ? "4" : size === "md" ? "6" : "8"} h-${size === "sm" ? "4" : size === "md" ? "6" : "8"}`;

    return (
      <div
        ref={ref}
        style={computedStyle}
        aria-busy={loading || undefined}
        {...props}
      >
        {/* Header row */}
        <div style={s("flex items-start justify-between mb-4")}>
          {/* Icon */}
          {icon && (
            <div style={iconContainerStyle}>
              {typeof icon === "string" ? (
                <Icon
                  name={icon as IconName}
                  dot={iconDot}
                  style={
                    isGradient
                      ? { color: "#ffffff" }
                      : { color: tokens.iconText }
                  }
                />
              ) : (
                icon
              )}
            </div>
          )}

          {/* Title + description */}
          <div
            style={mergeStyles(
              s("flex-1"),
              icon ? { marginLeft: "1rem" } : undefined,
            )}
          >
            <h3 id={titleId} style={titleStyle}>
              {title}
            </h3>
            {description && (
              <p id={descriptionId} style={descriptionStyle}>
                {description}
              </p>
            )}
          </div>
        </div>

        {/* Progress section */}
        {loading ? (
          <>
            {loadingStack.resource}
            <div className={loadingStack.id}>
              <CardPlaceholder height="1rem" />
              <CardPlaceholder height={sizes.progressHeight} />
            </div>
          </>
        ) : (
          <>
            {/* Value row */}
            <div
              style={s(
                "flex flex-wrap gap-1 items-baseline justify-between mb-2",
              )}
            >
              <CardValue as="span" style={valueStyle}>
                {current.toLocaleString()}
                {unit && (
                  <>
                    {currentUnit.resource}
                    <span className={currentUnit.id}>{unit}</span>
                  </>
                )}
              </CardValue>
              {showLabel && (
                <span style={totalLabelStyle}>
                  / {total.toLocaleString()}
                  {unit && (
                    <>
                      {totalUnit.resource}
                      <span className={totalUnit.id}>{unit}</span>
                    </>
                  )}
                </span>
              )}
            </div>

            {/* Progress bar */}
            <div
              style={progressTrackStyle}
              role="progressbar"
              aria-labelledby={titleId}
              aria-describedby={description ? descriptionId : undefined}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={
                Number.isFinite(percentage) ? percentage : undefined
              }
            >
              <div style={progressFillStyle} />
            </div>

            {/* Percentage label */}
            {showPercentage && (
              <div style={s("mt-2 flex justify-end")}>
                <span style={percentageLabelStyle}>
                  {percentage.toFixed(1)}%
                </span>
              </div>
            )}
          </>
        )}
      </div>
    );
  },
);

ProgressCard.displayName = "ProgressCard";
