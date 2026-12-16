"use client";
import {
  dashboardLabels,
  isEnglish,
  type LabelOverrides,
  transactionLabels,
} from "./dashboard-labels";

import React from "react";
import { DetailDrawer } from "./DetailDrawer";
import { Icon } from "../Icon";
import type { IconName } from "../../lib/icons";
import { webRecipeStyle } from "../web-recipe-style";
import { DashboardEmptyState } from "./EmptyState";
export type TransactionStatus =
  | "approved"
  | "pending"
  | "failed"
  | "refunded"
  | "cancelled"
  | "review";

const STATUS_STYLES: Record<
  TransactionStatus,
  { badgeStyle: React.CSSProperties }
> = {
  approved: {
    badgeStyle: { backgroundColor: "#d1fae5", color: "#065f46" },
  },
  pending: {
    badgeStyle: { backgroundColor: "#fef3c7", color: "#92400e" },
  },
  failed: {
    badgeStyle: { backgroundColor: "#ffe4e6", color: "#9f1239" },
  },
  refunded: {
    badgeStyle: { backgroundColor: "#e0f2fe", color: "#075985" },
  },
  cancelled: {
    badgeStyle: { backgroundColor: "#f1f5f9", color: "#334155" },
  },
  review: {
    badgeStyle: { backgroundColor: "#ede9fe", color: "#5b21b6" },
  },
};

/**
 * 거래 상세 정보 인터페이스 / TransactionDetail interface
 * @typedef {Object} TransactionDetail
 * @property {string} id - 거래 ID / Transaction ID
 * @property {TransactionStatus} status - 거래 상태 / Transaction status
 * @property {number} amount - 거래 금액 / Transaction amount
 * @property {string} [currency] - 통화 / Currency
 * @property {string} [merchant] - 가맹점 / Merchant
 * @property {string} [method] - 결제수단 / Payment method
 * @property {string | Date} [createdAt] - 생성일시 / Created date
 * @property {string | Date} [approvedAt] - 승인일시 / Approved date
 * @property {string} [customer] - 고객 정보 / Customer information
 * @property {string} [reference] - 참조 번호 / Reference number
 */
export interface TransactionDetail {
  id: string;
  status: TransactionStatus;
  amount: number;
  currency?: string;
  merchant?: string;
  method?: string;
  createdAt?: string | Date;
  approvedAt?: string | Date;
  customer?: string;
  reference?: string;
}

/**
 * 거래 메타데이터 아이템 인터페이스 / TransactionMetadataItem interface
 * @typedef {Object} TransactionMetadataItem
 * @property {string} label - 라벨 / Label
 * @property {React.ReactNode} value - 값 / Value
 * @property {IconName} [icon] - 아이콘 / Icon
 */
export interface TransactionMetadataItem {
  label: string;
  value: React.ReactNode;
  icon?: IconName;
}

export type SettlementStatus =
  | "pending"
  | "processing"
  | "completed"
  | "failed";

/**
 * 정산 정보 인터페이스 / SettlementInfo interface
 * @typedef {Object} SettlementInfo
 * @property {SettlementStatus} [status] - 정산 상태 / Settlement status
 * @property {number} [amount] - 정산 금액 / Settlement amount
 * @property {string} [currency] - 통화 / Currency
 * @property {string | Date} [scheduledDate] - 예정일 / Scheduled date
 * @property {string} [expectedPayout] - 예상 지급액 / Expected payout
 * @property {string} [bankAccount] - 계좌 정보 / Bank account information
 * @property {string} [reference] - 참조 번호 / Reference number
 * @property {string} [note] - 메모 / Note
 */
export interface SettlementInfo {
  status?: SettlementStatus;
  amount?: number;
  currency?: string;
  scheduledDate?: string | Date;
  expectedPayout?: string;
  bankAccount?: string;
  reference?: string;
  note?: string;
}

/**
 * 수수료 내역 인터페이스 / FeeBreakdown interface
 * @typedef {Object} FeeBreakdown
 * @property {string} label - 수수료 라벨 / Fee label
 * @property {number} amount - 수수료 금액 / Fee amount
 * @property {string} [currency] - 통화 / Currency
 * @property {string} [description] - 설명 / Description
 */
