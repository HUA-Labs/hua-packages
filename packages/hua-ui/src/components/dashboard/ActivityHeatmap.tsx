"use client";

import type { CSSProperties, HTMLAttributes } from "react";
import { useInlineWebDotStyle } from "../useInlineWebDotStyle";

export interface ActivityHeatmapLabels {
  start?: string;
  less?: string;
  more?: string;
  end?: string;
}

export interface ActivityHeatmapProps extends HTMLAttributes<HTMLDivElement> {
  /** Column-major matrix of integer palette indexes. Up to 64 × 7. */
  columns: readonly (readonly number[])[];
  /** Ordered colors from least to most activity. Up to eight entries. */
  colors: readonly string[];
  /** Optional captions and scale labels for the visual legend. */
  labels?: ActivityHeatmapLabels;
  /** Accessible name for the grid. If omitted, the grid is decorative. */
  gridLabel?: string;
  dot?: string;
}

const rootStyle = {
  display: "flex",
  flexDirection: "column",
  gap: "8px",
} as const;
const columnStyle = {
  display: "flex",
  flexDirection: "column",
  gap: "3px",
} as const;
const legendStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  fontSize: "9px",
} as const;
const scaleStyle = {
  display: "flex",
  alignItems: "center",
  gap: "6px",
} as const;

function isActivityMatrix(
  columns: ActivityHeatmapProps["columns"],
  colors: ActivityHeatmapProps["colors"],
) {
  if (!Array.isArray(columns) || columns.length === 0 || columns.length > 64)
    return false;
  if (!Array.isArray(colors) || colors.length === 0 || colors.length > 8)
    return false;
  if (
    Array.from(colors).some(
      (color) => typeof color !== "string" || !color.trim(),
    )
  )
    return false;
  const rows = columns[0]?.length;
  return (
    typeof rows === "number" &&
    rows >= 1 &&
    rows <= 7 &&
    Array.from(columns).every(
      (column) =>
        Array.isArray(column) &&
        column.length === rows &&
        Array.from(column).every(
          (level) =>
            Number.isInteger(level) && level >= 0 && level < colors.length,
        ),
    )
  );
}

/** A date-independent, display-only activity matrix with an optional scale. */
export function ActivityHeatmap({
  columns,
  colors,
  labels,
  gridLabel,
  dot,
  className,
  style,
  ...rest
}: ActivityHeatmapProps) {
  const { resources, ...host } = useInlineWebDotStyle(
    rootStyle,
    dot,
    className,
    style,
  );
  if (!isActivityMatrix(columns, colors)) return null;

  const gapCount = Math.max(1, columns.length - 1);
  const gridStyle: CSSProperties = {
    display: "grid",
    gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))`,
    // Shrink gaps before they consume the width needed by one pixel per cell.
    columnGap: `clamp(0px, (100% - ${columns.length}px) / ${gapCount}, 3px)`,
    overflow: "hidden",
  };

  return (
    <>
      {resources}
      <div {...host} {...rest}>
        <div
          role={gridLabel ? "img" : undefined}
          aria-label={gridLabel}
          aria-hidden={gridLabel ? undefined : true}
          style={gridStyle}
        >
          {columns.map((column, index) => (
            <div key={index} style={columnStyle}>
              {column.map((level, row) => (
                <div
                  key={row}
                  style={{
                    width: "100%",
                    aspectRatio: "1",
                    borderRadius: "2px",
                    backgroundColor: colors[level],
                  }}
                />
              ))}
            </div>
          ))}
        </div>
        {labels && (
          <div style={legendStyle}>
            <span>{labels.start}</span>
            <div style={scaleStyle}>
              <span>{labels.less}</span>
              {colors.map((color, index) => (
                <span
                  key={index}
                  aria-hidden="true"
                  style={{
                    width: "8px",
                    height: "8px",
                    borderRadius: "2px",
                    backgroundColor: color,
                  }}
                />
              ))}
              <span>{labels.more}</span>
            </div>
            <span>{labels.end}</span>
          </div>
        )}
      </div>
    </>
  );
}
