"use client";

import React, { useCallback } from "react";
import { Button } from "./Button";
import { Icon } from "./Icon";
import type { IconName } from "../lib/icons";
import { dot, dotMap, getDotConfigVersion, parse } from "@hua-labs/dot";
import { dotCSS } from "@hua-labs/dot/class";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { mergeCallerBorderStyle } from "../lib/styles/caller-border";
import { useWebRecipeStyle } from "./web-recipe-style";
import { hasLayerRollback, useWebDotStyles } from "./DotStyleContext";
import { joinWebClassNames } from "../lib/web-classname";

// Keep responsive labels available without a host Tailwind scan, including SSR.
const ROOT_PADDING_SIDES = ["Top", "Right", "Bottom", "Left"] as const;
const desktopLabel = dotCSS("hidden sm:inline");
const mobileLabel = dotCSS("sm:hidden");
const selectLabel = dotCSS("inline ml-1.5 sm:ml-2");

/**
 * ActionButton 인터페이스
 * @typedef {Object} ActionButton
 * @property {string} label - 버튼 라벨 (데스크톱)
 * @property {string} [labelMobile] - 버튼 라벨 (모바일, 없으면 label 사용)
 * @property {IconName} [icon] - 버튼 아이콘
 * @property {() => void} onClick - 클릭 핸들러
 * @property {boolean} [disabled] - 비활성화 여부
 * @property {'default' | 'outline' | 'destructive' | 'ghost'} [variant='outline'] - 버튼 스타일
 * @property {Object} [badge] - 배지 정보
 * @property {number} badge.count - 배지 숫자
 * @property {'blue' | 'red' | 'gray' | 'green'} [badge.color='gray'] - 배지 색상
 * @property {string} [className] - Legacy Dot for both item hosts in this major
 */
export interface ActionButton {
  label: string;
  labelMobile?: string; // 모바일에서 표시할 짧은 텍스트
  icon?: IconName;
  onClick: () => void;
  disabled?: boolean;
  variant?: "default" | "outline" | "destructive" | "ghost";
  badge?: {
    count: number;
    color?: "blue" | "red" | "gray" | "green";
  };
  /** Legacy Dot input for both item hosts in this major. */
  className?: string;
  /** Dot for the button. An explicit value replaces its legacy Dot input. */
  dot?: string | undefined;
  /** Dot for the wrapper div. An explicit value replaces its legacy Dot input. */
  wrapperDot?: string | undefined;
  /** App-supplied CSS class for the wrapper div. */
  wrapperClassName?: string;
}

function useActionItemDefaults(defaults: string, input?: string) {
  const configVersion = getDotConfigVersion();
  return React.useMemo(() => {
    const inline = { ...resolveDot(defaults) };
    const recipe: React.CSSProperties = {};
    if (!input) return { inline, recipe };

    // Keep defaults inline unless a supported Dot bucket writes that property.
    const breakpoints = new Set([
      undefined,
      ...parse(input).flatMap((token) => token.variants),
    ]);
    const maps = [...breakpoints].flatMap((breakpoint) => {
      const styles = dotMap(input, { target: "web", dark: true, breakpoint });
      return [styles.base, styles.hover, styles.focus, styles["focus-visible"]];
    });
    if (
      maps.some(
        (style) =>
          style?.flex != null ||
          style?.flexGrow != null ||
          style?.flexShrink != null ||
          style?.flexBasis != null,
      )
    ) {
      recipe.flex = inline.flex;
      delete inline.flex;
    }
    if (maps.some((style) => style?.minWidth != null)) {
      recipe.minWidth = inline.minWidth;
      delete inline.minWidth;
    }
    return { inline, recipe };
  }, [defaults, input, configVersion]);
}

