"use client";

import {
  cardBounds,
  CardReading,
  CardTrend,
  secondaryInk,
} from "./card-content";

import React, { useState, useMemo } from "react";
import { mergeStyles, resolveDot } from "../../hooks/useDotMap";
import { CardHeader } from "./card-header";
import type { IconName } from "../../lib/icons";
import { cardColors, surface, ink } from "./card-colors";
import type { Color } from "../../lib/types/common";
import { webRecipeStyle } from "../web-recipe-style";

const emptyTitle = webRecipeStyle("dashboard-empty-title", {
  fontSize: "0.875rem",
  fontWeight: 500,
  color: "var(--stat-card-empty-title, var(--color-card-foreground))",
  margin: 0,
});
const emptyText = webRecipeStyle("dashboard-empty-text", {
  fontSize: "0.875rem",
  color: "var(--stat-card-empty-text, var(--color-muted-foreground))",
  margin: "0.5rem 0 0",
});

/**
 * StatCard 컴포넌트의 props / StatCard component props
 * @typedef {Object} StatCardProps
 * @property {string} title - 카드 제목 / Card title
 * @property {string | number | null | undefined} value - 통계 값 / Statistic value
 * @property {string} [description] - 카드 설명 / Card description
 * @property {IconName | React.ReactNode} [icon] - 아이콘 / Icon
 * @property {Object} [trend] - 추세 정보 / Trend information
 * @property {number} trend.value - 추세 값 / Trend value
 * @property {string} trend.label - 추세 라벨 / Trend label
 * @property {boolean} [trend.positive] - 긍정적 추세 여부 / Positive trend
 * @property {"default" | "gradient" | "outline" | "elevated"} [variant="elevated"] - 카드 스타일 변형 / Card style variant
 * @property {"blue" | "purple" | "green" | "orange" | "red" | "indigo" | "pink" | "gray" | "cyan"} [color="gray"] - 카드 색상 / Card color
 * @property {boolean} [loading] - 로딩 상태 / Loading state
 * @property {React.ReactNode} [emptyState] - 빈 상태 컴포넌트 / Empty state component
 * @property {string} [dot] - dot 스타일 유틸리티 문자열 / Dot style utility string
 * @property {React.CSSProperties} [style] - 인라인 스타일 / Inline style
 */
export interface StatCardProps extends React.HTMLAttributes<HTMLDivElement> {
  title: string;
  value: string | number | null | undefined;
  description?: string;
  icon?: IconName | React.ReactNode;
  trend?: {
    value: number;
    label: string;
    positive?: boolean;
  };
  variant?: "default" | "gradient" | "outline" | "elevated";
  color?: Color;
  loading?: boolean;
  emptyState?: React.ReactNode;
  dot?: string;
  style?: React.CSSProperties;
}

// ─── Base layout styles (CSSProperties) ────────────────────────────────────

const BASE_CARD: React.CSSProperties = {
  ...resolveDot("p-6 rounded-3xl"),
  color: ink,
  ...cardBounds,
  border: "1px solid",
  transition: "box-shadow 200ms ease-in-out",
};

const GRADIENT_CARD_EXTRAS: React.CSSProperties = {
  color: "white",
};

const ELEVATED_CARD_EXTRAS: React.CSSProperties = {
  boxShadow: "0 2px 6px rgba(0,0,0,.08)",
};

const HOVER_SHADOW: React.CSSProperties = {
  boxShadow: "0 4px 12px rgba(0,0,0,.10)",
};

// ─── Per-color, per-variant CSS variable references ─────────────────────────

type Variant = "default" | "gradient" | "outline" | "elevated";

type Palette = ReturnType<typeof cardColors>;
function getCardBg(
  c: Color,
  variant: Variant,
  palette: Palette,
): React.CSSProperties {
  switch (variant) {
    case "default":
      return {
        backgroundColor: `var(--stat-card-${c}-default-bg, ${palette.defaultBg})`,
        borderColor: `var(--stat-card-${c}-default-border, ${palette.defaultBorder})`,
      };
    case "gradient":
      return {
        background: `linear-gradient(135deg, var(--stat-card-${c}-gradient-from, ${palette.from}), var(--stat-card-${c}-gradient-to, ${palette.to}))`,
        borderColor: `var(--stat-card-${c}-gradient-border, ${palette.from})`,
        ...GRADIENT_CARD_EXTRAS,
      };
    case "outline":
      return {
        backgroundColor: "transparent",
        borderColor: `var(--stat-card-${c}-outline-border, ${palette.iconText})`,
        borderWidth: "2px",
        color: `var(--stat-card-${c}-outline-text, ${ink})`,
      };
    case "elevated":
      return {
        backgroundColor: `var(--stat-card-${c}-elevated-bg, ${surface})`,
        borderColor: `var(--stat-card-${c}-elevated-border, var(--color-border,#dce1e7))`,
        ...ELEVATED_CARD_EXTRAS,
      };
  }
}

function getIconContainerStyle(
  palette: Palette,
  color: Color,
  isGradient: boolean,
): React.CSSProperties {
  const base: React.CSSProperties = {
    ...resolveDot("w-12 h-12 rounded-lg"),
  };
  if (isGradient) {
    return {
      ...base,
      backgroundColor: "rgba(0,0,0,0.16)",
      color: "white",
    };
  }
  return {
    ...base,
    backgroundColor: `var(--stat-card-${color}-icon-bg, ${palette.iconBg})`,
    color: `var(--stat-card-${color}-icon-color, ${palette.iconText})`,
  };
}

