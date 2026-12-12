"use client";

import React, { useMemo } from "react";
import {
  arrow,
  autoUpdate,
  flip,
  offset as gap,
  shift,
  useFloating,
  useMergeRefs,
} from "@floating-ui/react";
import { resolveDot } from "../hooks/useDotMap";
import { useWebRecipeStyle } from "./web-recipe-style";
import { Slot } from "../lib/Slot";
import { useAccessibleOverlay } from "../lib/accessible-overlay";

// ─── Shared design tokens ─────────────────────────────────────────────────────

const BASE_ROOT = { position: "relative" } as const;
const BASE_TRIGGER = { display: "inline-block", cursor: "pointer" } as const;

const BASE_PANEL: React.CSSProperties = {
  position: "absolute",
  zIndex: 50,
  backgroundColor: "var(--color-popover, var(--background))",
  color: "var(--color-popover-foreground, var(--foreground))",
  border: "1px solid var(--color-border)",
  ...resolveDot("rounded-lg p-4"),
  boxShadow:
    "0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)",
  minWidth: "200px",
};

// ─── Position helpers ─────────────────────────────────────────────────────────

const ANCHORED_PANEL: React.CSSProperties = {
  ...BASE_PANEL,
  boxSizing: "border-box",
  width: "max-content",
  maxWidth: "calc(100vw - 16px)",
  minWidth: "min(200px, 100vw - 16px)",
};

/** CSS border-trick arrow pointing toward the trigger */
function getArrowStyle(
  position: "top" | "bottom" | "left" | "right",
): React.CSSProperties {
  const base: React.CSSProperties = {
    position: "absolute",
    width: 0,
    height: 0,
    border: "5px solid transparent",
  };

  const color = "var(--color-border)";

  switch (position) {
    case "top":
      // Arrow points down (below the panel, toward trigger)
      return {
        ...base,
        top: "100%",
        left: "50%",
        transform: "translateX(-50%)",
        borderTopColor: color,
        borderBottom: "none",
      };
    case "bottom":
      // Arrow points up (above the panel, toward trigger)
      return {
        ...base,
        bottom: "100%",
        left: "50%",
        transform: "translateX(-50%)",
        borderBottomColor: color,
        borderTop: "none",
      };
    case "left":
      // Arrow points right (toward trigger on the right)
      return {
        ...base,
        left: "100%",
        top: "50%",
        transform: "translateY(-50%)",
        borderLeftColor: color,
        borderRight: "none",
      };
    case "right":
      // Arrow points left (toward trigger on the left)
      return {
        ...base,
        right: "100%",
        top: "50%",
        transform: "translateY(-50%)",
        borderRightColor: color,
        borderLeft: "none",
      };
  }
}

// ─── Types ────────────────────────────────────────────────────────────────────

/**
 * Popover 컴포넌트의 props / Popover component props
 * @typedef {Object} PopoverProps
 * @property {React.ReactNode} children - Popover 내용 / Popover content
 * @property {React.ReactNode} trigger - Popover를 열기 위한 트리거 요소 / Trigger element to open popover
 * @property {boolean} [open] - 제어 모드에서 열림/닫힘 상태 / Open/close state in controlled mode
 * @property {(open: boolean) => void} [onOpenChange] - 상태 변경 콜백 / State change callback
 * @property {"top" | "bottom" | "left" | "right"} [position="bottom"] - Popover 표시 위치 / Popover display position
 * @property {"start" | "center" | "end"} [align="center"] - Popover 정렬 / Popover alignment
 * @property {number} [offset=8] - 트리거와 Popover 사이 간격 (px) / Spacing between trigger and popover (px)
 * @property {boolean} [disabled=false] - Popover 비활성화 여부 / Disable popover
 * @property {string} [contentDot] - dot utility string for popover panel / 팝오버 패널 dot 유틸리티
 * @property {React.CSSProperties} [contentStyle] - inline style for popover panel / 팝오버 패널 인라인 스타일
 * @property {boolean} [fullWidth] - 트리거를 full-width로 렌더링 / Render trigger as full-width
 * @property {string} [dot] - dot utility string for wrapper / 래퍼 dot 유틸리티
 * @property {React.CSSProperties} [style] - inline style for wrapper / 래퍼 인라인 스타일
 */
export interface PopoverProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  trigger: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  position?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
  offset?: number;
  disabled?: boolean;
  /** dot utility string for popover content panel */
  contentDot?: string;
  /** inline style overrides for popover content panel */
  contentStyle?: React.CSSProperties;
  /** Render trigger as full-width (DatePicker etc.) */
  fullWidth?: boolean;
  dot?: string;
  style?: React.CSSProperties;
  /** Panel name, otherwise labelled by the actual trigger. */
  contentLabel?: string;
  contentLabelledBy?: string;
  contentDescribedBy?: string;
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  closeOnEscape?: boolean;
}

