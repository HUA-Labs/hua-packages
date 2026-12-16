"use client";
import { type ChartUnit, chartValue } from "./chart-value";

import { webRecipeStyle } from "../web-recipe-style";
import React from "react";
import { barWidthLimit, chartMuted, chartTone } from "./chart-style";
import { useChartInspection } from "./useChartInspection";
import { mergeStyles, resolveDot } from "../../hooks/useDotMap";
import type { Color } from "../../lib/types/common";

/**
 * MiniBarChart 컴포넌트의 props
 * @typedef {Object} MiniBarChartProps
 * @property {number[]} data - 차트 데이터 배열
 * @property {string[]} [labels] - 라벨 배열
 * @property {number} [maxValue] - 최대값 (자동 계산 시 생략)
 * @property {number} [height=160] - 차트 높이 (px)
 * @property {boolean} [showTooltip=true] - 툴팁 표시 여부
 * @property {boolean} [showStats=true] - 통계 정보 표시 여부
 * @property {"blue" | "purple" | "green" | "orange" | "red" | "indigo" | "pink" | "gray"} [color] - 색상
 * @property {boolean} [highlightToday=true] - 오늘 항목 강조 여부
 * @property {number} [todayIndex] - 오늘 인덱스 (기본값: 마지막 항목)
 * @property {string} [dot] - dot 유틸리티 스트링 / dot utility string
 */
export interface MiniBarChartProps
  extends ChartUnit, React.HTMLAttributes<HTMLDivElement> {
  data: number[];
  labels?: string[];
  maxValue?: number;
  height?: number;
  /** Maximum painted width in pixels. The whole column remains interactive. */
  maxBarWidth?: number;
  showTooltip?: boolean;
  showStats?: boolean;
  color?: Color;
  highlightToday?: boolean;
  todayIndex?: number;
  /** Defaults to the explicit lang prop. English for en/en-*, otherwise Korean. */
  locale?: string;
  dot?: string;
}

// Chart colors as actual CSS values
const chartColorValues: Record<Color, { default: string; highlight: string }> =
  {
    primary: {
      default: "var(--color-primary, #06b6d4)",
      highlight: "var(--color-primary, #0891b2)",
    },
    blue: {
      default: "#6366f1",
      highlight: "#0891b2",
    },
    purple: {
      default: "#a855f7",
      highlight: "#9333ea",
    },
    green: {
      default: "#22c55e",
      highlight: "#16a34a",
    },
    orange: {
      default: "#f97316",
      highlight: "#ea580c",
    },
    red: {
      default: "#ef4444",
      highlight: "#dc2626",
    },
    indigo: {
      default: "#6366f1",
      highlight: "#4f46e5",
    },
    pink: {
      default: "#ec4899",
      highlight: "#db2777",
    },
    gray: {
      default: "#6b7280",
      highlight: "#4b5563",
    },
    cyan: {
      default: "#06b6d4",
      highlight: "#0891b2",
    },
  };

/**
 * MiniBarChart 컴포넌트
 *
 * 작은 막대 그래프 차트 컴포넌트입니다.
 * 간단한 데이터 시각화에 적합하며, 오늘 항목 강조 기능을 제공합니다.
 *
 * Small bar chart component for simple data visualization.
 * Suitable for compact displays with today's item highlight feature.
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * <MiniBarChart
 *   data={[10, 20, 15, 30, 25, 40, 35]}
 *   labels={["월", "화", "수", "목", "금", "토", "일"]}
 * />
 *
 * @example
 * // 커스텀 색상과 통계 / Custom color and stats
 * <MiniBarChart
 *   data={dailyData}
 *   color="purple"
 *   showStats={true}
 *   highlightToday={true}
 *   todayIndex={6}
 * />
 *
 * @param {MiniBarChartProps} props - MiniBarChart 컴포넌트의 props / MiniBarChart component props
 * @param {React.Ref<HTMLDivElement>} ref - div 요소 ref / div element ref
 * @returns {JSX.Element} MiniBarChart 컴포넌트 / MiniBarChart component
 */
export const MiniBarChart = React.forwardRef<HTMLDivElement, MiniBarChartProps>(
  (props, ref) => <MiniBarChartView {...props} ref={ref} />,
);

const recipe = webRecipeStyle(
  "mini-bar-chart",
  {
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    fontVariantNumeric: "tabular-nums",
    overflowWrap: "anywhere",
  },
  [
    [
      " > .hua-mini-plot",
      {
        position: "relative",
        display: "flex",
        paddingTop: "5px",
        boxSizing: "content-box",
      },
    ],
    [
      " .hua-mini-column",
      { flex: 1, minWidth: 0, position: "relative", textAlign: "center" },
    ],
    [" > .hua-mini-readout", { fontSize: "13px", marginTop: "8px" }],
    [
      " > .hua-mini-stats",
      {
        marginTop: "1rem",
        display: "flex",
        justifyContent: "space-between",
        flexWrap: "wrap",
        alignItems: "center",
        fontSize: "0.75rem",
        gap: "8px",
        paddingLeft: "0.5rem",
        paddingRight: "0.5rem",
      },
    ],
  ],
);

// Internal rendering option for MetricCard. Keep the standalone API and defaults.
export const MiniBarChartView = React.forwardRef<
  HTMLDivElement,
  MiniBarChartProps & { metricPalette?: { default: string; highlight: string } }