function ActionItemWrapper({
  action,
  children,
}: {
  action: ActionButton;
  children: React.ReactNode;
}) {
  const defaults = "flex-1 sm:flex-initial min-w-[100px]";
  const explicitDot = Object.prototype.hasOwnProperty.call(
    action,
    "wrapperDot",
  );
  const wrapperDot = explicitDot ? action.wrapperDot : action.className;
  const explicitInput = explicitDot ? action.wrapperDot : undefined;
  const base = useActionItemDefaults(defaults, explicitInput);
  const web = useWebRecipeStyle({
    part: "action-toolbar-item",
    base: base.recipe,
    dot: explicitInput,
    style: base.inline,
    className: action.wrapperClassName,
    variantMode: "style-map",
  });
  const useCss = web.enabled && explicitDot && Boolean(wrapperDot?.trim());

  return (
    <div
      className={useCss ? web.className : action.wrapperClassName}
      style={
        useCss
          ? web.style
          : dot([defaults, wrapperDot].filter(Boolean).join(" "))
      }
    >
      {useCss && web.resources}
      {children}
    </div>
  );
}

/**
 * ActionToolbar 컴포넌트의 props / ActionToolbar component props
 * @typedef {Object} ActionToolbarProps
 * @property {boolean} [isSelectMode=false] - 선택 모드 활성화 여부 / Enable select mode
 * @property {number} [totalCount=0] - 전체 항목 개수 / Total item count
 * @property {number} [selectedCount=0] - 선택된 항목 개수 / Selected item count
 * @property {ActionButton[]} [actions=[]] - 일반 모드 액션 버튼들 / Normal mode action buttons
 * @property {ActionButton[]} [selectModeActions=[]] - 선택 모드 액션 버튼들 / Select mode action buttons
 * @property {() => void} [onToggleSelectMode] - 선택 모드 토글 함수 / Toggle select mode function
 * @property {() => void} [onToggleSelectAll] - 전체 선택/해제 함수 / Toggle select all function
 * @property {() => void} [onCancelSelect] - 선택 모드 취소 함수 / Cancel select mode function
 * @property {boolean} [loading=false] - 로딩 상태 / Loading state
 * @extends {React.HTMLAttributes<HTMLDivElement>}
 */
export interface ActionToolbarProps extends React.HTMLAttributes<HTMLDivElement> {
  /** 선택 모드 활성화 여부 */
  isSelectMode?: boolean;
  /** 전체 항목 개수 */
  totalCount?: number;
  /** 선택된 항목 개수 */
  selectedCount?: number;
  /** 일반 모드 액션 버튼들 */
  actions?: ActionButton[];
  /** 선택 모드 액션 버튼들 */
  selectModeActions?: ActionButton[];
  /** 선택 모드 토글 함수 */
  onToggleSelectMode?: () => void;
  /** 전체 선택/해제 함수 */
  onToggleSelectAll?: () => void;
  /** 선택 모드 취소 함수 */
  onCancelSelect?: () => void;
  /** 로딩 상태 */
  loading?: boolean;
  /** dot 유틸리티 스타일 */
  dot?: string;
  /** 추가 인라인 스타일 */
  style?: React.CSSProperties;
}

/**
 * ActionToolbar 컴포넌트 / ActionToolbar component
 *
 * 범용 액션 툴바 컴포넌트입니다.
 * 알림, 로그 관리, 대시보드 등에서 재사용 가능한 액션 버튼 영역을 제공합니다.
 * 선택 모드, 일괄 액션, 반응형 레이아웃을 지원합니다.
 *
 * Universal action toolbar component.
 * Provides reusable action button area for notifications, log management, dashboard, etc.
 * Supports select mode, batch actions, and responsive layout.
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * ```tsx
 * <ActionToolbar
 *   isSelectMode={isSelectMode}
 *   totalCount={notifications.length}
 *   selectedCount={selectedIds.size}
 *   actions={[
 *     {
 *       label: "모두 읽음",
 *       labelMobile: "읽음",
 *       icon: "check",
 *       onClick: handleMarkAllAsRead,
 *       disabled: unreadCount === 0,
 *       badge: { count: unreadCount, color: 'blue' }
 *     }
 *   ]}
 *   selectModeActions={[
 *     {
 *       label: "선택 삭제",
 *       labelMobile: "삭제",
 *       icon: "delete",
 *       onClick: handleDeleteSelected,
 *       disabled: selectedIds.size === 0,
 *       badge: { count: selectedIds.size, color: 'red' }
 *     }
 *   ]}
 *   onToggleSelectMode={() => setIsSelectMode(true)}
 *   onToggleSelectAll={handleToggleSelectAll}
 *   onCancelSelect={() => {
 *     setIsSelectMode(false);
 *     setSelectedIds(new Set());
 *   }}
 * />
 * ```
 *
 * @param {ActionToolbarProps} props - ActionToolbar 컴포넌트의 props / ActionToolbar component props
 * @param {React.Ref<HTMLDivElement>} ref - div 요소 ref / div element ref
 * @returns {JSX.Element} ActionToolbar 컴포넌트 / ActionToolbar component
 */
