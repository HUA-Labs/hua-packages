"use client";
import { dashboardLabels, type LabelOverrides } from "./dashboard-labels";

import React from "react";
import { chartShares } from "./chart-shares";
import { chartFrame, chartMuted, chartTone } from "./chart-style";
import { webRecipeStyle } from "../web-recipe-style";
import { mergeStyles, resolveDot } from "../../hooks/useDotMap";
import { DashboardEmptyState } from "./EmptyState";
import { Icon } from "../Icon";
import type { IconName } from "../../lib/icons";

type RoutingStatus = "normal" | "warning" | "critical";

/**
 * 라우팅 분할 세그먼트 인터페이스 / RoutingBreakdownSegment interface
 * @typedef {Object} RoutingBreakdownSegment
 * @property {string} id - 세그먼트 고유 ID / Segment unique ID
 * @property {string} label - 세그먼트 라벨 / Segment label
 * @property {number} value - 세그먼트 값 / Segment value
 * @property {string} [color] - 커스텀 색상 / Custom color
 * @property {RoutingStatus} [status] - 상태 / Status
 * @property {string} [icon] - 아이콘 이름 / Icon name
 * @property {string} [detail] - 상세 정보 / Detail information
 */
export interface RoutingBreakdownSegment {
  id: string;
  label: string;
  value: number;
  color?: string;
  status?: RoutingStatus;
  icon?: string;
  detail?: string;
}

const copy = {
  title: ["항목별 비중", "Breakdown"],
  description: ["항목별 비율과 상태", "Share and status by item"],
  total: ["합계", "Total"],
  normal: ["정상", "Normal"],
  warning: ["주의", "Warning"],
  critical: ["위험", "Critical"],
  empty: ["표시할 데이터가 없습니다", "No data to display"],
  emptyDescription: [
    "항목을 추가하면 비율을 볼 수 있습니다.",
    "Add items to see their shares.",
  ],
} as const;
/**
 * RoutingBreakdownCard 컴포넌트의 props / RoutingBreakdownCard component props
 * @typedef {Object} RoutingBreakdownCardProps
 * @property {string} [title] - 카드 제목 / Card title
 * @property {string} [description] - 카드 설명 / Card description
 * @property {RoutingBreakdownSegment[]} segments - 세그먼트 배열 / Segments array
 * @property {string} [totalLabel] - 총계 라벨 / Total label
 * @property {React.ReactNode} [totalValue] - 총계 값 / Total value
 * @property {string} [highlightId] - 강조할 세그먼트 ID / Highlighted segment ID
 * @property {React.ReactNode} [actions] - 액션 컴포넌트 / Actions component
 * @property {React.ReactNode} [emptyState] - 빈 상태 컴포넌트 / Empty state component
 * @property {(segment: RoutingBreakdownSegment, percentage: number) => React.ReactNode} [formatter] - 커스텀 포맷터 / Custom formatter
 * @property {string} [dot] - dot 유틸리티 스트링 / dot utility string
 */
export interface RoutingBreakdownCardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Overrides built-in text. Explicit content props take precedence. */
  labels?: LabelOverrides<typeof copy>;
  locale?: string;
  title?: string;
  description?: string;
  segments: RoutingBreakdownSegment[];
  totalLabel?: string;
  totalValue?: React.ReactNode;
  highlightId?: string;
  actions?: React.ReactNode;
  emptyState?: React.ReactNode;
  formatter?: (
    segment: RoutingBreakdownSegment,
    percentage: number,
  ) => React.ReactNode;
  dot?: string;
}

const caption = {
  fontSize: "0.8125rem",
  fontWeight: 400,
  color: chartMuted,
  margin: 0,
};
const frame = webRecipeStyle(
  "breakdown",
  {
    ...chartFrame,
    borderRadius: "1rem",
    overflowWrap: "anywhere",
    fontSize: "0.875rem",
    lineHeight: 1.5,
  },
  [
    [
      " .hua-breakdown-header",
      {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "0.75rem",
      },
    ],
    [" .hua-breakdown-title", { margin: 0, fontWeight: 600, fontSize: "1rem" }],
    [" .hua-breakdown-caption", caption],
    [
      " .hua-breakdown-track",
      {
        display: "flex",
        height: "0.75rem",
        overflow: "hidden",
        borderRadius: "999px",
        marginTop: "1rem",
        backgroundColor: "var(--color-muted,#f4f4f5)",
      },
    ],
    [" .hua-breakdown-total", { ...caption, marginTop: "0.5rem" }],
    [
      " .hua-breakdown-items",
      { listStyle: "none", padding: 0, margin: "1rem 0 0" },
    ],
    [
      " .hua-breakdown-row",
      {
        display: "flex",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "0.625rem",
        padding: "0.75rem 0.5rem",
        borderTop: "1px solid var(--color-border,#dedee2)",
      },
    ],
    [
      " .hua-breakdown-row[data-highlighted]",
      { backgroundColor: chartTone(8), boxShadow: "inset 3px 0 currentColor" },
    ],
    [
      " .hua-breakdown-marker",
      {
        width: "0.75rem",
        height: "0.75rem",
        borderRadius: "50%",
        flexShrink: 0,
      },
    ],
    [
      " .hua-breakdown-info",
      { flex: "1 1 7rem", minWidth: 0, fontWeight: 500 },
    ],
    [
      " .hua-breakdown-status",
      {
        display: "inline-block",
        maxWidth: "100%",
        boxSizing: "border-box",
        fontSize: "0.75rem",
        borderRadius: "1rem",
        padding: "0.125rem 0.5rem",
        marginInlineStart: "0.375rem",
        backgroundColor: chartTone(10),
      },
    ],
    [
      " .hua-breakdown-value",
      { marginInlineStart: "auto", textAlign: "end", fontWeight: 600 },
    ],
    [
      " :is(.hua-breakdown-row,.hua-breakdown-header) > *",
      { maxWidth: "100%" },
    ],
  ],
);