>(
  (
    {
      unit,
      metricPalette,
      data,
      labels,
      maxValue,
      maxBarWidth,
      height = 160,
      showTooltip = true,
      showStats = true,
      color,
      highlightToday = true,
      todayIndex,
      dot,
      style,
      className,
      locale,
      ...props
    },
    ref,
  ) => {
    const secondaryText = metricPalette
      ? chartMuted
      : `color-mix(in srgb, ${chartMuted} 80%, currentColor)`;
    const colors =
      metricPalette ??
      (color
        ? chartColorValues[color]
        : {
            default: "var(--hua-mini-bar, #819bf5)",
            highlight: "var(--hua-mini-bar-active, #3458ed)",
          });
    const calculatedMax = maxValue || Math.max(...data, 1);
    const fixedMax = Math.max(calculatedMax, 10);
    const todayIdx = todayIndex !== undefined ? todayIndex : data.length - 1;

    const calculateHeight = (value: number): number => {
      if (value <= 0) return 0;
      return Math.max((value / fixedMax) * height, 8);
    };

    const total = data.reduce((sum, val) => sum + val, 0);
    const average = data.length > 0 ? Math.round(total / data.length) : 0;
    const max = data.length > 0 ? Math.max(...data) : 0;

    const english = /^en(?:-|$)/i.test(locale ?? props.lang ?? "ko-KR");
    const numberLocale = english ? "en-US" : "ko-KR";
    const format = (n: number) => chartValue(n, numberLocale, unit);
    const chartLabel = english
      ? `Mini bar chart - ${data.length} items, maximum ${format(max)}, average ${format(average)}`
      : `미니 막대 그래프 - ${data.length}개 항목, 최대값 ${format(max)}, 평균 ${format(average)}`;

    const inspection = useChartInspection(showTooltip ? data.length : 0, props);
    const active = inspection.index;
    const readout =
      active === null
        ? ""
        : (labels?.[active] || String(active + 1)) +
          ": " +
          format(data[active]);
    return (
      <>
        {recipe.resource}
        <div
          className={[recipe.id, className].filter(Boolean).join(" ")}
          ref={ref}
          role="img"
          aria-label={chartLabel}
          style={mergeStyles(resolveDot(dot), style)}
          {...props}
          {...inspection.root}
          aria-description={
            [props["aria-description"], readout].filter(Boolean).join(" · ") ||
            undefined
          }
        >
          <div
            {...inspection.plot}
            className="hua-mini-plot"
            style={{ height: height + (labels?.length ? 26 : 0) }}
          >
            <div
              aria-hidden
              style={{
                position: "absolute",
                inset: "5px 0 auto",
                height,
                borderBottom: "1px solid " + chartTone(28),
                background:
                  "linear-gradient(" +
                  chartTone(13) +
                  " 1px, transparent 1px) 0 0 / 100% 50%",
              }}
            />
            {data.map((value, index) => {
              const isToday = highlightToday && index === todayIdx;
              const barColor = isToday ? colors.highlight : colors.default;
              return (
                <div key={index} className="hua-mini-column">
                  <div
                    style={{
                      height,
                      display: "flex",
                      alignItems: "end",
                      justifyContent: "center",
                    }}
                  >
                    <div
                      style={{
                        position: "relative",
                        width: "72%",
                        maxWidth: barWidthLimit(
                          maxBarWidth,
                          metricPalette ? 32 : 56,
                        ),
                        borderRadius: "2px 2px 0 0",
                        backgroundColor: barColor,
                        height: Math.min(height, calculateHeight(value)),
                        outline:
                          active === index
                            ? "2px solid currentColor"
                            : undefined,
                        outlineOffset: 2,
                      }}
                    >
                      {/* 막대 위 점 */}
                      {!metricPalette && value > 0 && (
                        <div
                          style={{
                            position: "absolute",
                            top: "-4px",
                            left: "50%",
                            transform: "translateX(-50%)",
                            width: "min(8px,100%)",
                            boxSizing: "border-box",
                            border: "1px solid " + barColor,
                            height: "8px",
                            backgroundColor: "var(--color-background, #ffffff)",
                            borderRadius: "50%",
                            boxShadow: "0 1px 2px rgba(0,0,0,0.1)",
                          }}
                        />
                      )}
                    </div>
                  </div>

                  {/* 라벨 */}
                  {!!labels?.length && (
                    <div
                      style={{
                        fontSize: 12,
                        marginTop: 6,
                        color: isToday ? "inherit" : secondaryText,
                        fontWeight: isToday ? 600 : 400,
                        overflow: "hidden",
                        whiteSpace: "nowrap",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {labels[index]}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {readout && <div className="hua-mini-readout">{readout}</div>}
          {/* 통계 정보 */}
          {showStats && (
            <div className="hua-mini-stats" style={{ color: secondaryText }}>
              <div>
                {english ? "Total" : "총"}: {unit ? format(total) : total}
              </div>
              <div>
                {english ? "Average" : "평균"}:{" "}
                {unit ? format(average) : average}
              </div>
              <div>
                {english ? "Max" : "최고"}: {unit ? format(max) : max}
              </div>
            </div>
          )}
        </div>
      </>
    );
  },
);

MiniBarChart.displayName = "MiniBarChart";
