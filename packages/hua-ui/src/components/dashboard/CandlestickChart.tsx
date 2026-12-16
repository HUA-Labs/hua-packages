"use client";

import React from "react";
import { mergeStyles, resolveDot } from "../../hooks/useDotMap";
import {
  chartFrame,
  chartMuted,
  chartTitle,
  chartTone,
  barWidthLimit,
} from "./chart-style";
import { useChartInspection } from "./useChartInspection";
import { candleLayout, type CandlestickDatum } from "./candlestick-layout";
import { ink } from "./card-colors";
import { webRecipeStyle } from "../web-recipe-style";

const recipe = webRecipeStyle("candlestick", {}, [
  [
    " .hua-candlestick-readings",
    {
      display: "flex",
      flexWrap: "wrap",
      alignItems: "baseline",
      gap: "4px 14px",
      fontSize: "13px",
      lineHeight: 1.6,
    },
  ],
  [
    " .hua-candlestick-grid",
    {
      display: "grid",
      gridTemplateColumns: "minmax(0, 1fr) min(34%, 84px)",
      columnGap: "6px",
      direction: "ltr",
      marginTop: "8px",
    },
  ],
  [
    " .hua-candlestick-plot",
    { minWidth: 0, cursor: "crosshair", touchAction: "pan-y" },
  ],
  [" .hua-candlestick-svg", { display: "block" }],
]);

export interface CandlestickChartProps extends React.HTMLAttributes<HTMLDivElement> {
  data: readonly CandlestickDatum[];
  upColor?: string;
  downColor?: string;
  hollowUp?: boolean;
  /** Maximum body and volume width in CSS pixels. */
  maxBarWidth?: number;
  wickWidth?: number;
  /** Plot height in CSS pixels, minimum 120. */
  height?: number;
  showVolume?: boolean;
  locale?: string;
  dot?: string;
}

export const CandlestickChart = React.forwardRef<
  HTMLDivElement,
  CandlestickChartProps
