"use client";
import { type ChartUnit, chartValue } from "./chart-value";
import { dashboardLabels, type LabelOverrides } from "./dashboard-labels";

import React from "react";
import {
  barWidthLimit,
  chartFrame,
  chartTitle,
  chartTone,
  chartMuted,
} from "./chart-style";
import { ink } from "./card-colors";
import { mergeStyles, resolveDot } from "../../hooks/useDotMap";
import { webRecipeStyle } from "../web-recipe-style";

const recipe = webRecipeStyle("bar-chart", {}, [
  [" .hua-bar-chart-plot", { position: "relative" }],
  [
    " .hua-bar-chart-grid-line",
    { borderTop: "1px solid var(--color-border, #e5e7eb)", opacity: 0.65 },
  ],
  [
    " .hua-bar-chart-column",
    {
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      minWidth: 0,
    },
  ],
  [
    " .hua-bar-chart-top",
    {
      position: "absolute",
      inset: 0,
      background: "#fff5",
      clipPath:
        "polygon(0 var(--hua-bar-y),var(--hua-bar-x) 0,100% 0,calc(100% - var(--hua-bar-x)) var(--hua-bar-y))",
    },
  ],
  [
    " .hua-bar-chart-side",
    {
      position: "absolute",
      inset: 0,
      background: "#0a16334a",
      clipPath:
        "polygon(100% 0,100% calc(100% - var(--hua-bar-y)),calc(100% - var(--hua-bar-x)) 100%,calc(100% - var(--hua-bar-x)) var(--hua-bar-y))",
    },
  ],
  [
    " .hua-bar-chart-reading",
    { marginTop: "8px", fontSize: "13px", overflowWrap: "anywhere" },
  ],
  [
    " .hua-bar-chart-stats",
    {
      marginTop: "12px",
      display: "flex",
      flexWrap: "wrap",
      justifyContent: "space-between",
      alignItems: "center",
      fontSize: "0.75rem",
      color: "var(--color-muted-foreground, #6b7280)",
      gap: "8px",
      borderTop: "1px solid var(--color-border, #dedee2)",
      paddingTop: "12px",
    },
  ],
]);

/**
 * BarChartData 인터페이스 / BarChartData interface
 * @typedef {Object} BarChartData
 * @property {string} label - 막대 라벨 / Bar label
 * @property {number} value - 막대 값 / Bar value
 * @property {string} [color] - 커스텀 색상 / Custom color
 * @property {boolean} [highlight] - 강조 표시 여부 / Highlight display
 */
export interface BarChartData {
  label: string;
  value: number;
  color?: string;
  highlight?: boolean;
}

const copy = {
  total: ["총", "Total"],
  average: ["평균", "Average"],
  max: ["최고", "Maximum"],
  chart: ["막대 그래프 차트", "Bar chart"],
  summary: [
    "{title} - 총 {count}개 항목, 최대값 {max}",
    "{title} - items: {count}, maximum: {max}",
  ],
  suffix: ["차트", "chart"],
} as const;
/**
 * BarChart 컴포넌트의 props / BarChart component props
 * @typedef {Object} BarChartProps
 * @property {BarChartData[]} data - 차트 데이터 배열 / Chart data array
 * @property {string} [title] - 차트 제목 / Chart title
 * @property {number} [height=200] - 차트 높이 (px) / Chart height (px)
 * @property {boolean} [showValues=true] - 값 표시 여부 / Show values
 * @property {boolean} [showLabels=true] - 라벨 표시 여부 / Show labels
 * @property {number} [maxValue] - 최대값 (자동 계산 시 생략) / Maximum value (omit for auto-calculation)
 * @property {"neutral" | "blue" | "purple" | "green" | "orange" | "red" | "indigo" | "pink" | "gray"} [colorScheme="neutral"] - 색상 스킴 / Color scheme
 * @property {"default" | "gradient"} [variant="default"] - 차트 스타일 변형 / Chart style variant
 * @property {boolean} [showGrid=true] - 그리드 표시 여부 / Show grid
 * @property {boolean} [showTooltip] - 툴팁 표시 여부 / Show tooltip
 * @property {string} [dot] - dot 유틸리티 스트링 / dot utility string
 */
