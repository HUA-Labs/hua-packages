"use client";
import { TimelineRow, useTimelineDate } from "../TimelineRow";
import { statusBadgeStyle } from "../badge-layout";
import { dashboardLabels, type LabelOverrides } from "./dashboard-labels";

import React from "react";
import { webRecipeStyle } from "../web-recipe-style";
import { mergeStyles, resolveDot } from "../../hooks/useDotMap";
import { Icon } from "../Icon";
import type { IconName } from "../../lib/icons";
import { DashboardEmptyState } from "./EmptyState";

const frame = webRecipeStyle("settlement", { overflowWrap: "anywhere" }, [
  [
    " .hua-settlement-header",
    { display: "flex", alignItems: "center", justifyContent: "space-between" },
  ],
  [" .hua-settlement-title", { margin: 0 }],
  [" .hua-settlement-subtitle", { margin: 0 }],
  [
    " :is(.hua-settlement-title, .hua-settlement-item-title)",
    {
      fontSize: "0.875rem",
      fontWeight: 600,
      color: "var(--color-foreground, #0f172a)",
    },
  ],
  [
    " :is(.hua-settlement-subtitle, .hua-settlement-meta)",
    { fontSize: "0.75rem", color: "#64748b" },
  ],
  // Icon renders a span in both SSR and hydrated output. Passing className
  // directly to Icon would opt it out of its web recipe.
  [
    " :is(.hua-settlement-amount, .hua-settlement-date) > span",
    { color: "#94a3b8" },
  ],
  [" .hua-settlement-list", { display: "flex", flexDirection: "column" }],
  [" .hua-settlement-list > li", { position: "relative", display: "flex" }],
  [" .hua-settlement-marker", { zIndex: 10, flexShrink: 0 }],
  [" .hua-settlement-body", { flex: 1 }],
  [
    " .hua-settlement-heading",
    { display: "flex", flexWrap: "wrap", alignItems: "center" },
  ],
  [" .hua-settlement-status", { padding: "0.125rem 0.5rem" }],
  [" .hua-settlement-description", { marginBottom: 0 }],
  [" .hua-settlement-facts", { display: "flex", flexWrap: "wrap" }],
  [" .hua-settlement-amount", { display: "flex", alignItems: "center" }],
  [" .hua-settlement-date", { display: "flex", alignItems: "center" }],
  [
    " .hua-settlement-list > li > div > [data-connector=vertical]",
    { flex: 1, width: "1px" },
  ],
]);

export type SettlementTimelineStatus =
  "pending" | "processing" | "completed" | "failed";

/**
 * 정산 타임라인 아이템 인터페이스 / SettlementTimelineItem interface
 * @typedef {Object} SettlementTimelineItem
 * @property {string} id - 아이템 고유 ID / Item unique ID
 * @property {string} title - 제목 / Title
 * @property {string} [description] - 설명 / Description
 * @property {SettlementTimelineStatus} status - 상태 / Status
 * @property {number} [amount] - 금액 / Amount
 * @property {string} [currency] - 통화 / Currency
 * @property {string | Date} [date] - 날짜 / Date
 * @property {string} [meta] - 메타 정보 / Meta information
 * @property {IconName} [icon] - 아이콘 / Icon
 */
export interface SettlementTimelineItem {
  id: string;
  title: string;
  description?: string;
  status: SettlementTimelineStatus;
  amount?: number;
  currency?: string;
  date?: string | Date;
  meta?: string;
  icon?: IconName;
}

const copy = {
  completed: ["정산 완료", "Settled"],
  processing: ["처리 중", "Processing"],
  pending: ["대기", "Pending"],
  failed: ["실패", "Failed"],
  title: ["정산 타임라인", "Settlement timeline"],
  description: [
    "처리 단계별 상태와 금액을 확인하세요.",
    "Check the status and amount at each step.",
  ],
  empty: ["정산 단계가 없습니다", "No settlement steps"],
  emptyDescription: [
    "정산 요청이 생성되면 자동으로 단계가 채워집니다.",
    "Steps appear when a settlement is requested.",
  ],
  status: ["상태", "Status"],
  amount: ["금액", "Amount"],
  date: ["날짜", "Date"],
} as const;
/**
 * SettlementTimeline 컴포넌트의 props / SettlementTimeline component props
 * @typedef {Object} SettlementTimelineProps
 * @property {SettlementTimelineItem[]} items - 타임라인 아이템 배열 / Timeline items array
 * @property {string} [highlightedId] - 강조할 아이템 ID / Highlighted item ID
 * @property {string} [locale="ko-KR"] - 로케일 / Locale
 * @property {string} [defaultCurrency="KRW"] - 기본 통화 / Default currency
 * @property {React.ReactNode} [emptyState] - 빈 상태 컴포넌트 / Empty state component
 * @property {string} [dot] - dot 유틸리티 스트링 / dot utility string
 */
