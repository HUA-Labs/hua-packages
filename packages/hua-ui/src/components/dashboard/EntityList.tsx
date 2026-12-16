"use client";
import { dashboardLabels, type LabelOverrides } from "./dashboard-labels";

import React from "react";
import { webRecipeStyle } from "../web-recipe-style";
import { mergeStyles, resolveDot } from "../../hooks/useDotMap";

import { Icon } from "../Icon";
import type { IconName } from "../../lib/icons";
import { DashboardEmptyState } from "./EmptyState";
import { Skeleton } from "../Skeleton";

export type EntityHealth = "normal" | "warning" | "critical";

const frame = webRecipeStyle("entity-list", { overflowWrap: "anywhere" }, [
  [" .hua-entity-list-loading", { display: "flex", flexDirection: "column" }],
  [
    " .hua-entity-list-button",
    {
      display: "flex",
      flexWrap: "wrap",
      alignItems: "center",
      gap: "0.5rem",
      minHeight: "44px",
      width: "100%",
      boxSizing: "border-box",
      padding: "0.875rem 0",
      overflowWrap: "anywhere",
    },
  ],
  [" .hua-entity-list-identity", { flex: "1 1 9rem", minWidth: 0 }],
  [
    " .hua-entity-list-heading",
    {
      display: "flex",
      flexWrap: "wrap",
      columnGap: "0.625rem",
      alignItems: "baseline",
    },
  ],
  [
    " .hua-entity-list-value",
    {
      marginInlineStart: "auto",
      maxWidth: "100%",
      textAlign: "end",
      fontVariantNumeric: "tabular-nums",
    },
  ],
  [" .hua-entity-list-description", { fontSize: "0.8125rem" }],
  [" .hua-entity-list-approval", { display: "block", fontSize: "0.8125rem" }],
  [
    " .hua-entity-list-metadata",
    {
      flexBasis: "100%",
      fontSize: "0.8125rem",
      display: "flex",
      flexWrap: "wrap",
      gap: "0.25rem 1rem",
    },
  ],
]);

export interface EntityListItem {
  id: string;
  name: string;
  description?: string;
  /** Preformatted primary value. Takes precedence over legacy volume. */
  value?: string | number;
  status?: string;
  health?: EntityHealth;
  /** Percentage points, e.g. 98.5 for 98.5%. */
  approvalRate?: number;
  volume?: number;
  currency?: string;
  category?: string;
  region?: string;
  updatedAt?: string | Date;
  tag?: string;
  icon?: IconName | React.ReactNode;
  metadata?: ReadonlyArray<{ label: string; value: React.ReactNode }>;
}

const copy = {
  normal: ["정상", "Healthy"],
  warning: ["감시", "Watch"],
  critical: ["위험", "Critical"],
  empty: ["표시할 항목이 없습니다", "No items"],
  description: ["", ""],
  list: ["목록", "Items"],
  status: ["상태", "Status"],
  health: ["건강 상태", "Health"],
  volume: ["거래량", "Volume"],
  approval: ["승인률", "Approval rate"],
  details: ["클릭하여 상세 정보 보기", "View details"],
  category: ["카테고리 미정", "No category"],
  region: ["지역 정보 없음", "No region"],
} as const;
export interface EntityListProps<
  T extends EntityListItem = EntityListItem,
> extends Omit<React.HTMLAttributes<HTMLDivElement>, "onSelect"> {
  /** Overrides built-in text. Explicit content props take precedence. */
  labels?: LabelOverrides<typeof copy>;
  locale?: string;
  items: readonly T[];
  isLoading?: boolean;
  filters?: React.ReactNode;
  emptyState?: React.ReactNode;
  onItemSelect?: (item: T) => void;
  /** @deprecated Use onItemSelect. Only one handler runs. */
  onMerchantSelect?: (item: T) => void;

  defaultCurrency?: string;
  dot?: string;
}

const formatPercent = (value?: number) => {
  if (typeof value !== "number") return undefined;
  return `${(Math.round(value * 10) / 10).toFixed(1)}%`;
};

const formatVolume = (value?: number, currency?: string, locale = "ko-KR") => {
  if (typeof value !== "number") return undefined;
  const unit = currency ?? "KRW";
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: unit,
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return `${value.toLocaleString(locale)} ${unit}`;
  }
};