export interface FeeBreakdown {
  label: string;
  amount: number;
  currency?: string;
  description?: string;
}

/**
 * 거래 이벤트 인터페이스 / TransactionEvent interface
 * @typedef {Object} TransactionEvent
 * @property {string} id - 이벤트 ID / Event ID
 * @property {string} title - 이벤트 제목 / Event title
 * @property {string} [description] - 설명 / Description
 * @property {string | Date} timestamp - 타임스탬프 / Timestamp
 * @property {"success" | "warning" | "error" | "info"} [status] - 이벤트 상태 / Event status
 * @property {IconName} [icon] - 아이콘 / Icon
 * @property {string} [actor] - 실행자 / Actor
 */
export interface TransactionEvent {
  id: string;
  title: string;
  description?: string;
  timestamp: string | Date;
  status?: "success" | "warning" | "error" | "info";
  icon?: IconName;
  actor?: string;
}

const copy = {
  ...transactionLabels,
  noDetails: ["표시할 정보가 없습니다", "No details available"],
  noMerchant: ["가맹점 정보 없음", "Merchant unavailable"],
  noMethod: ["결제수단 미지정", "No payment method"],
  summaryName: ["거래 요약 정보", "Transaction summary"],
  amount: ["거래 금액", "Transaction amount"],
  created: ["생성", "Created"],
  summary: ["요약", "Summary"],
  noCustomer: ["고객 정보 없음", "Customer unavailable"],
  detailsName: ["거래 세부 정보", "Transaction details"],
  details: ["세부 정보", "Details"],
  settlement: ["정산 정보", "Settlement information"],
  completed: ["정산 완료", "Settled"],
  processing: ["처리 중", "Processing"],
  settlementStatus: ["정산 상태", "Settlement status"],
  settlementAmount: ["정산 금액", "Settlement amount"],
  scheduled: ["예정일", "Scheduled date"],
  account: ["계좌", "Account"],
  payout: ["예상 지급", "Expected payout"],
  feesName: ["수수료 내역", "Fee breakdown"],
  fees: ["수수료", "Fees"],
  log: ["이벤트 로그", "Event log"],
  empty: ["이벤트가 없습니다", "No events"],
  emptyDescription: [
    "승인/정산 등 상태 변화가 발생하면 자동으로 표시됩니다.",
    "Events appear when the approval or settlement status changes.",
  ],
  events: ["이벤트 목록", "Events"],
  actor: ["실행자", "Actor"],
  close: ["닫기", "Close drawer"],
} as const;
/**
 * TransactionDetailDrawer 컴포넌트의 props / TransactionDetailDrawer component props
 * @typedef {Object} TransactionDetailDrawerProps
 * @property {boolean} open - 드로어 열림 상태 / Drawer open state
 * @property {() => void} onClose - 닫기 핸들러 / Close handler
 * @property {TransactionDetail} [transaction] - 거래 상세 정보 / Transaction detail information
 * @property {TransactionMetadataItem[]} [metadata=[]] - 메타데이터 배열 / Metadata array
 * @property {SettlementInfo} [settlement] - 정산 정보 / Settlement information
 * @property {FeeBreakdown[]} [fees=[]] - 수수료 내역 배열 / Fee breakdown array
 * @property {TransactionEvent[]} [events=[]] - 이벤트 로그 배열 / Event log array
 * @property {React.ReactNode} [actions] - 액션 컴포넌트 / Actions component
 * @property {React.ReactNode} [summary] - 요약 컴포넌트 / Summary component
 * @property {boolean} [loading=false] - 로딩 상태 / Loading state
 * @property {string} [locale="ko-KR"] - 로케일 / Locale
 * @property {string} [defaultCurrency="KRW"] - 기본 통화 / Default currency
 * @property {React.ReactNode} [emptyState] - 빈 상태 컴포넌트 / Empty state component
 * @property {string} [dot] - dot 유틸리티 스트링 / dot utility string
 */
export interface TransactionDetailDrawerProps extends Pick<
  React.AriaAttributes,
  "aria-label" | "aria-labelledby" | "aria-describedby"