// Returns a size number for Icon's `size` prop (24px = 1.5rem)
const ICON_SIZE = 24;

function getBadgeStyle(
  palette: Palette,
  color: Color,
  isGradient: boolean,
): React.CSSProperties {
  const base: React.CSSProperties = {
    fontSize: "0.875rem",
    ...resolveDot("px-3 py-1 rounded-full"),
    fontWeight: 500,
  };
  if (isGradient) {
    return {
      ...base,
      backgroundColor: "rgba(0,0,0,0.16)",
      color: "white",
    };
  }
  return {
    ...base,
    backgroundColor: `var(--stat-card-${color}-badge-bg, ${palette.badgeBg})`,
    color: `var(--stat-card-${color}-badge-text, ${palette.badgeText})`,
  };
}

// ─── Component ───────────────────────────────────────────────────────────────

/**
 * StatCard 컴포넌트 / StatCard component
 *
 * 통계 정보를 표시하는 카드 컴포넌트입니다.
 * 제목, 값, 설명, 아이콘, 추세 정보를 포함할 수 있습니다.
 *
 * Card component that displays statistic information.
 * Can include title, value, description, icon, and trend information.
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * <StatCard
 *   title="총 사용자"
 *   value="1,234"
 *   description="지난 달 대비"
 *   icon="users"
 * />
 *
 * @example
 * // 추세 정보 포함 / With trend information
 * <StatCard
 *   title="매출"
 *   value="₩1,000,000"
 *   trend={{ value: 12.5, label: "전월 대비", positive: true }}
 *   color="green"
 *   variant="gradient"
 * />
 *
 * @param {StatCardProps} props - StatCard 컴포넌트의 props / StatCard component props
 * @param {React.Ref<HTMLDivElement>} ref - div 요소 ref / div element ref
 * @returns {JSX.Element} StatCard 컴포넌트 / StatCard component
 */
export const StatCard = React.forwardRef<HTMLDivElement, StatCardProps>(
  (
    {
      title,
      value,
      description,
      icon,
      trend,
      variant = "elevated",
      color = "gray",
      loading = false,
      emptyState,
      dot: dotProp,
      style,
      ...props
    },
    ref,
  ) => {
    const [isHovered, setIsHovered] = useState(false);

    const isGradient = variant === "gradient";

    const palette = useMemo(() => cardColors(color), [color]);
    const cardStyle = useMemo((): React.CSSProperties => {
      const colorVariantStyle = getCardBg(color, variant, palette);
      return mergeStyles(
        BASE_CARD,
        colorVariantStyle,
        isHovered ? HOVER_SHADOW : undefined,
        resolveDot(dotProp),
        style,
      );
    }, [palette, color, variant, isHovered, dotProp, style]);

    const emptyCardStyle = useMemo(
      (): React.CSSProperties => ({
        ...cardBounds,
        ...resolveDot("rounded-xl p-6"),
        border: "1px solid var(--stat-card-empty-border, var(--color-border))",
        backgroundColor: "var(--stat-card-empty-bg, var(--color-card))",
        ...resolveDot(dotProp),
        ...style,
      }),
      [dotProp, style],
    );

    // Empty state
    if (!loading && (value === null || value === undefined || value === "")) {
      return emptyState ? (
        <div
          ref={ref}
          style={mergeStyles(resolveDot(dotProp), style)}
          {...props}
        >
          {emptyState}
        </div>
      ) : (
        <div ref={ref} style={emptyCardStyle} {...props}>
          <>
            {emptyTitle.resource}
            <h3 className={emptyTitle.id}>{title}</h3>
          </>
          <>
            {emptyText.resource}
            <p className={emptyText.id}>데이터가 없습니다.</p>
          </>
        </div>
      );
    }

    const iconContainerStyle = getIconContainerStyle(
      palette,
      color,
      isGradient,
    );
    const badgeStyle = getBadgeStyle(palette, color, isGradient);

    const valueStyle: React.CSSProperties = {
      fontSize: "1.875rem",
      ...resolveDot("mb-1"),
      margin: "0 0 0.25rem",
      color: isGradient
        ? "white"
        : "var(--stat-card-value-color, var(--color-card-foreground))",
    };

    const descStyle: React.CSSProperties = {
      fontSize: "0.875rem",
      color: isGradient
        ? "rgba(255,255,255,0.9)"
        : `var(--stat-card-desc-color, ${secondaryInk})`,
      margin: 0,
    };

    return (
      <div
        ref={ref}
        aria-busy={loading || undefined}
        style={cardStyle}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        {...props}
      >
        <CardHeader
          title={title}
          titleStyle={badgeStyle}
          icon={icon}
          frame={iconContainerStyle}
          glyph={{ size: ICON_SIZE, variant: "default" }}
        />
        <CardReading
          as="h3"
          value={value ?? 0}
          loading={loading}
          style={valueStyle}
          placeholderColor="var(--stat-card-loading-bg, var(--color-muted, #e5e7eb))"
        />

        {/* Description */}
        {description && <p style={descStyle}>{description}</p>}

        {/* Trend */}
        {trend && !loading && (
          <CardTrend trend={trend} gradient={isGradient} stat />
        )}
      </div>
    );
  },
);

StatCard.displayName = "StatCard";
