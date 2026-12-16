"use client";

import { cardBounds, CardReading, secondaryInk } from "./card-content";

import React, { useMemo, useState } from "react";
import { mergeStyles, resolveDot } from "../../hooks/useDotMap";
import { CardIcon } from "./card-header";
import type { IconName } from "../../lib/icons";
import { cardColors, ink } from "./card-colors";
import type { Color } from "../../lib/types/common";

/**
 * SummaryCard 컴포넌트의 props
 * @typedef {Object} SummaryCardProps
 * @property {string} title - 카드 제목
 * @property {string | number} value - 요약 값
 * @property {string} [subtitle] - 부제목
 * @property {IconName | React.ReactNode} [icon] - 아이콘
 * @property {"blue" | "purple" | "green" | "orange" | "red" | "indigo" | "pink" | "gray" | "cyan"} [color] - 카드 색상
 * @property {"default" | "gradient" | "outline"} [variant="default"] - 카드 스타일 변형
 * @property {string} [href] - 링크 URL
 * @property {() => void} [onClick] - 클릭 핸들러
 * @property {boolean} [loading] - 로딩 상태
 * @property {string | React.ReactNode} [badge] - 배지
 * @property {React.ReactNode} [footer] - 푸터 콘텐츠
 * @property {boolean} [showAction] - 액션 버튼 표시 여부
 * @property {string} [actionLabel] - 액션 버튼 라벨
 * @property {string} [dot] - dot 스타일 유틸리티 문자열
 * @property {React.CSSProperties} [style] - 인라인 스타일
 */
export interface SummaryCardProps extends React.HTMLAttributes<HTMLDivElement> {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: IconName | React.ReactNode;
  color?: Color;
  variant?: "default" | "gradient" | "outline";
  href?: string;
  onClick?: () => void;
  loading?: boolean;
  badge?: string | React.ReactNode;
  footer?: React.ReactNode;
  showAction?: boolean;
  actionLabel?: string;
  dot?: string;
  style?: React.CSSProperties;
}

// ─── Static style objects ──────────────────────────────────────────────────────

const CARD_BASE: React.CSSProperties = {
  padding: "1.5rem",
  display: "flex",
  flexDirection: "column",
  minHeight: "220px",
  borderRadius: "0.75rem",
  transition: "box-shadow 300ms ease, transform 300ms ease",
};

const HEADER_ROW: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: "0.5rem",
  marginBottom: "1rem",
};

const HEADER_LEFT: React.CSSProperties = {
  gap: "0.75rem",
  minWidth: 0,
  display: "flex",
  alignItems: "center",
};

const ICON_WRAP_GRADIENT: React.CSSProperties = {
  padding: "0.5rem",
  borderRadius: "0.5rem",
  backgroundColor: "rgba(0,0,0,0.16)",
};

const BADGE_WRAP: React.CSSProperties = {
  fontSize: "0.75rem",
  fontWeight: 500,
};

const VALUE_WRAP: React.CSSProperties = {
  flex: 1,
  display: "flex",
  flexDirection: "column",
  justifyContent: "center",
};

const FOOTER_WRAP: React.CSSProperties = {
  marginBottom: "1rem",
};

const ACTION_BUTTON_BASE: React.CSSProperties = {
  display: "block",
  boxSizing: "border-box",
  overflowWrap: "anywhere",
  width: "100%",
  textAlign: "center",
  paddingTop: "0.75rem",
  paddingBottom: "0.75rem",
  borderRadius: "0.5rem",
  fontWeight: 600,
  color: "#ffffff",
  border: "none",
  cursor: "pointer",
  transition: "box-shadow 200ms ease, transform 200ms ease",
  textDecoration: "none",
};

/**
 * SummaryCard 컴포넌트 / SummaryCard component
 *
 * 요약 정보를 표시하는 카드 컴포넌트입니다.
 * 제목, 값, 부제목, 아이콘을 포함하며, 클릭 가능한 링크나 액션 버튼을 지원합니다.
 *
 * Card component that displays summary information.
 * Includes title, value, subtitle, icon, and supports clickable links or action buttons.
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * <SummaryCard
 *   title="총 매출"
 *   value="₩10,000,000"
 *   subtitle="이번 달"
 *   icon="dollarSign"
 * />
 *
 * @example
 * // 클릭 가능한 카드 / Clickable card
 * <SummaryCard
 *   title="주문"
 *   value="1,234"
 *   href="/orders"
 *   showAction
 *   actionLabel="자세히 보기"
 *   color="blue"
 *   variant="gradient"
 * />
 *
 * @param {SummaryCardProps} props - SummaryCard 컴포넌트의 props / SummaryCard component props
 * @param {React.Ref<HTMLDivElement>} ref - div 요소 ref / div element ref
 * @returns {JSX.Element} SummaryCard 컴포넌트 / SummaryCard component
 */
