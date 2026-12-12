"use client";

import React, { useMemo } from "react";
import { mergeStyles, resolveDot } from "../../hooks/useDotMap";
import { Icon } from "../Icon";
import type { IconName } from "../../lib/icons";
import { MiniBarChart } from "./MiniBarChart";
import { cardColors, surface, ink } from "./card-colors";
import type { Color } from "../../lib/types/common";

/**
 * MetricCard 컴포넌트의 props / MetricCard component props
 * @typedef {Object} MetricCardProps
 * @property {string} title - 카드 제목 / Card title
 * @property {string | number} value - 메트릭 값 / Metric value
 * @property {string} [description] - 카드 설명 / Card description
 * @property {IconName | React.ReactNode} [icon] - 아이콘 / Icon
 * @property {Object} [trend] - 추세 정보 / Trend information
 * @property {number} trend.value - 추세 값 / Trend value
 * @property {string} trend.label - 추세 라벨 / Trend label
 * @property {boolean} [trend.positive] - 긍정적 추세 여부 / Positive trend
 * @property {number[]} [chartData] - 차트 데이터 / Chart data
 * @property {string[]} [chartLabels] - 차트 라벨 / Chart labels
 * @property {"default" | "gradient" | "outline" | "elevated"} [variant="default"] - 카드 스타일 변형 / Card style variant
 * @property {"blue" | "purple" | "green" | "orange" | "red" | "indigo" | "pink" | "gray"} [color] - 카드 색상 / Card color
 * @property {boolean} [loading] - 로딩 상태 / Loading state
 * @property {boolean} [showChart] - 차트 표시 여부 / Show chart
 * @property {string} [dot] - dot 유틸리티 스트링 / dot utility string
 */
export interface MetricCardProps extends React.HTMLAttributes<HTMLDivElement> {
  title: string;
  value: string | number;
  description?: string;
  icon?: IconName | React.ReactNode;
  trend?: {
    value: number;
    label: string;
    positive?: boolean;
  };
  chartData?: number[];
  chartLabels?: string[];
  variant?: "default" | "gradient" | "outline" | "elevated";
  color?: Color;
  loading?: boolean;
  showChart?: boolean;
  dot?: string;
}

/**
 * MetricCard 컴포넌트 / MetricCard component
 *
 * 메트릭 정보를 표시하는 카드 컴포넌트입니다.
 * StatCard와 유사하지만 차트 데이터를 포함할 수 있습니다.
 *
 * Card component that displays metric information.
 * Similar to StatCard but can include chart data.
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * <MetricCard
 *   title="페이지뷰"
 *   value="10,234"
 *   description="오늘"
 *   icon="eye"
 * />
 *
 * @example
 * // 차트 포함 / With chart
 * <MetricCard
 *   title="방문자"
 *   value="5,678"
 *   chartData={[100, 200, 150, 300, 250]}
 *   chartLabels={["월", "화", "수", "목", "금"]}
 *   showChart
 *   color="blue"
 * />
 *
 * @param {MetricCardProps} props - MetricCard 컴포넌트의 props / MetricCard component props
 * @param {React.Ref<HTMLDivElement>} ref - div 요소 ref / div element ref
 * @returns {JSX.Element} MetricCard 컴포넌트 / MetricCard component
 */