// ─── Component ────────────────────────────────────────────────────────────────

/**
 * Popover 컴포넌트 / Popover component
 *
 * 트리거 요소를 클릭하면 표시되는 팝오버 컴포넌트입니다.
 * 외부 클릭 시 자동으로 닫힙니다.
 *
 * Popover component that appears when the trigger element is clicked.
 * Automatically closes when clicking outside.
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * <Popover trigger={<Button>열기</Button>}>
 *   <div style={{ padding: 16 }}>Popover 내용</div>
 * </Popover>
 *
 * @example
 * // 제어 모드 / Controlled mode
 * const [open, setOpen] = useState(false)
 * <Popover
 *   open={open}
 *   onOpenChange={setOpen}
 *   trigger={<Button>제어 모드</Button>}
 *   position="top"
 * >
 *   <div style={{ padding: 16 }}>내용</div>
 * </Popover>
 *
 * @param {PopoverProps} props - Popover 컴포넌트의 props / Popover component props
 * @param {React.Ref<HTMLDivElement>} ref - div 요소 ref / div element ref
 * @returns {JSX.Element} Popover 컴포넌트 / Popover component
 */
const Popover = React.forwardRef<HTMLDivElement, PopoverProps>(
  (
    {
      dot: dotProp,
      style,
      className,
      children,
      trigger,
      open: controlledOpen,
      onOpenChange,
      position = "bottom",
      align = "center",
      offset = 8,
      disabled = false,
      contentDot,
      contentStyle,
      fullWidth = false,
      contentLabel,
      contentLabelledBy,
      contentDescribedBy,
      initialFocusRef,
      closeOnEscape = true,
      ...props
    },
    ref,
  ) => {
    const [internalOpen, setInternalOpen] = React.useState(false);
    const triggerRef = React.useRef<HTMLDivElement>(null);
    const triggerElementRef = React.useRef<HTMLElement>(null);
    const popoverRef = React.useRef<HTMLDivElement>(null);
    const restoreFocusRef = React.useRef(true);
    const generatedId = React.useId();
    const panelId = `popover-${generatedId}`;
    const slottableTrigger =
      React.isValidElement(trigger) && trigger.type !== React.Fragment;
    const triggerProps = slottableTrigger
      ? (trigger.props as React.HTMLAttributes<HTMLElement>)
      : undefined;
    const triggerId = triggerProps?.id ?? `${panelId}-trigger`;
    const nativeInteractiveTrigger =
      slottableTrigger &&
      typeof trigger.type === "string" &&
      /^(button|input|select|textarea|a|summary)$/.test(trigger.type);
    const isControlled = controlledOpen !== undefined;
    const isOpen = isControlled ? controlledOpen : internalOpen;

    const handleOpenChange = React.useCallback(
      (newOpen: boolean) => {
        if (disabled && newOpen) return;
        if (!isControlled) {
          setInternalOpen(newOpen);
        }
        onOpenChange?.(newOpen);
      },
      [disabled, isControlled, onOpenChange],
    );

    const handleTriggerClick = (event: React.MouseEvent<HTMLDivElement>) => {
      if (
        event.defaultPrevented ||
        disabled ||
        triggerElementRef.current?.matches(":disabled")
      )
        return;
      restoreFocusRef.current = true;
      handleOpenChange(!isOpen);
    };

    useAccessibleOverlay({
      active: isOpen,
      modal: false,
      closeOnEscape,
      panelId,
      rootRef: triggerRef,
      panelRef: popoverRef,
      triggerRef: triggerElementRef,
      initialFocusRef,
      shouldRestoreFocus: () => restoreFocusRef.current,
      onClose: () => {
        restoreFocusRef.current = true;
        handleOpenChange(false);
      },
      onClickAway: (event) => {
        if (triggerRef.current?.contains(event.target as Node)) return;
        restoreFocusRef.current = false;
        handleOpenChange(false);
      },
    });

    const handleTriggerKeyDown = (
      event: React.KeyboardEvent<HTMLDivElement>,
    ) => {
      const element = triggerElementRef.current;
      if (
        event.defaultPrevented ||
        disabled ||
        event.target !== element ||
        !element
      )
        return;
      // Native buttons and links retain their native activation, not a second synthetic click.
      if (element.matches("button, input, select, textarea, a[href], summary"))
        return;
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        if (!event.repeat) element.click();
      }
    };
    const triggerSemantics = {
      id: triggerId,
      "aria-expanded": isOpen,
      "aria-controls": panelId,
      "aria-haspopup": "dialog" as const,
      "aria-disabled": disabled || undefined,
    };

    const root = useWebRecipeStyle({
      part: "popover",
      base: BASE_ROOT,
      dot: dotProp,
      style,
      className,
    });

    const triggerWrapperStyle: React.CSSProperties = useMemo(
      () => ({
        display: fullWidth ? "block" : "inline-block",
        width: fullWidth ? "100%" : undefined,
        cursor: "pointer",
      }),
      [fullWidth],
    );

    // Keep dismissal and focus with the shared overlay. Only geometry belongs
    // to Floating UI. A horizontal trigger may have no space on either side.
    const arrowRef = React.useRef<HTMLDivElement>(null);
    const { refs, floatingStyles, placement, middlewareData } = useFloating({
      open: isOpen,
      placement: align === "center" ? position : `${position}-${align}`,
      transform: false,
      whileElementsMounted: autoUpdate,
      middleware: [
        gap(offset),
        flip({
          padding: 8,
          crossAxis: false,
          fallbackAxisSideDirection: "end",
        }),
        shift({ padding: 8, crossAxis: true }),
        arrow({ element: arrowRef, padding: 8 }),
      ],
    });
    const anchorRef = useMergeRefs([triggerElementRef, refs.setReference]);
    const panelRef = useMergeRefs([popoverRef, refs.setFloating]);
    const side = placement.split("-")[0] as typeof position;
    const panel = useWebRecipeStyle({
      part: "popover-panel",
      base: ANCHORED_PANEL,
      dot: contentDot,
      style: contentStyle,
    });
    const arrowStyle = getArrowStyle(side);
    if (middlewareData.arrow?.x != null) {
      arrowStyle.left = middlewareData.arrow.x;
      arrowStyle.transform = "none";
    }
    if (middlewareData.arrow?.y != null) {
      arrowStyle.top = middlewareData.arrow.y;
      arrowStyle.transform = "none";
    }

    return (
      <div ref={ref} className={root.className} style={root.style} {...props}>
        {root.resources}
        {/* 트리거 */}
        <div
          ref={triggerRef}
          onClick={handleTriggerClick}
          onKeyDown={handleTriggerKeyDown}
          style={triggerWrapperStyle}
        >
          {slottableTrigger ? (
            <Slot
              ref={anchorRef}
              role={nativeInteractiveTrigger ? undefined : "button"}
              tabIndex={
                nativeInteractiveTrigger ? undefined : disabled ? -1 : 0
              }
              {...triggerSemantics}
            >
              {trigger}
            </Slot>
          ) : (
            <span
              ref={anchorRef}
              role="button"
              tabIndex={disabled ? -1 : 0}
              {...triggerSemantics}
            >
              {trigger}
            </span>
          )}
        </div>

        {/* 팝오버 패널 */}
        {isOpen && (
          <div
            ref={panelRef}
            role="dialog"
            id={panelId}
            tabIndex={-1}
            aria-label={contentLabel}
            aria-labelledby={
              contentLabelledBy ?? (contentLabel ? undefined : triggerId)
            }
            aria-describedby={contentDescribedBy}
            data-position={side}
            data-align={align}
            className={panel.className}
            style={{ ...floatingStyles, ...panel.style }}
          >
            {panel.resources}
            {/* 화살표 */}
            <div ref={arrowRef} aria-hidden="true" style={arrowStyle} />

            {/* 내용 */}
            <div style={{ position: "relative", zIndex: 10 }}>{children}</div>
          </div>
        )}
      </div>
    );
  },
);
Popover.displayName = "Popover";