/**
 * RoutingBreakdownCard 컴포넌트
 *
 * 항목별 비중을 표시하는 카드 컴포넌트입니다.
 * 진행 바와 세그먼트별 상세 정보를 제공합니다.
 *
 * Card component that displays the share of each item.
 * Provides progress bar and detailed information for each segment.
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * <RoutingBreakdownCard
 *   title="PG 라우팅 비중"
 *   segments={[
 *     { id: "pg1", label: "PG A", value: 5000, status: "normal" },
 *     { id: "pg2", label: "PG B", value: 3000, status: "warning" },
 *     { id: "pg3", label: "PG C", value: 2000, status: "normal" }
 *   ]}
 *   totalValue="10,000"
 * />
 *
 * @example
 * // 강조 기능 / Highlight feature
 * <RoutingBreakdownCard
 *   segments={segments}
 *   highlightId="pg1"
 *   formatter={(segment, percentage) => (
 *     <div>
 *       <span>{segment.value.toLocaleString()}</span>
 *       <span>{percentage}%</span>
 *     </div>
 *   )}
 * />
 *
 * @param {RoutingBreakdownCardProps} props - RoutingBreakdownCard 컴포넌트의 props / RoutingBreakdownCard component props
 * @returns {JSX.Element} RoutingBreakdownCard 컴포넌트 / RoutingBreakdownCard component
 */
export const RoutingBreakdownCard: React.FC<RoutingBreakdownCardProps> = ({
  locale = "ko-KR",
  labels,
  title,
  description,
  segments,
  totalLabel,
  totalValue,
  highlightId,
  actions,
  emptyState,
  formatter,
  dot,
  style,
  className,
  ...props
}) => {
  const t = dashboardLabels(copy, locale, labels);
  const { shares, total, number } = chartShares(segments, locale);
  const heading = title ?? t("title");
  const descriptionText = description ?? t("description");
  return (
    <>
      {frame.resource}
      <div
        {...props}
        className={[frame.id, className].filter(Boolean).join(" ")}
        style={mergeStyles(resolveDot(dot), style)}
      >
        <div className="hua-breakdown-header">
          <div>
            <p className="hua-breakdown-title">{heading}</p>
            {descriptionText && (
              <p className="hua-breakdown-caption">{descriptionText}</p>
            )}
          </div>
          {actions}
        </div>
        {!shares.length ? (
          (emptyState ?? (
            <DashboardEmptyState
              icon="chart"
              title={t("empty")}
              description={t("emptyDescription")}
              size="sm"
            />
          ))
        ) : (
          <>
            <div className="hua-breakdown-track" aria-hidden="true">
              {shares.map(({ item, fraction, fill }) => (
                <div
                  key={item.id}
                  data-slot="segment"
                  style={{
                    width: fraction * 100 + "%",
                    backgroundColor: fill,
                    opacity: highlightId && highlightId !== item.id ? 0.4 : 1,
                  }}
                />
              ))}
            </div>
            <div className="hua-breakdown-total">
              {totalLabel ?? t("total")}: {totalValue ?? number.format(total)}
            </div>
            <ul
              role="list"
              aria-label={heading || undefined}
              className="hua-breakdown-items"
            >
              {shares.map(({ item, fill, fraction, percentage }) => (
                <li
                  key={item.id}
                  className="hua-breakdown-row"
                  data-highlighted={item.id === highlightId || undefined}
                >
                  <span
                    aria-hidden="true"
                    className="hua-breakdown-marker"
                    style={{ backgroundColor: fill }}
                  />
                  {item.icon && (
                    <Icon name={item.icon as IconName} size={16} aria-hidden />
                  )}
                  <div className="hua-breakdown-info">
                    <span>{item.label}</span>
                    {item.status && (
                      <span className="hua-breakdown-status">
                        {t(item.status)}
                      </span>
                    )}
                    {item.detail && (
                      <div className="hua-breakdown-caption">{item.detail}</div>
                    )}
                  </div>
                  {formatter?.(item, fraction * 100) ?? (
                    <div className="hua-breakdown-value">
                      {number.format(item.value)}
                      <div className="hua-breakdown-caption">{percentage}</div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </>
  );
};
RoutingBreakdownCard.displayName = "RoutingBreakdownCard";