const ActionToolbarComponent = React.forwardRef<
  HTMLDivElement,
  ActionToolbarProps
>(
  (
    {
      isSelectMode = false,
      totalCount = 0,
      selectedCount = 0,
      actions = [],
      selectModeActions = [],
      onToggleSelectMode,
      onToggleSelectAll,
      onCancelSelect,
      loading = false,
      dot: dotProp,
      className,
      style,
      ...props
    },
    ref,
  ) => {
    const english = props.lang?.split("-")[0] === "en";
    const allSelected = totalCount > 0 && selectedCount === totalCount;
    const conditionalTokens = React.useMemo(
      () =>
        dotProp
          ? parse(dotProp).filter((token) => token.variants.length > 0)
          : [],
      [dotProp],
    );
    const conditionalDot = conditionalTokens
      .map((token) => token.raw)
      .join(" ");
    const inlinePadding = conditionalTokens.some((token) =>
      /^p[xytrbl]?$/.test(token.prefix),
    );
    const web = useWebDotStyles(
      hasLayerRollback(style) ? undefined : conditionalDot,
      undefined,
      style,
      "style-map",
      undefined,
      { inlinePadding },
    );
    const baseStyle = mergeStyles(
      {
        backgroundColor: "var(--color-background)",
        boxShadow: "0 1px 2px 0 rgba(0,0,0,0.05)",
        borderWidth: 1,
        borderStyle: "solid",
        borderColor: "var(--color-border)",
        ...resolveDot("mb-4 rounded-lg p-3"),
      },
      resolveDot(dotProp),
    );
    // Change the inline value through CSS, while keeping its priority over app rules.
    if (web.hasDotRules && inlinePadding && baseStyle.padding == null) {
      for (const side of ROOT_PADDING_SIDES) {
        const key = `padding${side}` as const;
        const fallback = baseStyle[key];
        if (typeof fallback === "string") {
          baseStyle[key] =
            `var(--dot-inline-padding-${side.toLowerCase()}, ${fallback})`;
        }
      }
    }

    const getBadgeColor = useCallback((color?: string) => {
      switch (color) {
        case "red":
          return "bg-red-100 dark:bg-red-900 text-red-700 dark:text-red-300";
        case "blue":
          return "bg-indigo-100 dark:bg-indigo-900 text-indigo-700 dark:text-indigo-300";
        case "green":
          return "bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300";
        case "gray":
        default:
          return "bg-muted text-muted-foreground";
      }
    }, []);

    const renderButton = useCallback(
      (action: ActionButton, key: string) => (
        <Button
          key={key}
          variant={action.variant || "outline"}
          size="sm"
          onClick={action.onClick}
          disabled={action.disabled || loading}
          dot={[
            "w-full sm:w-auto flex-1 sm:flex-initial max-w-full min-w-0 h-auto min-h-[44px] box-border",
            Object.prototype.hasOwnProperty.call(action, "dot")
              ? action.dot
              : action.className,
          ]
            .filter(Boolean)
            .join(" ")}
        >
          {action.icon && (
            <Icon
              name={action.icon}
              dot="h-4 w-4 sm:h-3.5 sm:w-3.5 mr-1 sm:mr-1.5"
            />
          )}
          <span
            className={desktopLabel.className}
            style={{
              minWidth: 0,
              whiteSpace: "normal",
              overflowWrap: "anywhere",
            }}
          >
            {action.label}
          </span>
          <span
            className={mobileLabel.className}
            style={{
              minWidth: 0,
              whiteSpace: "normal",
              overflowWrap: "anywhere",
            }}
          >
            {action.labelMobile || action.label}
          </span>
          {action.badge && action.badge.count > 0 && (
            <span
              style={dot(
                [
                  "ml-1.5",
                  getBadgeColor(action.badge.color),
                  "px-1.5 py-0.5 rounded-full text-xs font-semibold",
                ]
                  .filter(Boolean)
                  .join(" "),
              )}
            >
              {action.badge.count}
            </span>
          )}
        </Button>
      ),
      [getBadgeColor, loading],
    );

    const renderAction = (action: ActionButton, key: string) => (
      <ActionItemWrapper key={key} action={action}>
        {renderButton(action, key)}
      </ActionItemWrapper>
    );

    return (
      <div
        ref={ref}
        className={
          web.className
            ? joinWebClassNames(web.className, className)
            : className
        }
        style={mergeCallerBorderStyle(baseStyle, style)}
        {...props}
      >
        {web.resources}
        {isSelectMode ? (
          <div style={dot("w-full min-w-0 flex flex-wrap items-center gap-2")}>
            <span role="status" style={{ fontVariantNumeric: "tabular-nums" }}>
              {selectedCount} / {totalCount}
            </span>
            {onToggleSelectAll && (
              <Button
                variant="outline"
                size="sm"
                onClick={onToggleSelectAll}
                disabled={loading || totalCount === 0}
                dot="flex-1 sm:flex-initial min-w-[100px]"
              >
                <Icon
                  name={allSelected ? "square" : "check"}
                  dot="h-4 w-4 sm:h-3.5 sm:w-3.5 mr-1 sm:mr-1.5"
                />
                <span
                  className={desktopLabel.className}
                  style={{
                    minWidth: 0,
                    whiteSpace: "normal",
                    overflowWrap: "anywhere",
                  }}
                >
                  {allSelected
                    ? english
                      ? "Clear all"
                      : "전체 해제"
                    : english
                      ? "Select all"
                      : "전체 선택"}
                </span>
                <span
                  className={mobileLabel.className}
                  style={{
                    minWidth: 0,
                    whiteSpace: "normal",
                    overflowWrap: "anywhere",
                  }}
                >
                  {allSelected
                    ? english
                      ? "Clear"
                      : "해제"
                    : english
                      ? "All"
                      : "전체"}
                </span>
              </Button>
            )}

            {/* 선택 모드 액션 버튼들 */}
            {selectModeActions.map((action, index) =>
              renderAction(action, `select-action-${index}`),
            )}

            {/* 취소 버튼 */}
            {onCancelSelect && (
              <Button
                variant="outline"
                size="sm"
                onClick={onCancelSelect}
                dot="flex-1 sm:flex-initial min-w-[80px]"
              >
                {english ? "Cancel" : "취소"}
              </Button>
            )}
          </div>
        ) : (
          <div style={dot("w-full min-w-0 flex flex-wrap items-center gap-2")}>
            {/* 선택 모드 진입 버튼 */}
            {onToggleSelectMode && (
              <Button
                variant="outline"
                size="sm"
                onClick={onToggleSelectMode}
                disabled={loading || totalCount === 0}
                dot="flex-1 sm:flex-initial min-w-[80px] sm:min-w-[auto] px-2 sm:px-3"
                title={
                  totalCount === 0
                    ? english
                      ? "No items"
                      : "항목이 없습니다"
                    : english
                      ? "Select items"
                      : "여러 항목 선택"
                }
              >
                <Icon name="check" dot="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                <span className={selectLabel.className}>
                  {english ? "Select" : "선택"}
                </span>
              </Button>
            )}

            {/* 일반 모드 액션 버튼들 */}
            {actions.map((action, index) =>
              renderAction(action, `action-${index}`),
            )}
          </div>
        )}
        <style
          dangerouslySetInnerHTML={{
            __html: desktopLabel.css + mobileLabel.css + selectLabel.css,
          }}
        />
      </div>
    );
  },
);

ActionToolbarComponent.displayName = "ActionToolbar";

export const ActionToolbar = React.memo(ActionToolbarComponent);
