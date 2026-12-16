"use client";
import { type ChartUnit } from "./chart-value";

import { pieDefaults } from "./chart-defaults";
import { projectedGaps, roundedSector } from "./paths";
import React from "react";
import type { PieChartProps as PieOptions } from "../../lib/types/dashboard";
import { mergeStyles, resolveDot } from "../../hooks/useDotMap";
import { Button } from "../Button";
import { dashboardLabels, type LabelOverrides } from "./dashboard-labels";
import { chartShares } from "./chart-shares";
import { ink, surface } from "./card-colors";
import { chartFrame, chartTitle, chartTone, chartMuted } from "./chart-style";
import { webRecipeStyle } from "../web-recipe-style";

const recipe = webRecipeStyle("pie-chart", {}, [
  [
    " .hua-pie-chart-legend-key",
    {
      display: "inline-flex",
      alignItems: "center",
      gap: "8px",
      minWidth: 0,
      maxWidth: "100%",
    },
  ],
  [" .hua-pie-chart-label", { overflowWrap: "anywhere", minWidth: 0 }],
  [
    " .hua-pie-chart-figures",
    {
      display: "inline-flex",
      flexWrap: "wrap",
      justifyContent: "flex-end",
      alignItems: "center",
      gap: "8px",
      marginInlineStart: "auto",
      maxWidth: "100%",
    },
  ],
  [
    " .hua-pie-chart-amount",
    {
      fontWeight: 600,
      width: "max-content",
      maxWidth: "100%",
      whiteSpace: "normal",
      overflowWrap: "anywhere",
    },
  ],
  [
    " .hua-pie-chart-svg",
    { display: "block", width: "100%", overflow: "visible" },
  ],
]);

const copy = {
  chart: ["원형 차트", "Pie chart"],
  total: ["합계", "Total"],
  empty: ["표시할 데이터가 없습니다", "No data to display"],
} as const;
export interface PieChartProps
  extends ChartUnit, PieOptions, React.HTMLAttributes<HTMLDivElement> {
  compensateGap?: boolean;
  gap?: number;
  cornerRadius?: number;
  depth?: number;
  tilt?: number;
  startAngle?: number;
  locale?: string;
  labels?: LabelOverrides<typeof copy>;
  dot?: string;
}

