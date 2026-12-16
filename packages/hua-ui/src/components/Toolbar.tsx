"use client";
import { webRecipeStyle } from "./web-recipe-style";
import { controlLabels, type LabelOverrides } from "./control-labels";

import React from "react";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { Button } from "./Button";
import { Dropdown, DropdownItem, DropdownMenu } from "./Dropdown";
import { Icon } from "./Icon";
import type { IconName } from "../lib/icons";

type ToolbarVariant = "plain" | "cards";

/**
 * 툴바 액션 인터페이스 / ToolbarAction interface
 * @typedef {Object} ToolbarAction
 * @property {string} label - 액션 라벨 / Action label
 * @property {() => void} [onClick] - 클릭 핸들러 / Click handler
 * @property {string} [href] - 링크 URL / Link URL
 * @property {IconName | React.ReactNode} [icon] - 아이콘 / Icon
 * @property {"primary" | "secondary" | "ghost"} [appearance="secondary"] - 액션 스타일 / Action style
 * @property {boolean} [loading] - 로딩 상태 / Loading state
 */
export interface ToolbarAction {
  label: string;
  onClick?: () => void;
  href?: string;
  icon?: IconName | React.ReactNode;
  appearance?: "primary" | "secondary" | "ghost";
  loading?: boolean;
}

/**
 * 날짜 프리셋 인터페이스 / DatePreset interface
 * @typedef {Object} DatePreset
 * @property {string} label - 프리셋 라벨 / Preset label
 * @property {string} value - 프리셋 값 / Preset value
 */
export interface DatePreset {
  label: string;
  value: string;
}

/**
 * 날짜 범위 설정 인터페이스 / DateRangeConfig interface
 * @typedef {Object} DateRangeConfig
 * @property {{ from: Date; to: Date } | null} value - 날짜 범위 값 / Date range value
 * @property {DatePreset[]} [presets] - 날짜 프리셋 배열 / Date preset array
 * @property {(preset: DatePreset) => void} [onSelectPreset] - 프리셋 선택 핸들러 / Preset selection handler
 * @property {() => void} [onCustomRange] - 커스텀 범위 선택 핸들러 / Custom range selection handler
 * @property {string} [display] - 표시 텍스트 / Display text
 */
export interface DateRangeConfig {
  value: { from: Date; to: Date } | null;
  presets?: DatePreset[];
  onSelectPreset?: (preset: DatePreset) => void;
  onCustomRange?: () => void;
  display?: string;
}

const copy = {
  dateRange: ["날짜 범위", "Date range"],
  choose: ["날짜 범위 선택", "Select date range"],
  custom: ["사용자 지정...", "Custom..."],
  refresh: ["새로고침", "Refresh"],
  refreshData: ["데이터 새로고침", "Refresh data"],
  updated: ["업데이트", "Updated"],
} as const;
/**
 * Toolbar 컴포넌트의 props / Toolbar component props
 * @typedef {Object} ToolbarProps
 * @property {React.ReactNode} [title] - 툴바 제목 / Toolbar title
 * @property {React.ReactNode} [description] - 툴바 설명 / Toolbar description
 * @property {React.ReactNode} [meta] - 메타 정보 / Meta information
 * @property {"plain" | "cards"} [variant="cards"] - 툴바 스타일 변형 / Toolbar style variant
 * @property {DateRangeConfig} [dateRange] - 날짜 범위 설정 / Date range configuration
 * @property {React.ReactNode} [filters] - 필터 컴포넌트 / Filter component
 * @property {ToolbarAction[]} [actions] - 액션 버튼 배열 / Action buttons array
 * @property {() => void} [onRefresh] - 새로고침 핸들러 / Refresh handler
 * @property {string} [lastUpdated] - 마지막 업데이트 시간 / Last updated time
 * @property {string} [dot] - dot 유틸리티 스트링 / dot utility string
 */
export interface ToolbarProps extends Omit<
  React.HTMLAttributes<HTMLDivElement>,
  "title"
> {
  /** Overrides built-in text. Explicit content props take precedence. */
  labels?: LabelOverrides<typeof copy>;
  locale?: string;
  title?: React.ReactNode;
  description?: React.ReactNode;
  meta?: React.ReactNode;
  variant?: ToolbarVariant;
  dateRange?: DateRangeConfig;
  filters?: React.ReactNode;
  actions?: ToolbarAction[];
  onRefresh?: () => void;
  lastUpdated?: string;
  dot?: string;
}