>(function CandlestickChart(
  {
    data,
    upColor = "#0d9488",
    downColor = "#e04b58",
    hollowUp = false,
    maxBarWidth,
    wickWidth,
    height = 260,
    showVolume = true,
    locale,
    title,
    dot,
    style,
    ...props
  },
  ref,
) {
  const en = /^en(-|$)/i.test(locale ?? props.lang ?? "ko");
  const name = title || (en ? "Candlestick chart" : "캔들 차트");
  const number = React.useMemo(
    () =>
      new Intl.NumberFormat(en ? "en-US" : "ko-KR", {
        maximumSignificantDigits: 17,
      }),
    [en],
  );
  const box = React.useRef<HTMLDivElement>(null);
  const [width, setWidth] = React.useState(320);
  const h = Math.max(120, barWidthLimit(height, 260));
  const layout = React.useMemo(
    () =>
      candleLayout(data, width, h, showVolume, barWidthLimit(maxBarWidth, 24)),
    [data, width, h, showVolume, maxBarWidth],
  );
  React.useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      if (el.clientWidth) setWidth(el.clientWidth);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [layout.state]);
  const { root, index, plot } = useChartInspection(
    layout.state === "ready" ? data.length : 0,
    props,
  );
  const heading = title && <h3 style={chartTitle}>{title}</h3>;
  const frame = mergeStyles(
    chartFrame,
    { overflowWrap: "anywhere" },
    resolveDot(dot),
    style,
  );
  if (layout.state !== "ready")
    return (
      <div {...props} ref={ref} style={frame}>
        {heading}
        <p role="status">
          {layout.state === "empty"
            ? en
              ? "No data"
              : "데이터가 없습니다"
            : en
              ? "Invalid candle data"
              : "캔들 데이터가 올바르지 않습니다"}
        </p>
      </div>
    );
  const { columns, barWidth: w, hasVolume, priceHeight } = layout;
  const selected = columns[index ?? columns.length - 1];
  const d = data[index ?? data.length - 1];
  const values = [d.open, d.high, d.low, d.close];
  const labels = en
    ? ["Open", "High", "Low", "Close", "Volume"]
    : ["시가", "고가", "저가", "종가", "거래량"];
  const readings = values.map((v, i) => labels[i] + " " + number.format(v));
  if (hasVolume)
    readings.push(
      labels[4] +
        " " +
        (d.volume === undefined ? "—" : number.format(d.volume)),
    );
  const direction =
    d.close === d.open
      ? en
        ? "Flat"
        : "보합"
      : d.close > d.open
        ? en
          ? "Up"
          : "상승"
        : en
          ? "Down"
          : "하락";
  const dateCount = Math.min(data.length, Math.max(2, Math.floor(width / 56)));
  const tick = { color: chartMuted, fontSize: 12, lineHeight: 1.5 } as const;
  const edge = Math.min(barWidthLimit(wickWidth, 1.5), w);
  return (
    <div
      role="group"
      aria-label={name}
      aria-description={[d.date, ...readings, direction].join(", ")}
      {...props}
      className={[recipe.id, props.className].filter(Boolean).join(" ")}
      {...root}
      ref={ref}
      style={frame}
    >
      {recipe.resource}
      {heading}
      <div className="hua-candlestick-readings">
        <strong>{d.date}</strong>
        <span>{direction}</span>
        {readings.map((text, i) => (
          <span key={i}>{text}</span>
        ))}
      </div>
      <div style={{ ...tick, marginTop: 12 }}>
        {en ? "Range" : "가격 범위"} {number.format(layout.low)} –{" "}
        {number.format(layout.high)}
      </div>
      <div className="hua-candlestick-grid">
        <div
          ref={box}
          {...plot}
          onPointerLeave={(event) => {
            // The axis grid sits between the plot and the keyboard focus owner.
            if (
              !event.currentTarget
                .closest('[role="group"]')
                ?.matches(":focus-visible")
            )
              plot.onPointerLeave?.(event);
          }}
          className="hua-candlestick-plot"
        >
          <svg
            aria-hidden="true"
            width="100%"
            height={h}
            viewBox={`0 0 ${width} ${h}`}
            preserveAspectRatio="none"
            className="hua-candlestick-svg"
          >
            {[0, 0.25, 0.5, 0.75, 1].map((t) => (
              <line
                key={t}
                x2={width}
                y1={6 + t * (priceHeight - 12)}
                y2={6 + t * (priceHeight - 12)}
                stroke={chartTone(12)}
              />
            ))}
            {hasVolume && (
              <line
                x2={width}
                y1={priceHeight + 8}
                y2={priceHeight + 8}
                stroke={chartTone(24)}
              />
            )}
            {columns.map((c, i) => {
              const row = data[i];
              const up = row.close > row.open;
              const color =
                row.close === row.open ? ink : up ? upColor : downColor;
              const hollow = up && hollowUp && c.body >= 1;
              const border = hollow ? Math.min(1.5, w / 3, c.body / 3) : 0;
              return (
                <g key={i} fill={color}>
                  <line
                    x1={c.x}
                    x2={c.x}
                    y1={c.high}
                    y2={hollow ? c.top : c.low}
                    stroke={color}
                    strokeWidth={edge}
                  />
                  {hollow && (
                    <line
                      x1={c.x}
                      x2={c.x}
                      y1={c.top + c.body}
                      y2={c.low}
                      stroke={color}
                      strokeWidth={edge}
                    />
                  )}
                  {c.body < 1 ? (
                    <line
                      x1={c.x - w / 2}
                      x2={c.x + w / 2}
                      y1={c.close}
                      y2={c.close}
                      stroke={color}
                      strokeWidth={1.5}
                    />
                  ) : (
                    <rect
                      x={c.x - (w - border) / 2}
                      y={c.top + border / 2}
                      width={w - border}
                      height={c.body - border}
                      fill={hollow ? "none" : color}
                      stroke={color}
                      strokeWidth={border}
                    />
                  )}
                  {c.volume > 0 && (
                    <rect
                      x={c.x - w / 2}
                      width={w}
                      y={h - c.volume}
                      height={c.volume}
                      opacity={0.6}
                    />
                  )}
                </g>
              );
            })}

            <g stroke={ink} strokeDasharray="4 3" pointerEvents="none">
              <line x1={selected.x} x2={selected.x} y2={h} />
              <line x2={width} y1={selected.close} y2={selected.close} />
            </g>
          </svg>
        </div>
        <div
          aria-hidden="true"
          style={{
            ...tick,
            position: "relative",

            fontVariantNumeric: "tabular-nums",
          }}
        >
          {[
            [d.close, selected.close],
            [layout.high, 6],
            [layout.high / 2 + layout.low / 2, priceHeight / 2],
            [layout.low, priceHeight - 6],
          ].map(([value, y], i) => {
            if (
              i &&
              (layout.high === layout.low || Math.abs(y - selected.close) < 22)
            )
              return null;
            const text = number.format(value);
            return (
              <span
                key={i}
                title={text}
                style={{
                  position: "absolute",
                  top: y - 10,
                  left: 0,
                  right: 0,
                  lineHeight: "20px",
                  textAlign: "center",
                  overflow: "hidden",
                  whiteSpace: "nowrap",
                  textOverflow: "ellipsis",
                  ...(i === 0 && {
                    backgroundColor: ink,
                    color: "var(--color-card, white)",
                    borderRadius: 3,
                  }),
                }}
              >
                {text.length > 9 ? value.toExponential(2) : text}
              </span>
            );
          })}
        </div>
        <div style={{ ...tick, display: "grid", marginTop: 6 }}>
          {Array.from({ length: dateCount }, (_, i) => {
            const k = Math.round(
              (i * (data.length - 1)) / Math.max(1, dateCount - 1),
            );
            return (
              <span
                key={k}
                style={{
                  gridArea: "1 / 1",
                  minWidth: 0,
                  width: "fit-content",
                  maxWidth: dateCount === 2 ? "48%" : 70 / dateCount + "%",
                  justifySelf:
                    dateCount === 1
                      ? "center"
                      : i === dateCount - 1
                        ? "end"
                        : "start",
                  ...(i > 0 &&
                    i < dateCount - 1 && {
                      position: "relative",
                      left: (100 * columns[k].x) / width + "%",
                      transform: "translateX(-50%)",
                    }),
                  textAlign:
                    i === 0 ? "left" : i === dateCount - 1 ? "right" : "center",
                }}
              >
                {data[k].date}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
});