export const MetricCard = React.forwardRef<HTMLDivElement, MetricCardProps>(
  (
    {
      title,
      value,
      description,
      icon,
      trend,
      chartData,
      chartLabels,
      variant = "elevated",
      color = "blue",
      loading = false,
      showChart = false,
      dot,
      style,
      ...props
    },
    ref,
  ) => {
    const tokens = useMemo(() => cardColors(color), [color]);
    const isGradient = variant === "gradient";

    const containerStyle = useMemo((): React.CSSProperties => {
      const base: React.CSSProperties = {
        padding: "1rem",
        color: ink,
        minWidth: 0,
        overflowWrap: "anywhere",
        transition: "all 200ms",
        borderRadius: variant === "elevated" ? "1.5rem" : "1rem",
        border: "1px solid",
      };

      switch (variant) {
        case "gradient":
          return {
            ...base,
            backgroundImage: tokens.gradientBg,
            borderColor: "transparent",
            color: "#ffffff",
          };
        case "default":
          return {
            ...base,
            borderColor: tokens.defaultBorder,
            backgroundColor: tokens.defaultBg,
          };
        case "outline":
          return {
            ...base,
            borderWidth: "2px",
            borderColor: tokens.defaultBorder,
            backgroundColor: "transparent",
          };
        case "elevated":
        default:
          return {
            ...base,
            borderColor: tokens.defaultBorder,
            backgroundColor: surface,
            boxShadow: "0 10px 15px -3px rgba(0,0,0,0.1)",
          };
      }
    }, [variant, tokens]);

    const formatValue = (val: string | number): string => {
      if (typeof val === "number") {
        return val.toLocaleString();
      }
      return val;
    };

    return (
      <div
        ref={ref}
        style={mergeStyles(containerStyle, resolveDot(dot), style)}
        {...props}
      >
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: "0.5rem",
            marginBottom: "1rem",
          }}
        >
          {/* 아이콘 */}
          {icon && (
            <div
              style={{
                width: "2.5rem",
                height: "2.5rem",
                borderRadius: "0.5rem",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
                backgroundColor: isGradient
                  ? "rgba(255,255,255,0.2)"
                  : tokens.iconBg,
              }}
            >
              {typeof icon === "string" ? (
                <Icon
                  name={icon as IconName}
                  dot="w-6 h-6"
                  style={{ color: isGradient ? "#ffffff" : tokens.iconText }}
                />
              ) : (
                icon
              )}
            </div>
          )}

          {/* 배지 */}
          {title && (
            <span
              style={{
                fontSize: "0.875rem",
                padding: "0.25rem 0.5rem",
                borderRadius: "9999px",
                fontWeight: 500,
                backgroundColor: isGradient
                  ? "rgba(255,255,255,0.2)"
                  : tokens.badgeBg,
                color: isGradient ? "#ffffff" : tokens.badgeText,
              }}
            >
              {title}
            </span>
          )}
        </div>

        {/* 값 */}
        {loading ? (
          <div
            style={{
              height: "2.5rem",
              backgroundColor: "var(--color-muted,#e5e7eb)",
              borderRadius: "0.25rem",
              animation: "pulse 2s infinite",
              marginBottom: "0.5rem",
            }}
          />
        ) : (
          <h3
            style={{
              fontSize: "1.5rem",
              marginTop: 0,
              fontWeight: 700,
              marginBottom: "0.25rem",
              color: isGradient ? "#ffffff" : ink,
            }}
          >
            {formatValue(value)}
          </h3>
        )}

        {/* 설명 */}
        {description && (
          <p
            style={{
              fontSize: "0.875rem",
              margin: "0 0 0.75rem",
              color: isGradient
                ? "rgba(255,255,255,0.9)"
                : "var(--color-muted-foreground, #4b5563)",
            }}
          >
            {description}
          </p>
        )}

        {/* 차트 */}
        {showChart && chartData && chartData.length > 0 && (
          <div style={{ marginTop: "1rem", marginBottom: "0.75rem" }}>
            <MiniBarChart
              data={chartData}
              labels={chartLabels}
              color={color}
              height={80}
              style={
                isGradient
                  ? ({
                      color: "white",
                      "--color-muted-foreground": "white",
                      "--color-foreground": "white",
                    } as React.CSSProperties)
                  : undefined
              }
              showStats={false}
            />
          </div>
        )}

        {/* 트렌드 */}
        {trend && !loading && (
          <div
            style={{
              marginTop: "0.75rem",
              display: "flex",
              alignItems: "center",
              gap: "0.25rem",
            }}
          >
            <span
              style={{
                fontSize: "0.75rem",
                fontWeight: 500,
                color: isGradient
                  ? "white"
                  : cardColors(trend.positive !== false ? "green" : "red")
                      .badgeText,
              }}
            >
              {trend.positive !== false ? "↑" : "↓"} {Math.abs(trend.value)}%
            </span>
            <span
              style={{
                fontSize: "0.75rem",
                color: isGradient
                  ? "rgba(255,255,255,0.7)"
                  : "var(--color-muted-foreground, #6b7280)",
              }}
            >
              {trend.label}
            </span>
          </div>
        )}
      </div>
    );
  },
);

MetricCard.displayName = "MetricCard";