export const SummaryCard = React.forwardRef<HTMLDivElement, SummaryCardProps>(
  (
    {
      title,
      value,
      subtitle,
      icon,
      color = "gray",
      variant = "default",
      href,
      onClick,
      loading = false,
      badge,
      footer,
      showAction = true,
      actionLabel = "자세히 보기",
      dot: dotProp,
      style,
      ...props
    },
    ref,
  ) => {
    const [isCardHovered, setIsCardHovered] = useState(false);
    const [isActionHovered, setIsActionHovered] = useState(false);

    const isGradient = variant === "gradient";
    const isTextWhite = isGradient;
    const tokens = useMemo(() => cardColors(color), [color]);

    // ── Card container style ─────────────────────────────────────────────────
    const cardStyle = useMemo((): React.CSSProperties => {
      const base: React.CSSProperties = {
        ...CARD_BASE,
        color: isGradient ? "white" : ink,
        ...(isGradient
          ? { background: tokens.gradientBg }
          : variant === "outline"
            ? {
                border: "2px solid " + tokens.iconText,
                backgroundColor: "transparent",
              }
            : {
                backgroundColor: tokens.defaultBg,
                border: "1px solid " + tokens.defaultBorder,
              }),
        boxShadow:
          isCardHovered && (href || onClick)
            ? "0 4px 12px rgba(0,0,0,.08)"
            : "none",
      };
      return mergeStyles(cardBounds, base, resolveDot(dotProp), style);
    }, [
      variant,
      tokens,
      isGradient,
      isCardHovered,
      href,
      onClick,
      dotProp,
      style,
    ]);

    // ── Icon container style ─────────────────────────────────────────────────
    const iconWrapStyle = useMemo((): React.CSSProperties => {
      if (isGradient) return ICON_WRAP_GRADIENT;
      return {
        padding: "0.5rem",
        borderRadius: "0.5rem",
        backgroundColor: tokens.iconBg,
      };
    }, [isGradient, tokens]);

    // ── Title style ──────────────────────────────────────────────────────────
    const titleStyle = useMemo(
      (): React.CSSProperties => ({
        fontSize: "1.125rem",
        fontWeight: 600,
        minWidth: 0,
        color: isTextWhite ? "#ffffff" : undefined,
      }),
      [isTextWhite],
    );

    // ── Badge pill style ─────────────────────────────────────────────────────
    const badgePillStyle = useMemo((): React.CSSProperties => {
      if (isGradient) {
        return {
          padding: "0.25rem 0.5rem",
          borderRadius: "9999px",
          backgroundColor: "rgba(0,0,0,0.16)",
          color: "#ffffff",
        };
      }
      return {
        padding: "0.25rem 0.5rem",
        borderRadius: "9999px",
        backgroundColor: tokens.badgeBg,
        color: tokens.badgeText,
      };
    }, [isGradient, tokens]);

    // ── Value style ──────────────────────────────────────────────────────────
    const valueStyle = useMemo(
      (): React.CSSProperties => ({
        fontSize: "1.875rem",
        marginBottom: "0.5rem",
        color: isTextWhite ? "#ffffff" : undefined,
      }),
      [isTextWhite],
    );

    // ── Subtitle style ───────────────────────────────────────────────────────
    const subtitleStyle = useMemo(
      (): React.CSSProperties => ({
        fontSize: "0.875rem",
        marginBottom: "1rem",
        color: isTextWhite ? "rgba(255,255,255,0.9)" : secondaryInk,
      }),
      [isTextWhite],
    );

    // ── Action button style ──────────────────────────────────────────────────
    const actionStyle = useMemo(
      (): React.CSSProperties => ({
        ...ACTION_BUTTON_BASE,
        background: tokens.gradientBg,
        boxShadow: isActionHovered
          ? "0 10px 15px -3px rgba(0,0,0,0.2)"
          : "none",
        transform:
          isCardHovered && isActionHovered ? "scale(1.02)" : "scale(1)",
      }),
      [tokens, isActionHovered, isCardHovered],
    );

    return (
      <div
        ref={ref}
        aria-busy={loading || undefined}
        style={cardStyle}
        onMouseEnter={() => setIsCardHovered(true)}
        onMouseLeave={() => setIsCardHovered(false)}
        {...props}
      >
        {/* Header */}
        <div style={HEADER_ROW}>
          <div style={HEADER_LEFT}>
            <CardIcon
              icon={icon}
              frame={iconWrapStyle}
              glyph={{ size: 24, dot: isTextWhite ? "text-white" : undefined }}
            />
            <span style={titleStyle}>{title}</span>
          </div>
          {badge && (
            <div style={BADGE_WRAP}>
              {typeof badge === "string" ? (
                <span style={badgePillStyle}>{badge}</span>
              ) : (
                badge
              )}
            </div>
          )}
        </div>

        {/* Value area */}
        <div style={VALUE_WRAP}>
          <CardReading loading={loading} value={value} style={valueStyle} />
          {!loading && subtitle && <div style={subtitleStyle}>{subtitle}</div>}
        </div>

        {/* Footer */}
        {footer && <div style={FOOTER_WRAP}>{footer}</div>}

        {/* Action button */}
        {showAction && (href || onClick) && (
          <div>
            {href ? (
              <a
                href={href}
                style={actionStyle}
                onMouseEnter={() => setIsActionHovered(true)}
                onMouseLeave={() => setIsActionHovered(false)}
              >
                {actionLabel}
              </a>
            ) : (
              <button
                type="button"
                onClick={onClick}
                style={{ ...actionStyle, paddingLeft: 0, paddingRight: 0 }}
                onMouseEnter={() => setIsActionHovered(true)}
                onMouseLeave={() => setIsActionHovered(false)}
              >
                {actionLabel}
              </button>
            )}
          </div>
        )}
      </div>
    );
  },
);

SummaryCard.displayName = "SummaryCard";