// ─── Convenience sub-components ───────────────────────────────────────────────

export interface PopoverTriggerProps extends React.HTMLAttributes<HTMLDivElement> {
  dot?: string;
  style?: React.CSSProperties;
}

export const PopoverTrigger = React.forwardRef<
  HTMLDivElement,
  PopoverTriggerProps
>(({ dot, style, className, children, ...props }, ref) => {
  const web = useWebRecipeStyle({
    part: "popover-trigger",
    base: BASE_TRIGGER,
    dot,
    style,
    className,
  });
  return (
    <div ref={ref} className={web.className} style={web.style} {...props}>
      {web.resources}
      {children}
    </div>
  );
});
PopoverTrigger.displayName = "PopoverTrigger";

export interface PopoverContentProps extends React.HTMLAttributes<HTMLDivElement> {
  dot?: string;
  style?: React.CSSProperties;
}

export const PopoverContent = React.forwardRef<
  HTMLDivElement,
  PopoverContentProps
>(({ dot, style, className, children, ...props }, ref) => {
  const web = useWebRecipeStyle({
    part: "popover-panel",
    base: BASE_PANEL,
    dot,
    style,
    className,
  });
  return (
    <div ref={ref} className={web.className} style={web.style} {...props}>
      {web.resources}
      {children}
    </div>
  );
});
PopoverContent.displayName = "PopoverContent";

export { Popover };