export interface BarChartProps
  extends ChartUnit, React.HTMLAttributes<HTMLDivElement> {
  /** Overrides built-in text. Explicit content props take precedence. */
  labels?: LabelOverrides<typeof copy>;
  locale?: string;
  data: BarChartData[];
  title?: string;
  height?: number;
  /** Maximum painted width in pixels. The whole column remains interactive. */
  maxBarWidth?: number;
  /** Projected side in pixels (0–12). Zero paints flat bars. */
  depth?: number;
  showValues?: boolean;
  showLabels?: boolean;
  maxValue?: number;
  colorScheme?:
    | "neutral"
    | "blue"
    | "purple"
    | "green"
    | "orange"
    | "red"
    | "indigo"
    | "pink"
    | "gray";
  variant?: "default" | "gradient";
  showGrid?: boolean;
  showTooltip?: boolean;
  dot?: string;
}

// Color scheme maps — using explicit hex values to avoid Tailwind class resolution issues
const colorSchemeValues = {
  neutral: {
    default: chartTone(60),
    gradient: [chartTone(80), chartTone(50)],
    highlight: [ink, chartTone(75)],
  },
  blue: {
    default: "#6366f1",
    gradient: ["#6366f1", "#0891b2"],
    highlight: ["#0891b2", "#0e7490"],
  },
  purple: {
    default: "#a855f7",
    gradient: ["#a855f7", "#9333ea"],
    highlight: ["#9333ea", "#7e22ce"],
  },
  green: {
    default: "#22c55e",
    gradient: ["#22c55e", "#16a34a"],
    highlight: ["#16a34a", "#15803d"],
  },
  orange: {
    default: "#f97316",
    gradient: ["#f97316", "#ea580c"],
    highlight: ["#ea580c", "#c2410c"],
  },
  red: {
    default: "#ef4444",
    gradient: ["#ef4444", "#dc2626"],
    highlight: ["#dc2626", "#b91c1c"],
  },
  indigo: {
    default: "#6366f1",
    gradient: ["#6366f1", "#4f46e5"],
    highlight: ["#4f46e5", "#4338ca"],
  },
  pink: {
    default: "#ec4899",
    gradient: ["#ec4899", "#db2777"],
    highlight: ["#db2777", "#be185d"],
  },
  gray: {
    default: "#6b7280",
    gradient: ["#6b7280", "#4b5563"],
    highlight: ["#4b5563", "#374151"],
  },
};

/**
 * BarChart 컴포넌트
 *
 * 막대 차트를 표시하는 컴포넌트입니다.
 * 다양한 색상 스킴과 그라디언트 스타일을 지원합니다.
 *
 * Bar chart component that displays data in bar format.
 * Supports various color schemes and gradient styles.
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * <BarChart
 *   data={[
 *     { label: "월", value: 100 },
 *     { label: "화", value: 200 },
 *     { label: "수", value: 150 }
 *   ]}
 *   title="주간 매출"
 * />
 *
 * @example
 * // 커스텀 색상 및 강조 / Custom color and highlight
 * <BarChart
 *   data={[
 *     { label: "1월", value: 1000, highlight: true },
 *     { label: "2월", value: 1200 },
 *     { label: "3월", value: 1500 }
 *   ]}
 *   colorScheme="green"
 *   variant="gradient"
 *   showTooltip
 * />
 *
 * @param {BarChartProps} props - BarChart 컴포넌트의 props / BarChart component props
 * @param {React.Ref<HTMLDivElement>} ref - div 요소 ref / div element ref
 * @returns {JSX.Element} BarChart 컴포넌트 / BarChart component
 */