/** Nonnegative shares. innerRadius is a percentage of the outer radius. */
export const PieChart = React.forwardRef<HTMLDivElement, PieChartProps>(
  function PieChart(
    {
      data,
      title,
      unit,
      locale = "ko-KR",
      labels,
      compensateGap = true,
      startAngle = 0,
      gap = pieDefaults.gap,
      cornerRadius = pieDefaults.cornerRadius,
      depth = pieDefaults.depth,
      tilt = pieDefaults.tilt,
      donut = false,
      innerRadius = 70,
      showLabels = true,
      showPercentage = true,
      showLegend = true,
      legendPosition = "bottom",
      dot,
      style,
      ...props
    },
    ref,
  ) {
    const uid = React.useId();
    if (!Number.isFinite(startAngle)) startAngle = 0;
    if (!Number.isFinite(depth)) depth = pieDefaults.depth;
    if (!Number.isFinite(gap)) gap = pieDefaults.gap;
    if (!Number.isFinite(cornerRadius)) cornerRadius = pieDefaults.cornerRadius;
    const t = dashboardLabels(copy, locale, labels);
    const [chosen, setChosen] = React.useState<string | null>(null);
    const [hover, setHover] = React.useState<string | null>(null);
    // A hidden legend removes both ways to clear an active slice.
    if (!showLegend && (chosen !== null || hover !== null)) {
      setChosen(null);
      setHover(null);
    }
    const { shares, total, usable, number } = chartShares(data, locale);
    const format = (n: number) => number.format(n) + (unit ?? "");
    const hole = donut
      ? Math.max(
          0,
          Math.min(90, Number.isFinite(innerRadius) ? innerRadius : 70),
        ) * 0.96
      : 0;
    const slices = shares.map(
      ({ item: { label, value }, start, end, fill, percentage }, index) => ({
        label,
        value,
        start,
        end,
        fill,
        percentage,
        key: index + "-" + label,
      }),
    );
    const active = slices.find((item) => item.key === (hover ?? chosen));
    // Orthographic rotation about the x-axis. Project z into the screen's y-axis.
    const angle =
      (Math.min(
        pieDefaults.maxTilt,
        Math.max(0, Number.isFinite(tilt) ? tilt : pieDefaults.tilt),
      ) *
        Math.PI) /
      180;
    const scaleY = Math.cos(angle);
    const rise = Math.min(40, Math.max(0, depth)) * Math.sin(angle);
    const layers = Math.ceil(rise * 1.65);
    const visible = slices.filter((s) => s.end > s.start);
    const gaps = compensateGap
      ? projectedGaps(visible, hole, gap, startAngle, scaleY, rise)
      : visible.map(() => gap);
    const textRoom = hole * scaleY - rise / 2;
    const textScale = Math.min(1, textRoom / 31);
    const horizontal = legendPosition === "left" || legendPosition === "right";
    const before = legendPosition === "top" || legendPosition === "left";
    const summary = slices
      .map((s) => s.label + " " + format(s.value))
      .join(", ");
    const center = format(active?.value ?? total);
    const legend = showLegend && (
      <div
        style={{
          flex: horizontal ? "1 1 150px" : undefined,
          minWidth: 0,
          display: "grid",
          alignContent: "center",
          gap: 2,
        }}
      >
        {slices.map((s) => (
          <Button
            key={s.key}
            type="button"
            unstyled
            aria-label={s.label + " " + format(s.value) + " " + s.percentage}
            aria-pressed={chosen === s.key}
            onMouseEnter={() => setHover(s.key)}
            onMouseLeave={() => setHover(null)}
            onClick={() => {
              setHover(null);
              setChosen((prev) => (prev === s.key ? null : s.key));
            }}
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: 8,
              font: "inherit",
              fontSize: 13,
              minHeight: 44,
              minWidth: 0,
              width: "100%",
              padding: "6px 8px",
              background: active === s ? chartTone(8) : "transparent",
              border: 0,
              borderRadius: 8,
              cursor: "pointer",
              color: ink,
              textAlign: "start",
            }}
          >
            <span className="hua-pie-chart-legend-key">
              <span
                aria-hidden="true"
                style={{
                  width: 10,
                  height: 10,
                  flexShrink: 0,
                  borderRadius: 3,
                  background: s.fill,
                }}
              />
              {showLabels && (
                <span className="hua-pie-chart-label">{s.label}</span>
              )}
            </span>
            <span className="hua-pie-chart-figures">
              <strong className="hua-pie-chart-amount">
                {format(s.value)}
              </strong>
              {showPercentage && (
                <span
                  style={{
                    color: active === s ? ink : chartMuted,
                    minWidth: "4ch",
                    textAlign: "end",
                    whiteSpace: "nowrap",
                  }}
                >
                  {s.percentage}
                </span>
              )}
            </span>
          </Button>
        ))}
      </div>
    );
    return (
      <div
        ref={ref}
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
        {!usable ? (
          <p role="status">{t("empty")}</p>
        ) : (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              flexDirection: horizontal ? "row" : "column",
              gap: 16,
            }}
          >
            {before && legend}
            <div
              style={{
                minWidth: 0,
                flex: horizontal ? "1 1 150px" : undefined,
                alignSelf: "center",
                width: "100%",
                maxWidth: 240,
                marginInline: "auto",
              }}
            >
              <svg
                viewBox="0 0 200 200"
                role="img"
                aria-label={(title ?? t("chart")) + " · " + summary}
                className="hua-pie-chart-svg"
              >
                <defs>
                  {visible.map((s, i) =>
                    s.value === total ? (
                      <circle
                        key={s.key}
                        id={uid + "-face-" + i}
                        cx={100}
                        cy={100}
                        r={(96 + hole) / 2}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={96 - hole}
                      />
                    ) : (
                      <path
                        key={s.key}
                        id={uid + "-face-" + i}
                        d={roundedSector(
                          s.start,
                          s.end,
                          hole,
                          gaps[i],
                          cornerRadius,
                          gaps[(i + 1) % visible.length],
                        )}
                        fill="currentColor"
                      />
                    ),
                  )}
                </defs>
                {Array.from({ length: layers + 1 }, (_, n) => {
                  const z = layers ? rise * (0.5 - n / layers) : 0;
                  return (
                    <g
                      key={n}
                      transform={`translate(0 ${100 + z}) scale(1 ${scaleY}) translate(0 -100) rotate(${startAngle} 100 100)`}
                    >
                      {visible.map((s, i) => {
                        const face =
                          active && active !== s
                            ? "color-mix(in srgb, " +
                              s.fill +
                              " 46%, " +
                              surface +
                              ")"
                            : s.fill;
                        const color =
                          n === layers
                            ? face
                            : "color-mix(in srgb, " + face + " 68%, #06102b)";
                        return (
                          <use
                            key={s.key}
                            href={"#" + uid + "-face-" + i}
                            data-face={n === layers ? "top" : "side"}
                            color={color}
                            onMouseEnter={() => showLegend && setHover(s.key)}
                            onMouseLeave={() => setHover(null)}
                            onClick={() => {
                              if (showLegend) {
                                setHover(null);
                                setChosen((prev) =>
                                  prev === s.key ? null : s.key,
                                );
                              }
                            }}
                            style={{
                              cursor: showLegend ? "pointer" : undefined,
                            }}
                          />
                        );
                      })}
                    </g>
                  );
                })}
                {hole >= 48 && textRoom > 12 && (
                  <g
                    textAnchor="middle"
                    fill={ink}
                    transform={`translate(100 100) scale(${textScale}) translate(-100 -100)`}
                  >
                    <text x="100" y="91" fontSize="12" fill={chartMuted}>
                      {active ? active.percentage : t("total")}
                    </text>
                    <text
                      x="100"
                      y="118"
                      fontSize={Math.min(
                        24,
                        (2 * hole) / (center.length * 0.72),
                      )}
                      fontWeight="600"
                    >
                      {center}
                    </text>
                  </g>
                )}
              </svg>
            </div>
            {!before && legend}
          </div>
        )}
      </div>
    );
  },
);