> {
  /** Overrides built-in text. Explicit content props take precedence. */
  labels?: LabelOverrides<typeof copy>;
  locale?: string;
  open: boolean;
  onClose: () => void;
  /** Visible title, used as the dialog name unless an explicit ARIA name is supplied. */
  title?: string;
  transaction?: TransactionDetail;
  metadata?: TransactionMetadataItem[];
  settlement?: SettlementInfo;
  fees?: FeeBreakdown[];
  events?: TransactionEvent[];
  actions?: React.ReactNode;
  summary?: React.ReactNode;
  loading?: boolean;

  defaultCurrency?: string;
  emptyState?: React.ReactNode;
  dot?: string;
  className?: string;
}

const border = "1px solid var(--color-border, #dedee2)";
const muted = "var(--color-muted-foreground, #52525b)";
const column = { display: "flex", flexDirection: "column" } as const;
const row = { display: "flex", alignItems: "center", gap: "0.75rem" };
const note = { fontSize: "0.75rem", color: muted, margin: 0 };
const heading = { fontSize: "0.875rem", fontWeight: 600, margin: 0 };
const detail = webRecipeStyle("transaction-detail", {}, [
  [
    " .hua-detail-heading",
    {
      fontSize: "0.75rem",
      letterSpacing: "0.05em",
      textTransform: "uppercase",
    },
  ],
  [
    " .hua-detail-ref",
    {
      ...note,
      borderRadius: "9999px",
      backgroundColor: "var(--color-muted,#f4f4f5)",
      padding: "0.125rem 0.5rem",
    },
  ],
  [" .hua-detail-row", row],
  [" .hua-detail-identity", { ...row, flexWrap: "wrap", gap: "0.5rem" }],
  [" .hua-detail-id", { ...heading, fontSize: "1.125rem" }],
  [
    " .hua-detail-badge",
    {
      fontWeight: 500,
      padding: "0.25rem 0.75rem",
      maxWidth: "100%",
      boxSizing: "border-box",
      borderRadius: "9999px",
      fontSize: "0.75rem",
    },
  ],
  [" .hua-detail-text", { ...note, fontSize: "0.875rem" }],
  [" .hua-detail-body > .hua-detail-panel", { flexShrink: 0 }],
  [" .hua-detail-loading", { ...column, gap: "1rem" }],
  [
    " .hua-detail-skeleton",
    {
      height: "5rem",
      borderRadius: "0.75rem",
      border,
      animation: "pulse 2s infinite",
      backgroundColor: "var(--color-muted,#f4f4f5)",
    },
  ],
  [
    " .hua-detail-panel",
    {
      border,
      padding: "1rem",
      borderRadius: "0.75rem",
      backgroundColor: "var(--color-card,#fff)",
      color: "var(--color-card-foreground,#172033)",
    },
  ],
  [
    " .hua-detail-grid",
    {
      display: "grid",
      gap: "1rem",
      margin: 0,
      gridTemplateColumns: "repeat(auto-fit,minmax(min(100%, 200px),1fr))",
    },
  ],
  [" .hua-detail-label", { ...note, textTransform: "uppercase" }],
  [" .hua-detail-amount", { ...heading, fontSize: "1.5rem" }],
  [" .hua-detail-note", note],
  [" .hua-detail-summary", { ...column, gap: "0.5rem" }],
  [" .hua-detail-section", { ...heading, marginBottom: "0.75rem" }],
  [
    " .hua-detail-icon",
    {
      padding: "0.5rem",
      borderRadius: "0.5rem",
      color: muted,
      backgroundColor: "var(--color-muted,#f4f4f5)",
    },
  ],
  [" .hua-detail-value", { margin: 0, fontSize: "0.875rem" }],
  [
    " .hua-detail-spread",
    {
      ...row,
      justifyContent: "space-between",
      flexWrap: "wrap",
      gap: "0.5rem",
    },
  ],
  [" .hua-detail-spread + .hua-detail-grid", { marginTop: "1rem" }],
  [" .hua-detail-heading-text", heading],
  [
    " .hua-detail-list",
    { ...column, gap: "0.75rem", listStyle: "none", padding: 0, margin: 0 },
  ],
  [" .hua-detail-medium", { fontWeight: 500, fontSize: "0.875rem" }],
  [
    " .hua-detail-event",
    {
      ...row,
      alignItems: "flex-start",
      border,
      padding: "0.75rem",
      borderRadius: "0.75rem",
    },
  ],
  [" .hua-detail-grow", { flex: 1, minWidth: 0 }],
]);