export interface SettlementTimelineProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Overrides built-in text. Explicit content props take precedence. */
  labels?: LabelOverrides<typeof copy>;
  locale?: string;
  items: SettlementTimelineItem[];
  highlightedId?: string;

  defaultCurrency?: string;
  emptyState?: React.ReactNode;
  dot?: string;
}

const STATUS_CONFIG: Record<
  SettlementTimelineStatus,
  {
    dotColor: string;
    borderColor: string;
    textColor: string;

    shadow?: string;
  }
> = {
  completed: {
    dotColor: "#10b981",
    borderColor: "rgba(167,243,208,1)",
    textColor: "#047857",
    shadow: "0 0 8px rgba(16,185,129,0.5)",
  },
  processing: {
    dotColor: "#0ea5e9",
    borderColor: "rgba(186,230,253,1)",
    textColor: "#0369a1",
    shadow: "0 0 8px rgba(14,165,233,0.5)",
  },
  pending: {
    dotColor: "#fbbf24",
    borderColor: "rgba(253,230,138,1)",
    textColor: "#b45309",
  },
  failed: {
    dotColor: "#f43f5e",
    borderColor: "rgba(253,205,211,1)",
    textColor: "#be123c",
  },
};

const formatAmount = (amount?: number, currency?: string, locale = "ko-KR") => {
  if (typeof amount !== "number") return undefined;
  const unit = currency ?? "KRW";
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: unit,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount.toLocaleString(locale)} ${unit}`;
  }
};

/**
 * SettlementTimeline 컴포넌트
 *
 * 정산 처리 단계를 타임라인 형태로 표시하는 컴포넌트입니다.
 * 각 단계의 상태, 금액, 날짜를 시각적으로 표시합니다.
 *
 * Timeline component that displays settlement processing stages.
 * Visually shows status, amount, and date for each stage.
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * <SettlementTimeline
 *   items={[
 *     {
 *       id: "1",
 *       title: "정산 요청",
 *       status: "completed",
 *       amount: 1000000,
 *       currency: "KRW",
 *       date: new Date("2024-01-01")
 *     },
 *     {
 *       id: "2",
 *       title: "처리 중",
 *       status: "processing",
 *       amount: 1000000,
 *       currency: "KRW"
 *     }
 *   ]}
 * />
 *
 * @example
 * // 강조 기능 / Highlight feature
 * <SettlementTimeline
 *   items={timelineItems}
 *   highlightedId="2"
 *   locale="en-US"
 *   defaultCurrency="USD"
 * />
 *
 * @param {SettlementTimelineProps} props - SettlementTimeline 컴포넌트의 props / SettlementTimeline component props
 * @returns {JSX.Element} SettlementTimeline 컴포넌트 / SettlementTimeline component
 * @see Timeline from @hua-labs/ui/data for general steps without settlement copy or currency.
 */
export const SettlementTimeline: React.FC<SettlementTimelineProps> = ({
  locale = "ko-KR",
  labels,
  items,
  highlightedId,
  defaultCurrency = "KRW",
  emptyState,
  dot,
  style,
  className,
  ...props
}) => {
  const t = dashboardLabels(copy, locale, labels);
  const timelineDate = useTimelineDate(locale);
  const hasItems = items.length > 0;

  return (
    <>
      {frame.resource}
      <div
        className={[frame.id, className].filter(Boolean).join(" ")}
        style={mergeStyles(
          {
            ...resolveDot("rounded-xl p-4"),
            border: "1px solid var(--color-border, #f1f5f9)",
            backgroundColor: "var(--color-card, rgba(255,255,255,0.5))",
          },
          resolveDot(dot),
          style,
        )}
        {...props}
      >
        <div
          className="hua-settlement-header"
          style={{
            ...resolveDot("mb-4"),
          }}
        >
          <div>
            <p className="hua-settlement-title">{t("title")}</p>
            <p className="hua-settlement-subtitle">{t("description")}</p>
          </div>
        </div>

        {!hasItems ? (
          (emptyState ?? (
            <DashboardEmptyState
              icon="calendar"
              title={t("empty")}
              description={t("emptyDescription")}
              size="sm"
            />
          ))
        ) : (
          <ol
            className="hua-settlement-list"
            style={{
              ...resolveDot("gap-4"),
            }}
            role="list"
            aria-label={t("title")}
          >
            {items.map((item, index) => {
              const statusConfig = STATUS_CONFIG[item.status];
              const amount = formatAmount(
                item.amount,
                item.currency ?? defaultCurrency,
                locale,
              );
              const date = timelineDate(item.date);
              const isHighlighted = highlightedId === item.id;
              const showConnector = index !== items.length - 1;

              const itemLabel = `${item.title}, ${t("status")}: ${t(item.status)}${amount ? `, ${t("amount")}: ${amount}` : ""}${date ? `, ${t("date")}: ${date.label}` : ""}`;

              return (
                <TimelineRow
                  key={item.id}
                  label={itemLabel}
                  style={{
                    ...resolveDot("gap-4"),
                  }}
                  marker={
                    <span
                      className="hua-settlement-marker"
                      style={{
                        ...resolveDot("h-3.5 w-3.5 rounded-full"),
                        border: "2px solid",
                        backgroundColor: statusConfig.dotColor,
                        borderColor: statusConfig.dotColor,
                        boxShadow: statusConfig.shadow,
                        transform: isHighlighted ? "scale(1.1)" : undefined,
                      }}
                      aria-label={`${t(item.status)} ${t("status")}`}
                    />
                  }
                  connector={
                    showConnector
                      ? {
                          ...resolveDot("mt-1"),

                          backgroundColor: "var(--color-border, #e2e8f0)",
                        }
                      : undefined
                  }
                >
                  <div
                    className="hua-settlement-body"
                    style={{
                      ...resolveDot("rounded-xl p-4 mb-2"),
                      border: isHighlighted ? "2px solid" : "1px solid",
                      borderColor: statusConfig.borderColor,
                      boxShadow: isHighlighted
                        ? "0 1px 3px rgba(0,0,0,0.1)"
                        : undefined,
                    }}
                  >
                    <div
                      className="hua-settlement-heading"
                      style={{
                        ...resolveDot("gap-2"),
                      }}
                    >
                      <span className="hua-settlement-item-title">
                        {item.title}
                      </span>
                      <span
                        className="hua-settlement-status"
                        style={{
                          ...statusBadgeStyle,

                          color: statusConfig.textColor,
                        }}
                      >
                        {t(item.status)}
                      </span>
                      {item.meta && (
                        <span className="hua-settlement-meta">{item.meta}</span>
                      )}
                    </div>
                    {item.description && (
                      <p
                        className="hua-settlement-description"
                        style={{
                          ...resolveDot("mt-1"),
                          fontSize: "0.875rem",
                          color: "#475569",
                        }}
                      >
                        {item.description}
                      </p>
                    )}
                    <div
                      className="hua-settlement-facts"
                      style={{
                        ...resolveDot("mt-3 gap-4"),

                        fontSize: "0.75rem",
                        color: "#64748b",
                      }}
                    >
                      {amount && (
                        <div
                          className="hua-settlement-amount"
                          style={{
                            ...resolveDot("gap-1"),
                            fontSize: "0.875rem",
                            color: "var(--color-foreground, #334155)",
                          }}
                        >
                          <Icon
                            name="wallet"
                            variant="inherit"
                            dot="w-3.5 h-3.5"
                          />
                          {amount}
                        </div>
                      )}
                      {date && (
                        <div
                          className="hua-settlement-date"
                          style={{
                            ...resolveDot("gap-1"),
                          }}
                        >
                          <Icon
                            name="clock"
                            variant="inherit"
                            dot="w-3.5 h-3.5"
                            aria-hidden={true}
                          />
                          <time dateTime={date.iso}>{date.label}</time>
                        </div>
                      )}
                    </div>
                  </div>
                </TimelineRow>
              );
            })}
          </ol>
        )}
      </div>
    </>
  );
};

SettlementTimeline.displayName = "SettlementTimeline";