export const BarChart = React.forwardRef<HTMLDivElement, BarChartProps>(
  (
    {
      unit,
      locale = "ko-KR",
      labels,
      data,
      title,
      maxBarWidth,
      depth: requestedDepth = 5,
      height = 200,
      showValues = true,
      showLabels = true,
      maxValue,
      colorScheme = "neutral",
      variant = "default",
      showGrid = true,
      showTooltip = true,
      dot,
      style,
      onKeyDown,
      onBlur,
      ...props
    },
    ref,
  ) => {
    const depth = Number.isFinite(requestedDepth)
      ? Math.min(12, Math.max(0, requestedDepth))
      : 0;
    const format = (n: number) => chartValue(n, locale, unit);
    const t = dashboardLabels(copy, locale, labels);
    const colors = colorSchemeValues[colorScheme];

    // 성능 최적화: max 값 계산을 useMemo로 메모이제이션
    // Performance optimization: Memoize max value calculation with useMemo
    const max = React.useMemo(() => {
      return maxValue || Math.max(...data.map((d) => d.value), 1);
    }, [maxValue, data]);

    // The scale ceiling can differ from the maximum present in the data.
    const dataMax = React.useMemo(
      () => (data.length > 0 ? Math.max(...data.map((item) => item.value)) : 0),
      [data],
    );

    const chartLabel = t("summary").replace(
      /\{(title|count|max)\}/g,
      (_, key) =>
        key === "title"
          ? title
            ? `${title} ${t("suffix")}`
            : t("chart")
          : key === "count"
            ? String(data.length)
            : format(dataMax),
    );
    const [hoveredIndex, setHoveredIndex] = React.useState<number | null>(null);
    const keyboardSelection = React.useRef(false);
    const columns = React.useRef<HTMLDivElement>(null);
    const plotHeight = Math.max(0, height - 40);
    const inspectable = showTooltip && data.length > 0;
    // A non-interactive chart only needs a tab stop when the plot can scroll.
    const [scrollable, setScrollable] = React.useState(false);
    React.useEffect(() => {
      const row = columns.current;
      if (inspectable || !row) return;
      const measure = () => setScrollable(row.scrollWidth > row.clientWidth);
      measure();
      if (typeof ResizeObserver === "undefined") return;
      const observer = new ResizeObserver(measure);
      observer.observe(row);
      for (const column of Array.from(row.children)) observer.observe(column);
      return () => observer.disconnect();
    }, [inspectable, data.length, showValues]);
    // Discard lost columns before a later dataset can reuse their index.
    if (
      hoveredIndex !== null &&
      (!inspectable || hoveredIndex >= data.length)
    ) {
      setHoveredIndex(null);
    }
    const selected = hoveredIndex === null ? undefined : data[hoveredIndex];
    const description = data
      .map((item) => item.label + ": " + format(item.value))
      .join(", ");

    return (
      <div
        ref={ref}
        role="img"
        aria-label={chartLabel}
        aria-description={description || undefined}
        tabIndex={inspectable || scrollable ? 0 : undefined}
        onBlur={(event) => {
          onBlur?.(event);
          keyboardSelection.current = false;
          setHoveredIndex(null);
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.defaultPrevented) return;
          const row = columns.current;
          if (!inspectable) {
            if (
              row &&
              scrollable &&
              (event.key === "ArrowLeft" || event.key === "ArrowRight")
            ) {
              event.preventDefault();
              row.scrollLeft +=
                (event.key === "ArrowRight" ? 1 : -1) * row.clientWidth * 0.8;
            }
            return;
          }
          if (event.key === "Escape") {
            setHoveredIndex(null);
            return;
          }
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          keyboardSelection.current = true;
          const step = event.key === "ArrowRight" ? 1 : -1;
          const next =
            hoveredIndex === null
              ? step === 1
                ? 0
                : data.length - 1
              : (hoveredIndex + step + data.length) % data.length;
          setHoveredIndex(next);
          const column = row?.children[next] as HTMLElement | undefined;
          if (row && column && row.scrollWidth > row.clientWidth) {
            // The positioned row is the offset parent, even inside a scaled card.
            const left = column.offsetLeft;
            const right = left + column.offsetWidth;
            if (left < row.scrollLeft) row.scrollLeft = left;
            else if (right > row.scrollLeft + row.clientWidth)
              row.scrollLeft = right - row.clientWidth;
          }
        }}
        style={mergeStyles(chartFrame, resolveDot(dot), style)}
        {...props}
        className={[recipe.id, props.className].filter(Boolean).join(" ")}
      >
        {recipe.resource}
        {title && (
          <h3 style={chartTitle}>
            {title}
            {unit && (
              <small style={{ fontWeight: 400, color: chartMuted }}>
                {" "}
                ({unit.trim()})
              </small>
            )}
          </h3>
        )}

        <div className="hua-bar-chart-plot" aria-hidden="true">
          {/* 그리드 라인 */}
          {showGrid && (
            <div
              style={{
                position: "absolute",
                inset: showValues ? "16px 0 auto" : "0 0 auto",
                height: plotHeight,
                pointerEvents: "none",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              {[0, 25, 50, 75, 100].map((percent) => (
                <div key={percent} className="hua-bar-chart-grid-line" />
              ))}
            </div>
          )}

          {/* Keep each value and its unit together. Only the plot scrolls. */}
          <div
            ref={columns}
            tabIndex={-1}
            style={{
              position: "relative",
              display: "grid",
              gridAutoFlow: "column",
              gridAutoColumns: showValues
                ? "minmax(max-content, 1fr)"
                : "minmax(0, 1fr)",
              alignItems: "end",
              gap: "min(1.5%,12px)",
              overflowX: "auto",
            }}
          >
            {data.map((item, index) => {
              const barHeight =
                max > 0
                  ? Math.min(1, Math.max(0, item.value / max)) * plotHeight
                  : 0;
              const isHighlighted = item.highlight || hoveredIndex === index;
              const stops = isHighlighted ? colors.highlight : colors.gradient;
              const barColor =
                item.color ??
                (isHighlighted ? colors.highlight[0] : colors.default);
              return (
                <div
                  key={index}
                  className="hua-bar-chart-column"
                  onPointerUp={(event) => {
                    if (event.pointerType === "touch" && inspectable) {
                      keyboardSelection.current = false;
                      setHoveredIndex(index);
                    }
                  }}
                  onMouseEnter={
                    inspectable
                      ? () => {
                          if (!keyboardSelection.current)
                            setHoveredIndex(index);
                        }
                      : undefined
                  }
                  onMouseMove={() => {
                    if (inspectable && keyboardSelection.current) {
                      keyboardSelection.current = false;
                      setHoveredIndex(index);
                    }
                  }}
                  onMouseLeave={() => {
                    if (!keyboardSelection.current) setHoveredIndex(null);
                  }}
                >
                  {/* 값 표시 */}
                  {showValues && (
                    <div
                      style={{
                        fontSize: "0.75rem",
                        fontWeight: 500,
                        lineHeight: "16px",
                        whiteSpace: "nowrap",
                        color:
                          hoveredIndex === index
                            ? "var(--color-foreground, #111827)"
                            : "var(--color-muted-foreground, #6b7280)",
                      }}
                    >
                      {title
                        ? chartValue(item.value, locale)
                        : format(item.value)}
                    </div>
                  )}

                  {/* 막대 */}
                  <div
                    style={{
                      position: "relative",
                      width: "100%",
                      height: plotHeight,
                      display: "flex",
                      justifyContent: "center",
                      alignItems: "flex-end",
                    }}
                  >
                    <div
                      style={{
                        width: "100%",
                        maxWidth: barWidthLimit(maxBarWidth, 48),
                        position: "relative",
                        borderRadius: depth > 0 ? 0 : "2px 2px 0 0",
                        backgroundColor: barColor,
                        backgroundImage:
                          !item.color && variant === "gradient"
                            ? `linear-gradient(${stops[0]}, ${stops[1]})`
                            : undefined,
                        minHeight:
                          item.value > 0 && plotHeight >= 4 ? "4px" : 0,
                        height: barHeight,
                        ...(depth > 0
                          ? {
                              clipPath:
                                "polygon(0 var(--hua-bar-y),var(--hua-bar-x) 0,100% 0,100% calc(100% - var(--hua-bar-y)),calc(100% - var(--hua-bar-x)) 100%,0 100%)",
                              "--hua-bar-x": "min(" + depth + "px, 28%)",
                              "--hua-bar-y":
                                "min(" +
                                depth * 0.55 +
                                "px, " +
                                barWidthLimit(maxBarWidth, 48) * 0.15 +
                                "px, 22%)",
                            }
                          : {}),
                      }}
                    >
                      {depth > 0 && (
                        <>
                          <div className="hua-bar-chart-top" />
                          <div className="hua-bar-chart-side" />
                        </>
                      )}
                    </div>
                  </div>

                  {/* 라벨 */}
                  {showLabels && (
                    <div
                      title={item.label}
                      style={{
                        fontSize: "0.75rem",
                        fontWeight: 500,
                        width: "100%",
                        contain: "inline-size",
                        textAlign: "center",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        height: 24,
                        lineHeight: "24px",
                        color: isHighlighted ? ink : chartMuted,
                      }}
                    >
                      {item.label}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {inspectable && (
          <div className="hua-bar-chart-reading">
            {selected
              ? selected.label + ": " + format(selected.value)
              : "\u00a0"}
          </div>
        )}

        {/* 하단 통계 */}
        {data.length > 0 && (
          <div className="hua-bar-chart-stats">
            <div>
              {t("total")}:{" "}
              {format(data.reduce((sum, item) => sum + item.value, 0))}
            </div>
            <div>
              {t("average")}:{" "}
              {format(
                Math.round(
                  data.reduce((sum, item) => sum + item.value, 0) / data.length,
                ),
              )}
            </div>
            <div>
              {t("max")}: {format(dataMax)}
            </div>
          </div>
        )}
      </div>
    );
  },
);

BarChart.displayName = "BarChart";