const menu = webRecipeStyle("toolbar-menu", {
  maxHeight: "min(16rem, 50dvh)",
  overflowY: "auto",
});
const row = {
  display: "flex",
  flexWrap: "wrap",
  gap: "0.5rem",
  minWidth: 0,
} as const;
const line = "1px solid var(--color-border, #e2e8f0)";
const text = "var(--color-foreground, #0f172a)";
const muted = "var(--color-muted-foreground, #64748b)";
const card = "var(--color-card, #fff)";
const recipe = webRecipeStyle(
  "toolbar",
  {
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    overflowWrap: "anywhere",
  },
  [
    [
      '[data-variant="cards"]',
      {
        borderRadius: "0.75rem",
        border: line,
        backgroundColor: card,
        boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
      },
    ],
    [
      " .hua-tool-body",
      {
        display: "flex",
        flexDirection: "column",
        gap: "1rem",
        padding: "1.25rem min(1.5rem, 6%)",
      },
    ],
    [
      " .hua-tool-heading",
      { display: "flex", flexDirection: "column", gap: "0.5rem" },
    ],
    [" .hua-tool-title", { fontSize: "1.25rem", fontWeight: 600, color: text }],
    [" .hua-tool-description", { fontSize: "0.875rem", color: muted }],
    [" .hua-tool-controls", row],
    [" .hua-tool-controls > *", { minWidth: 0, maxWidth: "100%" }],
    [
      " .hua-tool-controls button",
      { maxWidth: "100%", whiteSpace: "normal", overflowWrap: "anywhere" },
    ],
    [" .hua-tool-refresh", { color: text }],
    [
      " .hua-tool-extra",
      {
        display: "flex",
        flexDirection: "column",
        gap: "0.75rem",
        paddingTop: "0.75rem",
        borderTop: line,
      },
    ],
    [
      " .hua-tool-filters",
      {
        ...row,
        alignItems: "center",
        gap: "0.75rem",
        fontSize: "0.875rem",
        color: text,
      },
    ],
    [" .hua-tool-updated", { fontSize: "0.75rem", color: muted }],
    [
      " .hua-tool-actions",
      {
        ...row,
        justifyContent: "flex-end",
        paddingTop: "1rem",
        borderTop: line,
      },
    ],
    [
      " .hua-tool-action",
      {
        display: "inline-flex",
        overflowWrap: "anywhere",
        maxWidth: "100%",
        boxSizing: "border-box",
        alignItems: "center",
        gap: "0.5rem",
        borderRadius: "0.5rem",
        padding: "0.5rem 0.75rem",
        fontSize: "0.875rem",
        fontWeight: 500,
        cursor: "pointer",
        border: "none",
        background: "transparent",
        color: "var(--color-card-foreground, #475569)",
      },
    ],
    [
      " .hua-tool-primary",
      {
        backgroundColor: "var(--color-primary, #6366f1)",
        color: "var(--color-primary-foreground, #fff)",
      },
    ],
    [" .hua-tool-secondary", { border: line, backgroundColor: card }],
  ],
);

const ToolbarButton: React.FC<ToolbarAction> = ({
  label,
  onClick,
  href,
  icon,
  appearance = "secondary",
  loading,
}) => {
  const content = (
    <>
      {icon &&
        (typeof icon === "string" ? (
          <Icon name={icon as IconName} dot="w-4 h-4" />
        ) : (
          icon
        ))}
      <span>{label}</span>
    </>
  );

  const actionClass = "hua-tool-action hua-tool-" + appearance;
  if (href) {
    return (
      <a className={actionClass} href={href}>
        {content}
      </a>
    );
  }

  return (
    <button
      type="button"
      className={actionClass}
      onClick={onClick}
      disabled={loading}
    >
      {content}
    </button>
  );
};

function RangePicker({
  dateRange,
  t,
}: {
  dateRange: DateRangeConfig;
  t: (key: keyof typeof copy) => string;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <Dropdown
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button
          variant="outline"
          size="sm"
          dot="gap-2"
          aria-label={`${t("choose")}: ${dateRange.display || t("dateRange")}`}
        >
          <Icon name="calendar" dot="w-4 h-4" />
          {dateRange.display || t("dateRange")}
        </Button>
      }
    >
      <DropdownMenu className={menu.id}>
        {dateRange.presets?.map((preset) => (
          <DropdownItem
            key={preset.value}
            onClick={() => {
              setOpen(false);
              dateRange.onSelectPreset?.(preset);
            }}
          >
            {preset.label}
          </DropdownItem>
        ))}
        {dateRange.onCustomRange && (
          <DropdownItem
            onClick={() => {
              setOpen(false);
              dateRange.onCustomRange?.();
            }}
          >
            {t("custom")}
          </DropdownItem>
        )}
      </DropdownMenu>
    </Dropdown>
  );
}

export const Toolbar = React.forwardRef<HTMLDivElement, ToolbarProps>(
  (
    {
      locale,
      labels,
      title,
      description,
      meta,
      variant = "cards",
      dateRange,
      filters,
      actions,
      onRefresh,
      lastUpdated,
      dot,
      className,
      style,
      ...props
    },
    ref,
  ) => {
    const t = controlLabels(copy, locale ?? props.lang ?? "ko-KR", labels);
    return (
      <>
        {recipe.resource}
        {menu.resource}
        <div
          className={[recipe.id, className].filter(Boolean).join(" ")}
          data-variant={variant}
          ref={ref}
          style={mergeStyles(resolveDot(dot), style)}
          {...props}
        >
          <div className="hua-tool-body">
            <div className="hua-tool-heading">
              <div>
                {title && <div className="hua-tool-title">{title}</div>}
                {description && (
                  <p className="hua-tool-description">{description}</p>
                )}
              </div>
              <div className="hua-tool-controls">
                {dateRange && <RangePicker dateRange={dateRange} t={t} />}
                {onRefresh && (
                  <Button
                    variant="ghost"
                    size="sm"
                    dot="gap-2"
                    className="hua-tool-refresh"
                    onClick={onRefresh}
                    aria-label={t("refreshData")}
                  >
                    <Icon name="refresh" dot="w-4 h-4" />
                    {t("refresh")}
                  </Button>
                )}
              </div>
            </div>

            {(filters || meta || lastUpdated) && (
              <div className="hua-tool-extra">
                <div className="hua-tool-filters">
                  {filters}
                  {meta}
                </div>
                {lastUpdated && (
                  <span className="hua-tool-updated">
                    {t("updated")}: {lastUpdated}
                  </span>
                )}
              </div>
            )}

            {actions && actions.length > 0 && (
              <div className="hua-tool-actions">
                {actions.map((action) => (
                  <ToolbarButton key={action.label} {...action} />
                ))}
              </div>
            )}
          </div>
        </div>
      </>
    );
  },
);

Toolbar.displayName = "Toolbar";
