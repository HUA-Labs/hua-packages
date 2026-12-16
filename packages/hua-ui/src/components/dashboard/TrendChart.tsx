"use client";

import { trendDefaults } from "./chart-defaults";
import { trendPath, ripplePath, horizontalPath, flowPath } from "./paths";
import React from "react";
import { surface } from "./card-colors";
import { chartMuted, chartTone, chartFrame } from "./chart-style";
import { useChartInspection } from "./useChartInspection";
import { mergeStyles, resolveDot } from "../../hooks/useDotMap";
import { webRecipeStyle } from "../web-recipe-style";

const recipe = webRecipeStyle("trend-chart", {}, [
  [
    " .hua-trend-chart-grid",
    { position: "absolute", inset: "5px 0 25px", pointerEvents: "none" },
  ],
  [
    " .hua-trend-chart-series",
    {
      position: "absolute",
      inset: 0,
      overflow: "visible",
      height: "100%",
      width: "100%",
    },
  ],
  [
    " .hua-trend-chart-dots",
    { position: "absolute", inset: 0, overflow: "visible" },
  ],
]);

export type TrendSeriesPalette = "approval" | "settlement" | "custom";

/**
 * 트렌드 시리즈 인터페이스
 * @typedef {Object} TrendSeries
 * @property {string} label - 시리즈 라벨
 * @property {number[]} data - 데이터 배열
 * @property {string} [color] - 커스텀 색상
 * @property {boolean} [area] - 영역 채우기 여부
 */
export interface TrendSeries {
  label: string;
  data: number[];
  color?: string;
  area?: boolean;
  curve?: "linear" | "ripple" | "flow" | "horizontal";
  /** Handle length from 0 to 1. Horizontal uses half the interval at 1. */
  smooth?: number;
  /** Area opacity at its highest point, capped at 0.4. */
  fade?: number;
  strokeColor?: string;
  strokeWidth?: number;
  dotStrokeWidth?: number;
  unit?: string;
}

/**
 * TrendChart 컴포넌트의 props / TrendChart component props
 * @typedef {Object} TrendChartProps
 * @property {TrendSeries[]} series - 시리즈 배열 / Series array
 * @property {string[]} categories - 카테고리 배열 / Categories array
 * @property {TrendSeriesPalette} [palette] - 색상 팔레트 / Color palette
 * @property {number} [height=200] - 차트 높이 (px) / Chart height (px)
 * @property {boolean} [showLegend=true] - 범례 표시 여부 / Show legend
 * @property {boolean} [showDots=true] - 점 표시 여부 / Show dots
 * @property {boolean} [showTooltip=true] - 툴팁 표시 여부 / Show tooltip
 * @property {string} [dot] - dot 유틸리티 스트링 / dot utility string
 */
export interface TrendChartProps extends React.HTMLAttributes<HTMLDivElement> {
  series: TrendSeries[];
  categories: string[];
  palette?: TrendSeriesPalette;
  height?: number;
  showLegend?: boolean;
  showDots?: boolean;
  showTooltip?: boolean;
  /** English for en/en-*, otherwise Korean. */
  locale?: string;
  dot?: string;
}

const PRESET_PALETTES: Record<TrendSeriesPalette, string[]> = {
  approval: ["#168349", "#ba590e", "#ce3636"],
  settlement: ["#6366f1", "#107cad", "#0d8179"],
  custom: ["#107cad"],
};

