"use client";
import { type ChartUnit, chartValue } from "./chart-value";

import {
  cardBounds,
  CardReading,
  CardTrend,
  secondaryInk,
} from "./card-content";

import React, { useMemo } from "react";
import { mergeStyles, resolveDot } from "../../hooks/useDotMap";
import { CardHeader } from "./card-header";
import type { IconName } from "../../lib/icons";
import { MiniBarChartView } from "./MiniBarChart";
import { cardColors, surface, ink } from "./card-colors";
import type { Color } from "../../lib/types/common";
import { webRecipeStyle } from "../web-recipe-style";

const chartFrame = webRecipeStyle("dashboard-chart-frame", {
  marginTop: "1rem",
  marginBottom: "0.75rem",
});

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
export interface MetricCardProps
  extends ChartUnit, React.HTMLAttributes<HTMLDivElement> {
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
      unit,
      variant = "elevated",
      color = "gray",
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
        ...cardBounds,
        transition: "transform 200ms",
        borderRadius: 8,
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
            borderColor: "var(--color-border)",
            backgroundColor: tokens.defaultBg,
          };
        case "outline":
          return {
            ...base,
            borderWidth: "2px",
            borderColor: "var(--color-border)",
            backgroundColor: "transparent",
          };
        case "elevated":
        default:
          return {
            ...base,
            borderColor: "var(--color-border)",
            backgroundColor: surface,
            boxShadow: "0 2px 6px rgba(0,0,0,0.08)",
          };
      }
    }, [variant, tokens]);

    return (
      <div
        ref={ref}
        aria-busy={loading || undefined}
        style={mergeStyles(containerStyle, resolveDot(dot), style)}
        {...props}
      >
        <CardHeader
          title={title}
          icon={icon}
          gap="0.5rem"
          frame={{
            width: "2.5rem",
            height: "2.5rem",
            borderRadius: "0.5rem",
            backgroundColor: isGradient ? "rgba(0,0,0,0.16)" : tokens.iconBg,
          }}
          glyph={{
            dot: "w-6 h-6",
            style: { color: isGradient ? "#ffffff" : tokens.iconText },
          }}
          titleStyle={{
            fontSize: "0.8125rem",
            padding: "0.18rem 0.45rem",
            borderRadius: 3,
            fontWeight: 500,
            backgroundColor: isGradient
              ? "rgba(0,0,0,0.16)"
              : "var(--hua-metric-badge-bg, #343438)",
            color: "var(--hua-metric-badge-ink, #fff)",
          }}
        />
        <CardReading
          as="h3"
          loading={loading}
          value={
            unit && typeof value === "number"
              ? chartValue(
                  value,
                  /^en(?:-|$)/i.test(props.lang ?? "") ? "en-US" : "ko-KR",
                  unit,
                )
              : value
          }
          style={{ marginBottom: "0.25rem", color: isGradient ? "white" : ink }}
        />

        {/* 설명 */}
        {description && (
          <p
            style={{
              fontSize: "0.875rem",
              margin: "0 0 0.75rem",
              color: isGradient ? "rgba(255,255,255,0.9)" : secondaryInk,
            }}
          >
            {description}
          </p>
        )}

        {/* 차트 */}
        {showChart && chartData && chartData.length > 0 && (
          <>
            {chartFrame.resource}
            <div className={chartFrame.id}>
              <MiniBarChartView
                metricPalette={
                  isGradient
                    ? {
                        default: `color-mix(in srgb, white 72%, ${tokens.to})`,
                        highlight: "white",
                      }
                    : {
                        default:
                          color === "gray"
                            ? `color-mix(in srgb, ${ink} 62%, ${surface})`
                            : tokens.badgeText,
                        highlight: color === "gray" ? ink : tokens.iconText,
                      }
                }
                unit={unit}
                locale={props.lang}
                data={chartData}
                labels={chartLabels}
                color={color}
                height={56}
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
          </>
        )}

        {/* 트렌드 */}
        {trend && !loading && <CardTrend trend={trend} gradient={isGradient} />}
      </div>
    );
  },
);

MetricCard.displayName = "MetricCard";