export function EntityList<T extends EntityListItem = EntityListItem>({
  locale = "ko-KR",
  labels,
  items,
  isLoading = false,
  filters,
  emptyState,
  onItemSelect,
  onMerchantSelect,
  defaultCurrency = "KRW",
  dot,
  style,
  className,
  ...props
}: EntityListProps<T>) {
  const listId = React.useId();
  const t = dashboardLabels(copy, locale, labels);
  const select = onItemSelect ?? onMerchantSelect;

  return (
    <>
      {frame.resource}
      <div
        className={[frame.id, className].filter(Boolean).join(" ")}
        style={mergeStyles(
          {
            ...resolveDot("rounded-xl"),
            border: "1px solid var(--color-border, #d4d4d8)",
            backgroundColor: "var(--color-card, #ffffff)",
            color:
              "var(--color-card-foreground, var(--color-foreground, #18181b))",
          },
          resolveDot(dot),
          style,
        )}
        {...props}
      >
        {filters && (
          <div
            style={{
              borderBottom: "1px solid var(--color-border, #d4d4d8)",
              ...resolveDot("py-3 px-4"),
            }}
          >
            {filters}
          </div>
        )}

        <div style={{ ...resolveDot("px-4") }}>
          {isLoading ? (
            <div
              className="hua-entity-list-loading"
              style={{
                ...resolveDot("gap-3"),
              }}
            >
              {[...Array(3)].map((_, idx) => (
                <Skeleton key={idx} dot="h-20 rounded-2xl" />
              ))}
            </div>
          ) : !items.length ? (
            (emptyState ?? (
              <DashboardEmptyState
                icon="list"
                title={t("empty")}
                description={t("description")}
                size="sm"
                style={{ ...resolveDot("py-6") }}
              />
            ))
          ) : (
            <div role="list" aria-label={t("list")}>
              {items.map((item, index) => {
                const approval = formatPercent(item.approvalRate);
                const volume =
                  item.value == null
                    ? formatVolume(
                        item.volume,
                        item.currency ?? defaultCurrency,
                        locale,
                      )
                    : undefined;
                const value = item.value ?? volume;
                const description =
                  item.description ??
                  [
                    item.category ?? labels?.category,
                    item.region ?? labels?.region,
                  ]
                    .filter(Boolean)
                    .join(" · ");
                const health = item.health && t(item.health);
                const name = [
                  item.name,
                  item.status && t("status") + ": " + item.status,
                  item.tag,
                  health && t("health") + ": " + health,
                  description,
                  volume ? t("volume") + ": " + volume : item.value,
                  approval && t("approval") + ": " + approval,
                ]
                  .filter((part) => part != null && part !== "")
                  .join(", ");
                return (
                  <div
                    key={item.id}
                    role="listitem"
                    style={
                      index
                        ? {
                            borderTop: "1px solid var(--color-border, #d4d4d8)",
                          }
                        : undefined
                    }
                  >
                    <button
                      type="button"
                      disabled={!select}
                      onClick={select ? () => select(item) : undefined}
                      aria-label={
                        select && (labels?.details || !onItemSelect)
                          ? name + " - " + t("details")
                          : name
                      }
                      aria-describedby={
                        item.metadata?.length ? listId + "-" + index : undefined
                      }
                      className="hua-entity-list-button"
                      style={{
                        background: "transparent",
                        border: 0,

                        font: "inherit",
                        fontSize: "0.875rem",
                        lineHeight: 1.5,
                        textAlign: "start",
                        color: "inherit",

                        cursor: select ? "pointer" : "default",
                      }}
                    >
                      {item.icon && (
                        <span aria-hidden="true">
                          {typeof item.icon === "string" ? (
                            <Icon name={item.icon as IconName} dot="w-5 h-5" />
                          ) : (
                            item.icon
                          )}
                        </span>
                      )}
                      <span className="hua-entity-list-identity">
                        <span className="hua-entity-list-heading">
                          <strong>{item.name}</strong>
                          {item.status && <span>{item.status}</span>}
                          {item.tag && <span>{item.tag}</span>}
                          {health && (
                            <span
                              style={{
                                fontWeight:
                                  item.health === "critical" ? 700 : 400,
                              }}
                            >
                              {health}
                            </span>
                          )}
                        </span>
                        {description && (
                          <span className="hua-entity-list-description">
                            {description}
                          </span>
                        )}
                      </span>
                      {(value != null || approval) && (
                        <span className="hua-entity-list-value">
                          {value != null && <strong>{value}</strong>}
                          {approval && (
                            <span className="hua-entity-list-approval">
                              {t("approval")} {approval}
                            </span>
                          )}
                        </span>
                      )}
                      {!!item.metadata?.length && (
                        <span
                          id={listId + "-" + index}
                          className="hua-entity-list-metadata"
                        >
                          {item.metadata.map((meta) => (
                            <span key={meta.label}>
                              {meta.label} <strong>{meta.value}</strong>
                            </span>
                          ))}
                        </span>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