/**
 * TrendChart 컴포넌트
 *
 * 트렌드 데이터를 선 그래프로 표시하는 컴포넌트입니다.
 * 여러 시리즈를 동시에 표시할 수 있으며, 영역 채우기 옵션을 제공합니다.
 *
 * Line chart component that displays trend data.
 * Can display multiple series simultaneously with area fill option.
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * <TrendChart
 *   series={[
 *     { label: "승인", data: [10, 20, 15, 30, 25] },
 *     { label: "거부", data: [5, 10, 8, 15, 12] }
 *   ]}
 *   categories={["월", "화", "수", "목", "금"]}
 *   palette="approval"
 * />
 *
 * @example
 * // 영역 채우기와 커스텀 색상 / Area fill and custom color
 * <TrendChart
 *   series={[
 *     { label: "정산", data: [100, 200, 150], area: true, color: "#6366f1" }
 *   ]}
 *   categories={["1월", "2월", "3월"]}
 *   palette="settlement"
 *   showDots={true}
 *   showTooltip={true}
 * />
 *
 * @param {TrendChartProps} props - TrendChart 컴포넌트의 props / TrendChart component props
 * @returns {JSX.Element} TrendChart 컴포넌트 / TrendChart component
 */
export const TrendChart: React.FC<TrendChartProps> = ({
  series,
  categories,
  palette,
  height = 200,
  showLegend = true,
  showDots = true,
  showTooltip = trendDefaults.showTooltip,
  dot,
  style,
  locale = "ko-KR",
  ...props
}) => {
  const uid = React.useId();
  const paletteColors = palette
    ? PRESET_PALETTES[palette]
    : [chartTone(96), chartTone(60), chartTone(78)];
  const safeCategories = categories.length > 0 ? categories : ["—"];
  const count = Math.max(
    safeCategories.length,
    ...series.map((s) => s.data.length),
  );
  // A point sits in the center of its label column, including both endpoints.
  const inset = count === 1 ? 0 : 50 / count;

  const values = series.flatMap((s) => s.data);
  const minValue = Math.min(0, ...values);
  const peak = Math.max(...values, 10);
  const step = 10 ** Math.floor(Math.log10(peak / 4));
  const ceiling = Math.ceil(peak / 4 / step) * step * 4;
  const maxValue = peak === 10 || !Number.isFinite(ceiling) ? peak : ceiling;
  // Scale before subtraction when opposite extremes could overflow.
  const scale = Math.max(maxValue, -minValue);
  const high = maxValue / scale;
  const low = minValue / scale;
  const percentY = (value: number) =>
    ((high - value / scale) / (high - low)) * 100;
  const tick = (i: number) =>
    i === 0
      ? maxValue
      : i === 4
        ? minValue
        : maxValue * ((4 - i) / 4) + minValue * (i / 4);
  const dataMax = values.length > 0 ? Math.max(...values) : 0;

  const english = /^en(?:-|$)/i.test(locale);
  const numberLocale = english ? "en-US" : "ko-KR";
  const formatPlotValue = (value: number) =>
    Math.abs(value) >= 1e15
      ? value.toLocaleString(numberLocale, {
          notation: "scientific",
          maximumSignificantDigits: 15,
        })
      : value.toLocaleString(numberLocale);
  const inspection = useChartInspection(
    showTooltip && values.length ? count : 0,
    props,
  );
  const active = inspection.index;
  const selected = active === null ? undefined : series[0]?.data[active];
  const axisX = active === null ? 0 : ((active + 0.5) * 100) / count;
  const axisY = selected === undefined ? 0 : percentY(selected);
  const plotHeight = Math.max(0, height - 30); // 5px top and 25px below the plot
  const above = (axisY / 100) * plotHeight;
  const below = plotHeight - above;
  const offset = above < below ? "12px" : "calc(-100% - 12px)";
  const guideColor = series[0]?.color || paletteColors[0];
  const readout =
    active === null
      ? ""
      : [
          categories[active] || String(active + 1),
          ...series.flatMap((s) =>
            s.data[active] === undefined
              ? []
              : [
                  s.label +
                    ": " +
                    s.data[active].toLocaleString(numberLocale) +
                    (s.unit ?? ""),
                ],
          ),
        ].join(" · ");
  const chartLabel = english
    ? `Trend chart - ${series.length} series, ${categories.length} categories, maximum ${dataMax.toLocaleString(numberLocale)}`
    : series.length > 0
      ? `트렌드 차트 - ${series.length}개 시리즈, ${categories.length}개 카테고리, 최대값 ${dataMax.toLocaleString(numberLocale)}`
      : `트렌드 차트 - ${categories.length}개 카테고리`;

  return (
    <div
      role="img"
      aria-label={chartLabel}
      style={mergeStyles(
        {
          overflowWrap: "anywhere",
          ...chartFrame,
        },
        resolveDot(dot),
        style,
      )}
      {...props}
      className={[recipe.id, props.className].filter(Boolean).join(" ")}
      {...inspection.root}
      aria-description={
        [props["aria-description"], readout].filter(Boolean).join(" · ") ||
        undefined
      }
    >
      {recipe.resource}
      <div
        {...inspection.plot}
        style={{
          position: "relative",
          height,
          marginLeft: "min(25%, 3.5rem)",
          marginRight: 4,
        }}
      >
        <div aria-hidden className="hua-trend-chart-grid">
          {[0, 1, 2, 3, 4].map((i) => (
            <div
              key={i}
              style={{
                position: "absolute",
                top: i * 25 + "%",
                width: "100%",
                height: 0,
              }}
            >
              <div
                style={{
                  borderTop:
                    "1px " +
                    (i === 4 ? "solid " : "dashed ") +
                    chartTone(i === 4 ? 24 : 14),
                }}
              />
              <span
                style={{
                  position: "absolute",
                  whiteSpace: "nowrap",
                  right: "calc(100% + 6px)",
                  maxWidth: "min(29%, 3rem)",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  top: 0,
                  transform: "translateY(-50%)",
                  fontSize: 12,
                  color: chartMuted,
                }}
              >
                {formatPlotValue(tick(i))}
              </span>
            </div>
          ))}
          {selected !== undefined && (
            <>
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  top: axisY + "%",
                  width: axisX + "%",
                  borderTop: "1px dashed " + guideColor,
                }}
              />
              <div
                style={{
                  position: "absolute",
                  left: axisX + "%",
                  top: axisY + "%",
                  bottom: 0,
                  borderLeft: "1px dashed " + guideColor,
                }}
              />
              <div
                style={{
                  position: "absolute",
                  zIndex: 1,
                  background: guideColor,
                  color: surface,
                  padding: "4px 8px",
                  borderRadius: 4,
                  maxWidth: "100%",
                  boxSizing: "border-box",
                  overflowWrap: "anywhere",
                  fontSize: 13,
                  fontWeight: 600,
                  width: "max-content",
                  left: axisX + "%",
                  top: axisY + "%",
                  // Anchor the same fraction of the label and plot. Clamp
                  // the vertical offset using the label's own height.
                  transform: `translate(-${axisX}%, clamp(${-above}px, ${offset}, calc(${below}px - 100%)))`,
                }}
              >
                {formatPlotValue(selected)}
                {series[0]?.unit}
              </div>
            </>
          )}
        </div>
        {series.map((s, index) => {
          const color = s.color || paletteColors[index % paletteColors.length];
          const points = s.data.map((point, i) => ({
            x: count === 1 ? 50 : (i / (count - 1)) * 100,
            y: percentY(point),
            value: point,
            label: categories[i] ?? String(i + 1),
          }));

          if (points.length === 0) {
            return null;
          }

          const curve = s.curve ?? trendDefaults.curve;
          const flow = curve === "flow" || curve === "horizontal";
          const fade = Number.isFinite(s.fade)
            ? Math.min(trendDefaults.maxFade, Math.max(0, s.fade!))
            : trendDefaults.fade;
          const strength = Number.isFinite(s.smooth)
            ? Math.max(0, Math.min(1, s.smooth!))
            : curve === "horizontal"
              ? trendDefaults.smooth
              : 1;
          const draw =
            {
              linear: trendPath,
              horizontal: horizontalPath,
              flow: flowPath,
              ripple: ripplePath,
            }[curve] ?? trendPath;
          const pathData = draw(points, strength);
          const grad = uid + "-area-" + index;
          const areaData = `${pathData} L ${points[points.length - 1].x},100 L ${points[0].x},100 Z`;

          return (
            <div
              key={index}
              style={{
                position: "absolute",
                inset: `5px ${inset}% 25px`,
                pointerEvents: "none",
              }}
            >
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="hua-trend-chart-series"
              >
                <defs>
                  <linearGradient id={grad} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor={color} stopOpacity={fade} />
                    {flow && (
                      <stop
                        offset=".55"
                        stopColor={color}
                        stopOpacity={fade * 0.25}
                      />
                    )}
                    <stop offset="1" stopColor={color} stopOpacity={0} />
                  </linearGradient>
                </defs>
                {(s.area ?? (series.length === 1 && points.length > 1)) && (
                  <path
                    d={areaData}
                    fill={"url(#" + grad + ")"}
                    stroke="none"
                  />
                )}
                <path
                  d={pathData}
                  fill="none"
                  stroke={s.strokeColor ?? color}
                  strokeWidth={s.strokeWidth ?? 2.25}
                  vectorEffect="non-scaling-stroke"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </svg>
              {(showDots || active !== null) && (
                <svg
                  width="100%"
                  height="100%"
                  className="hua-trend-chart-dots"
                >
                  {points.map((p, i) => (
                    <circle
                      key={`${s.label}-${i}`}
                      cx={p.x + "%"}
                      cy={p.y + "%"}
                      r={
                        active === i ? 5.5 : showDots ? (flow ? 3.45 : 3.3) : 0
                      }
                      pointerEvents="none"
                      fill={active === i || flow ? color : surface}
                      stroke={
                        active === i || flow
                          ? surface
                          : (s.strokeColor ?? color)
                      }
                      strokeWidth={
                        active === i ? 2.5 : (s.dotStrokeWidth ?? 1.9)
                      }
                    >
                      {showTooltip && (
                        <title>{`${s.label} · ${p.label}: ${p.value.toLocaleString(numberLocale)}${s.unit ?? ""}`}</title>
                      )}
                    </circle>
                  ))}
                </svg>
              )}
            </div>
          );
        })}
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            display: "grid",
            gridTemplateColumns: `repeat(${count},minmax(0,1fr))`,
            fontSize: "0.75rem",
            lineHeight: "18px",
            color: chartMuted,
          }}
        >
          {safeCategories.map((label, _idx) => (
            <div
              key={_idx}
              title={label}
              style={{
                overflow: "hidden",
                whiteSpace: "nowrap",
                textOverflow: "ellipsis",
                textAlign: "center",
                color: _idx === active ? guideColor : chartMuted,
                fontWeight: _idx === active ? 700 : 400,
              }}
            >
              {label}
            </div>
          ))}
        </div>
      </div>

      {showTooltip && series.length > 1 && (
        <div
          style={{
            minHeight: 26,
            fontSize: 13,
            marginTop: 10,
            textAlign: "center",
            fontWeight: 600,
            color: chartMuted,
          }}
        >
          {readout}
        </div>
      )}
      {showLegend && (
        <div
          style={{
            ...resolveDot("mt-4 gap-4"),
            display: "flex",
            flexWrap: "wrap",
            fontSize: "0.875rem",
            color: chartMuted,
          }}
          role="list"
          aria-label={english ? "Chart legend" : "차트 범례"}
        >
          {series.map((s, index) => {
            const color =
              s.color || paletteColors[index % paletteColors.length];
            return (
              <div
                key={index}
                role="listitem"
                style={{
                  display: "flex",
                  alignItems: "center",
                  ...resolveDot("gap-2"),
                }}
              >
                <span
                  style={{
                    display: "inline-block",
                    flexShrink: 0,
                    ...resolveDot("w-2 h-2 rounded-full"),
                    backgroundColor: color,
                  }}
                  aria-hidden="true"
                />
                <span>{s.label}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

TrendChart.displayName = "TrendChart";
