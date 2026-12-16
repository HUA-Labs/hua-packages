"use client";

import {
  cardBounds,
  CardValue,
  CardPlaceholder,
  trendInk,
  secondaryInk,
} from "./dashboard/card-content";

import { cardColors, ink, surface } from "./dashboard/card-colors";
import React from "react";
import { dot } from "@hua-labs/dot";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { Skeleton } from "./Skeleton";

const panelColors = {
  primary: cardColors("primary"),
  secondary: cardColors("green"),
  warning: cardColors("orange"),
  neutral: cardColors("gray"),
};

// Keep the viewport caps, but reserve 12rem per tile plus the 20px grid gaps.
// A four-column panel falls back to two pairs before switching to one column.
const RESPONSIVE_STYLE = `[data-hua-stats-panel-columns] {
  grid-template-columns: minmax(0, 1fr);
}
@media (min-width: 1024px) {
  @container hua-stats (min-width: calc(24rem + 20px)) {
    [data-hua-stats-panel-columns] {
      grid-template-columns: repeat(var(--hua-ui-stats-panel-large-columns), minmax(0, 1fr));
    }
  }
}
@media (min-width: 1280px) {
  @container hua-stats (min-width: calc(36rem + 40px)) {
    [data-hua-stats-panel-columns][data-count="3"] {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
  @container hua-stats (min-width: calc(48rem + 60px)) {
    [data-hua-stats-panel-columns] {
      grid-template-columns: repeat(var(--hua-ui-stats-panel-columns), minmax(0, 1fr));
    }
  }
}`;

/**
 * StatsPanelItem 인터페이스 / StatsPanelItem interface
 * @typedef {Object} StatsPanelItem
 * @property {string} label - 통계 항목 라벨 / Stat item label
 * @property {string | React.ReactNode} value - 통계 값 / Stat value
 * @property {string | React.ReactNode} [description] - 통계 설명 / Stat description
 * @property {"up" | "down" | "neutral"} [trend] - 추세 방향 / Trend direction
 * @property {string} [trendValue] - 추세 값 / Trend value
 * @property {"primary" | "secondary" | "neutral" | "warning"} [accent] - 강조 색상 / Accent color
 * @property {React.ReactNode} [icon] - 아이콘 / Icon
 */
export interface StatsPanelItem {
  label: string;
  value: string | React.ReactNode;
  description?: string | React.ReactNode;
  trend?: "up" | "down" | "neutral";
  trendValue?: string;
  accent?: "primary" | "secondary" | "neutral" | "warning";
  icon?: React.ReactNode;
}

/**
 * StatsPanel 컴포넌트의 props / StatsPanel component props
 * @typedef {Object} StatsPanelProps
 * @property {string} [title] - 패널 제목 / Panel title
 * @property {StatsPanelItem[]} items - 통계 항목 배열 / Stat items array
 * @property {1 | 2 | 3 | 4} [columns=4] - 최대 열 수 / Maximum column count
 * @property {boolean} [loading=false] - 로딩 상태 / Loading state
 * @extends {React.HTMLAttributes<HTMLDivElement>}
 */
export interface StatsPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string;
  items: StatsPanelItem[];
  columns?: 1 | 2 | 3 | 4;
  loading?: boolean;
  dot?: string;
  style?: React.CSSProperties;
}

/**
 * StatsPanel 컴포넌트 / StatsPanel component
 *
 * 통계 정보를 표시하는 패널 컴포넌트입니다.
 * 여러 통계 항목을 그리드 형태로 표시하며, 추세 정보를 포함할 수 있습니다.
 *
 * Panel component that displays statistics.
 * Shows multiple stat items in grid format and can include trend information.
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * <StatsPanel
 *   items={[
 *     { label: "총 사용자", value: "1,234", trend: "up", trendValue: "+12%" },
 *     { label: "활성 사용자", value: "567", trend: "down", trendValue: "-5%" }
 *   ]}
 * />
 *
 * @example
 * // 2열 그리드, 제목 포함 / 2-column grid with title
 * <StatsPanel
 *   title="통계"
 *   columns={2}
 *   items={[
 *     { label: "항목 1", value: "100", accent: "primary" },
 *     { label: "항목 2", value: "200", accent: "secondary" }
 *   ]}
 * />
 *
 * @param {StatsPanelProps} props - StatsPanel 컴포넌트의 props / StatsPanel component props
 * @param {React.Ref<HTMLDivElement>} ref - div 요소 ref / div element ref
 * @returns {JSX.Element} StatsPanel 컴포넌트 / StatsPanel component
 */