const formatAmount = (amount?: number, currency?: string, locale = "ko-KR") => {
  if (typeof amount !== "number") return "-";
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: currency ?? "KRW",
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount.toLocaleString(locale)} ${currency ?? ""}`.trim();
  }
};

const formatDate = (date?: string | Date, locale = "ko-KR") => {
  if (!date) return "-";
  const parsed = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(parsed.getTime())) return "-";
  return parsed.toLocaleString(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

const getEventStyle = (
  status?: TransactionEvent["status"],
): React.CSSProperties => {
  switch (status) {
    case "success":
      return { backgroundColor: "#ecfdf5", color: "#047857" };
    case "warning":
      return { backgroundColor: "#fffbeb", color: "#b45309" };
    case "error":
      return { backgroundColor: "#fff1f2", color: "#be123c" };
    default:
      return { backgroundColor: "#f8fafc", color: "#475569" };
  }
};

const getSettlementBadgeStyle = (
  status?: SettlementStatus,
): React.CSSProperties => {
  switch (status) {
    case "completed":
      return { backgroundColor: "#ecfdf5", color: "#047857" };
    case "processing":
      return { backgroundColor: "#e0f2fe", color: "#075985" };
    case "failed":
      return { backgroundColor: "#fff1f2", color: "#be123c" };
    case "pending":
      return { backgroundColor: "#fffbeb", color: "#b45309" };
    default:
      return { backgroundColor: "#f8fafc", color: "#475569" };
  }
};

/**
 * TransactionDetailDrawer 컴포넌트
 *
 * 거래 상세 정보를 표시하는 드로어 컴포넌트입니다.
 * 거래 정보, 정산 정보, 수수료 내역, 이벤트 로그 등을 포함합니다.
 *
 * Drawer component that displays detailed transaction information.
 * Includes transaction details, settlement info, fee breakdown, and event logs.
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * <TransactionDetailDrawer
 *   open={isOpen}
 *   onClose={() => setIsOpen(false)}
 *   transaction={{
 *     id: "tx_123",
 *     status: "approved",
 *     amount: 100000,
 *     currency: "KRW",
 *     merchant: "가맹점 A"
 *   }}
 *   metadata={[
 *     { label: "거래 ID", value: "tx_123", icon: "creditCard" },
 *     { label: "고객", value: "홍길동", icon: "user" }
 *   ]}
 * />
 *
 * @example
 * // 정산 정보 포함 / With settlement info
 * <TransactionDetailDrawer
 *   open={isOpen}
 *   onClose={handleClose}
 *   transaction={transaction}
 *   settlement={{
 *     status: "processing",
 *     amount: 95000,
 *     currency: "KRW",
 *     scheduledDate: new Date("2024-01-15")
 *   }}
 *   fees={[
 *     { label: "수수료", amount: 5000, currency: "KRW" }
 *   ]}
 *   events={eventLogs}
 * />
 *
 * @param {TransactionDetailDrawerProps} props - TransactionDetailDrawer 컴포넌트의 props / TransactionDetailDrawer component props
 * @returns {JSX.Element} TransactionDetailDrawer 컴포넌트 / TransactionDetailDrawer component
 */
export const TransactionDetailDrawer: React.FC<
  TransactionDetailDrawerProps
> = ({
  locale = "ko-KR",
  labels,
  open,
  onClose,
  title,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  transaction,
  metadata = [],
  settlement,
  fees = [],
  events = [],
  actions,
  summary,
  loading = false,
  defaultCurrency = "KRW",
  emptyState,
  dot: dotProp,
  className,
}) => {
  const t = dashboardLabels(copy, locale, labels);
  const showEvents =
    Boolean(transaction) ||
    events.length > 0 ||
    emptyState != null ||
    labels?.empty != null ||
    labels?.emptyDescription != null;
  const emptyDetails =
    !metadata.length && !settlement && !fees.length && !showEvents && !actions;
  const defaultTitle = transaction
    ? isEnglish(locale)
      ? "Transaction details"
      : "거래 상세"
    : t("details");
  const statusStyle = transaction && STATUS_STYLES[transaction.status];

  return (
    <>
      {detail.resource}

      <DetailDrawer
        open={open}
        onClose={onClose}
        title={title ?? defaultTitle}
        closeButtonLabel={t("close")}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        className={[detail.id, className].filter(Boolean).join(" ")}
        dot={dotProp}
        actions={actions}
        titleAccessory={
          transaction?.reference && (
            <span className="hua-detail-ref">{transaction.reference}</span>
          )
        }
        headerContent={
          transaction && (
            <>
              <div className="hua-detail-identity">
                <p className="hua-detail-id">{transaction?.id ?? "—"}</p>
                {statusStyle && (
                  <span
                    className="hua-detail-badge"
                    style={statusStyle.badgeStyle}
                  >
                    {transaction && t(transaction.status)}
                  </span>
                )}
              </div>
              <p className="hua-detail-text">
                {transaction?.merchant ?? t("noMerchant")} ·{" "}
                {transaction?.method ?? t("noMethod")}
              </p>
            </>
          )
        }
      >
        {loading ? (
          <div className="hua-detail-loading">
            {[...Array(3)].map((_, idx) => (
              <div key={idx} className="hua-detail-skeleton" />
            ))}
          </div>
        ) : (
          <>
            {transaction ? (
              <section
                className="hua-detail-panel hua-detail-grid"
                aria-label={t("summaryName")}
              >
                <div className="hua-detail-stack">
                  <p className="hua-detail-label">{t("amount")}</p>
                  <p className="hua-detail-amount">
                    {formatAmount(
                      transaction?.amount,
                      transaction?.currency ?? defaultCurrency,
                      locale,
                    )}
                  </p>
                  <p className="hua-detail-note">
                    {t("created")}{" "}
                    <time
                      dateTime={
                        transaction?.createdAt instanceof Date
                          ? transaction.createdAt.toISOString()
                          : typeof transaction?.createdAt === "string"
                            ? transaction.createdAt
                            : undefined
                      }
                    >
                      {formatDate(transaction?.createdAt, locale)}
                    </time>
                  </p>
                </div>
                <div className="hua-detail-summary">
                  <p className="hua-detail-label">{t("summary")}</p>
                  {summary ?? (
                    <p className="hua-detail-text">
                      {transaction?.customer ?? t("noCustomer")} /{" "}
                      {transaction?.method ?? t("noMethod")}
                    </p>
                  )}
                </div>
              </section>
            ) : (
              (summary ?? (emptyDetails ? <p>{t("noDetails")}</p> : null))
            )}
            {metadata.length > 0 && (
              <section
                className="hua-detail-panel"
                aria-label={
                  transaction
                    ? t("detailsName")
                    : (labels?.detailsName ?? t("details"))
                }
                role="region"
              >
                <h3 className="hua-detail-section">{t("details")}</h3>
                <dl className="hua-detail-grid">
                  {metadata.map((item) => (
                    <div key={item.label} className="hua-detail-row">
                      {item.icon && (
                        <span className="hua-detail-icon" aria-hidden="true">
                          <Icon name={item.icon} dot="w-4 h-4" />
                        </span>
                      )}
                      <div>
                        <dt className="hua-detail-label">{item.label}</dt>
                        <dd className="hua-detail-value">{item.value}</dd>
                      </div>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            {settlement && (
              <section
                className="hua-detail-panel"
                aria-label={t("settlement")}
                role="region"
              >
                <div className="hua-detail-spread">
                  <div>
                    <h3 className="hua-detail-heading-text">
                      {t("settlement")}
                    </h3>

                    {settlement.note && (
                      <p className="hua-detail-note">{settlement.note}</p>
                    )}
                  </div>
                  {settlement.status && (
                    <span
                      className="hua-detail-badge"
                      style={getSettlementBadgeStyle(settlement.status)}
                      aria-label={`${t("settlementStatus")}: ${t(settlement.status)}`}
                    >
                      {t(settlement.status)}
                    </span>
                  )}
                </div>
                <dl className="hua-detail-grid">
                  <div>
                    <dt className="hua-detail-label">
                      {t("settlementAmount")}
                    </dt>
                    <dd className="hua-detail-value">
                      {formatAmount(
                        settlement.amount,
                        settlement.currency ?? defaultCurrency,
                        locale,
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="hua-detail-label">{t("scheduled")}</dt>
                    <dd className="hua-detail-value">
                      {settlement.scheduledDate && (
                        <time
                          dateTime={
                            settlement.scheduledDate instanceof Date
                              ? settlement.scheduledDate.toISOString()
                              : typeof settlement.scheduledDate === "string"
                                ? settlement.scheduledDate
                                : undefined
                          }
                        >
                          {formatDate(settlement.scheduledDate, locale)}
                        </time>
                      )}
                    </dd>
                  </div>
                  {settlement.bankAccount && (
                    <div>
                      <dt className="hua-detail-label">{t("account")}</dt>
                      <dd className="hua-detail-value">
                        {settlement.bankAccount}
                      </dd>
                    </div>
                  )}
                  {settlement.expectedPayout && (
                    <div>
                      <dt className="hua-detail-label">{t("payout")}</dt>
                      <dd className="hua-detail-value">
                        {settlement.expectedPayout}
                      </dd>
                    </div>
                  )}
                </dl>
              </section>
            )}

            {fees.length > 0 && (
              <section
                className="hua-detail-panel"
                aria-label={t("feesName")}
                role="region"
              >
                <h3 className="hua-detail-section">{t("fees")}</h3>
                <dl className="hua-detail-list">
                  {fees.map((fee) => (
                    <div
                      key={fee.label}
                      className="hua-detail-spread hua-detail-value"
                    >
                      <div>
                        <dt className="hua-detail-medium">{fee.label}</dt>
                        {fee.description && (
                          <dd className="hua-detail-note">{fee.description}</dd>
                        )}
                      </div>
                      <dd>
                        {formatAmount(
                          fee.amount,
                          fee.currency ?? defaultCurrency,
                          locale,
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            {showEvents && (
              <section
                className="hua-detail-panel"
                aria-label={t("log")}
                role="region"
              >
                <h3 className="hua-detail-section">{t("log")}</h3>
                {events.length === 0 ? (
                  (emptyState ?? (
                    <DashboardEmptyState
                      icon="activity"
                      title={t("empty")}
                      description={
                        transaction
                          ? t("emptyDescription")
                          : labels?.emptyDescription
                      }
                      size="sm"
                    />
                  ))
                ) : (
                  <ol
                    className="hua-detail-list"
                    role="list"
                    aria-label={t("events")}
                  >
                    {events.map((event) => (
                      <li
                        key={event.id}
                        role="listitem"
                        className="hua-detail-event"
                      >
                        <div
                          className="hua-detail-icon"
                          style={getEventStyle(event.status)}
                          aria-hidden="true"
                        >
                          <Icon name={event.icon ?? "activity"} dot="w-4 h-4" />
                        </div>
                        <div className="hua-detail-grow">
                          <div className="hua-detail-spread hua-detail-medium">
                            <span>{event.title}</span>
                            <time
                              dateTime={
                                event.timestamp instanceof Date
                                  ? event.timestamp.toISOString()
                                  : typeof event.timestamp === "string"
                                    ? event.timestamp
                                    : undefined
                              }
                              className="hua-detail-note"
                            >
                              {formatDate(event.timestamp, locale)}
                            </time>
                          </div>
                          {event.description && (
                            <p className="hua-detail-note">
                              {event.description}
                            </p>
                          )}
                          {event.actor && (
                            <p
                              className="hua-detail-note"
                              aria-label={`${t("actor")}: ${event.actor}`}
                            >
                              {t("actor")}: {event.actor}
                            </p>
                          )}
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            )}
          </>
        )}
      </DetailDrawer>
    </>
  );
};

TransactionDetailDrawer.displayName = "TransactionDetailDrawer";