export const StatsPanel = React.forwardRef<HTMLDivElement, StatsPanelProps>(
  (
    {
      title,
      items,
      columns = 4,
      loading = false,
      dot: dotProp,
      style,
      ...props
    },
    ref,
  ) => {
    const count = loading
      ? columns
      : Math.min(columns, Math.max(1, items.length));
    return (
      <div
        ref={ref}
        aria-busy={loading || undefined}
        style={mergeStyles(
          cardBounds,
          {
            ...dot("w-full"),
            containerType: "inline-size",
            containerName: "hua-stats",
          },
          resolveDot(dotProp),
          style,
        )}
        {...props}
      >
        <style href="hua-ui-stats-panel-responsive" precedence="hua-ui">
          {RESPONSIVE_STYLE}
        </style>
        {title && (
          <h2 style={dot("mb-4 text-lg font-semibold text-foreground")}>
            {title}
          </h2>
        )}
        <div
          data-hua-stats-panel-columns=""
          data-count={count}
          style={
            {
              ...dot("grid gap-5"),
              "--hua-ui-stats-panel-large-columns": Math.min(count, 2),
              "--hua-ui-stats-panel-columns": count,
            } as React.CSSProperties
          }
        >
          {loading
            ? Array.from({ length: columns }).map((_, i) => (
                <Skeleton
                  key={i}
                  style={{
                    ...dot(
                      "min-w-0 rounded-2xl border border-border bg-card p-6",
                    ),
                    width: "auto",
                    height: "auto",
                  }}
                >
                  <CardPlaceholder height="1rem" style={dot("mb-2 w-20")} />
                  <CardPlaceholder height="2rem" style={dot("mb-1 w-24")} />
                  <CardPlaceholder height="0.75rem" style={dot("w-32")} />
                </Skeleton>
              ))
            : items.map((item, index) => {
                const palette = panelColors[item.accent ?? "neutral"];
                const neutral = !item.accent || item.accent === "neutral";
                return (
                  <div
                    key={index}
                    style={{
                      ...cardBounds,
                      ...dot("rounded-xl p-6 border"),
                      color: ink,
                      borderColor: neutral
                        ? "var(--color-border,#dce1e7)"
                        : palette.defaultBorder,
                      backgroundColor: neutral ? surface : palette.defaultBg,
                    }}
                  >
                    <div
                      style={dot("mb-3 flex items-start justify-between gap-4")}
                    >
                      <div
                        style={{
                          ...dot("text-sm font-medium"),
                          color: secondaryInk,
                        }}
                      >
                        {item.label}
                      </div>
                      {item.icon && (
                        <div
                          style={{
                            ...dot(
                              "inline-flex h-10 w-10 items-center justify-center rounded-xl text-base font-semibold",
                            ),
                            backgroundColor: palette.iconBg,
                            color: palette.iconText,
                          }}
                        >
                          {item.icon}
                        </div>
                      )}
                    </div>
                    <CardValue style={dot("mb-2")}>{item.value}</CardValue>
                    {item.description && (
                      <div
                        style={{ ...dot("mt-1 text-xs"), color: secondaryInk }}
                      >
                        {item.description}
                      </div>
                    )}
                    {item.trend && item.trendValue && (
                      <div
                        style={{
                          ...dot("mt-2 flex items-center gap-1 text-xs"),
                          color:
                            item.trend === "up" || item.trend === "down"
                              ? trendInk(item.trend === "up")
                              : secondaryInk,
                        }}
                      >
                        {item.trend === "up" && "↑"}
                        {item.trend === "down" && "↓"}
                        {item.trendValue}
                      </div>
                    )}
                  </div>
                );
              })}
        </div>
      </div>
    );
  },
);

StatsPanel.displayName = "StatsPanel";
