"use client";

import React, { useState, useMemo } from "react";
import {
  useFloating,
  autoUpdate,
  offset as floatingOffset,
  flip,
  shift,
  useDismiss,
  useRole,
  useInteractions,
  FloatingPortal,
  FloatingFocusManager,
  FloatingList,
  useListItem,
  useListNavigation,
  useTypeahead,
  useMergeRefs,
  type Placement,
} from "@floating-ui/react";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { createGlassStyle } from "../lib/styles/glass";

// ---------------------------------------------------------------------------
// Static style objects
// ---------------------------------------------------------------------------

const WRAPPER_STYLE: React.CSSProperties = {
  position: "relative",
};

const TRIGGER_WRAPPER_STYLE: React.CSSProperties = {
  display: "inline-block",
};

const PANEL_BASE_STYLE: React.CSSProperties = {
  position: "fixed",
  zIndex: 50,
  minWidth: "min(200px, calc(100vw - 16px))",
  maxWidth: "calc(100vw - 16px)",
  maxHeight: "calc(100dvh - 16px)",
  width: "max-content",
  overflowY: "auto",
  ...resolveDot("py-2 rounded-lg"),
  ...createGlassStyle("light"),
  backgroundColor: "var(--context-menu-bg, var(--color-popover, #fff))",
  color: "var(--context-menu-foreground, var(--color-popover-foreground))",
  boxShadow:
    "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
};

const ITEM_BASE_STYLE: React.CSSProperties = {
  width: "100%",
  display: "flex",
  alignItems: "center",
  ...resolveDot("gap-3 px-4 py-3"),
  fontSize: "0.875rem",
  fontWeight: 500,
  transition: "background-color 200ms ease-in-out, color 200ms ease-in-out",
  background: "none",
  border: "none",
  textAlign: "left" as const,
  cursor: "pointer",
  outline: "none",
  color: "var(--context-menu-item-default-color, var(--color-foreground))",
};

const ITEM_VARIANT_STYLE: Record<string, React.CSSProperties> = {
  default: {
    color: "var(--context-menu-item-default-color, var(--color-foreground))",
  },
  destructive: {
    color:
      "var(--context-menu-item-destructive-color, var(--color-destructive))",
  },
  disabled: {
    color:
      "var(--context-menu-item-muted-color, var(--color-muted-foreground))",
    cursor: "not-allowed",
  },
};

const ITEM_HOVER_STYLE: Record<string, React.CSSProperties> = {
  default: {
    backgroundColor: "var(--context-menu-item-hover-bg, var(--color-muted))",
  },
  destructive: {
    backgroundColor:
      "var(--context-menu-item-destructive-hover-bg, var(--color-muted))",
  },
  disabled: {},
};

const ITEM_ICON_WRAPPER_STYLE: React.CSSProperties = {
  flexShrink: 0,
  width: "1rem",
  height: "1rem",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};

const ITEM_LABEL_STYLE: React.CSSProperties = {
  flex: 1,
  minWidth: 0,
  overflowWrap: "anywhere",
  textAlign: "left" as const,
};

const SEPARATOR_STYLE: React.CSSProperties = {
  height: "1px",
  backgroundColor: "var(--context-menu-separator-color, var(--color-border))",
  ...resolveDot("my-2"),
};

const LABEL_STYLE: React.CSSProperties = {
  ...resolveDot("px-4 py-2"),
  fontSize: "0.75rem",
  fontWeight: 600,
  color: "var(--context-menu-label-color, var(--color-muted-foreground))",
  textTransform: "uppercase" as const,
  letterSpacing: "0.05em",
};

const GROUP_STYLE: React.CSSProperties = {
  ...resolveDot("py-1"),
};

// ---------------------------------------------------------------------------
// ContextMenu
// ---------------------------------------------------------------------------

/**
 * ContextMenu component props
 * @typedef {Object} ContextMenuProps
 * @property {React.ReactNode} children - ContextMenu content
 * @property {boolean} [open] - Open/close state in controlled mode
 * @property {(open: boolean) => void} [onOpenChange] - State change callback
 * @property {React.ReactNode} [trigger] - Trigger element to open context menu (right-click event)
 * @property {"top" | "bottom" | "left" | "right"} [placement="bottom"] - ContextMenu display position
 * @property {"start" | "center" | "end"} [align="start"] - ContextMenu alignment
 * @property {number} [offset=8] - Spacing between trigger and context menu (px)
 * @property {boolean} [disabled=false] - Disable context menu
 */
export interface ContextMenuProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: React.ReactNode;
  placement?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
  offset?: number;
  disabled?: boolean;
  dot?: string;
  style?: React.CSSProperties;
}

/**
 * ContextMenu component
 *
 * Context menu component that appears on right-click.
 * Automatically connects right-click events to the trigger element.
 *
 * @component
 * @example
 * // Basic usage
 * <ContextMenu trigger={<div>Right-click here</div>}>
 *   <ContextMenuItem>Item 1</ContextMenuItem>
 *   <ContextMenuItem>Item 2</ContextMenuItem>
 * </ContextMenu>
 *
 * @example
 * // Controlled mode
 * const [open, setOpen] = useState(false)
 * <ContextMenu
 *   open={open}
 *   onOpenChange={setOpen}
 *   trigger={<div>Right-click</div>}
 * >
 *   <ContextMenuItem>Copy</ContextMenuItem>
 *   <ContextMenuItem>Delete</ContextMenuItem>
 * </ContextMenu>
 */

const ContextMenuContext = React.createContext<{
  activeIndex: number | null;
  setActiveIndex: (index: number | null) => void;
  getItemProps: (
    props?: React.HTMLProps<HTMLElement>,
  ) => Record<string, unknown>;
  close: () => void;
} | null>(null);

const ContextMenu = React.forwardRef<HTMLDivElement, ContextMenuProps>(
  (
    {
      dot: dotProp,
      style,
      children,
      open: controlledOpen,
      onOpenChange,
      trigger,
      placement = "bottom",
      align = "start",
      offset = 8,
      disabled = false,
      "aria-label": ariaLabel,
      "aria-labelledby": ariaLabelledBy,
      ...props
    },
    ref,
  ) => {
    const [internalOpen, setInternalOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState<number | null>(null);
    const listRef = React.useRef<Array<HTMLElement | null>>([]);
    const labelsRef = React.useRef<Array<string | null>>([]);
    const triggerElement =
      React.isValidElement<React.HTMLProps<HTMLElement>>(trigger) &&
      trigger.type !== React.Fragment
        ? trigger
        : null;
    const isDisabled = disabled || Boolean(triggerElement?.props.disabled);
    const isOpen = (controlledOpen ?? internalOpen) && !isDisabled;
    const handleOpenChange = React.useCallback(
      (next: boolean) => {
        if (isDisabled && next) return;
        if (controlledOpen === undefined) setInternalOpen(next);
        onOpenChange?.(next);
      },
      [controlledOpen, isDisabled, onOpenChange],
    );
    const {
      refs,
      floatingStyles,
      context,
      placement: actualPlacement,
    } = useFloating({
      open: isOpen,
      onOpenChange: handleOpenChange,
      strategy: "fixed",
      placement: (align === "center"
        ? placement
        : `${placement}-${align}`) as Placement,
      middleware: [floatingOffset(offset), flip(), shift({ padding: 8 })],
      whileElementsMounted: autoUpdate,
    });
    const unavailable = (index: number) => {
      const item = listRef.current[index];
      return (
        !item ||
        item.hasAttribute("disabled") ||
        item.getAttribute("aria-disabled") === "true" ||
        Boolean(item.closest("[hidden]"))
      );
    };
    const dismiss = useDismiss(context);
    const role = useRole(context, { role: "menu" });
    const navigation = useListNavigation(context, {
      listRef,
      activeIndex,
      onNavigate: setActiveIndex,
      loop: true,
      enabled: !isDisabled,
      focusItemOnOpen: true,
      disabledIndices: unavailable,
    });
    const typeahead = useTypeahead(context, {
      listRef: labelsRef,
      activeIndex,
      enabled: isOpen && !isDisabled,
      onMatch: (index) => {
        if (index !== null && !unavailable(index)) setActiveIndex(index);
      },
    });
    const { getReferenceProps, getFloatingProps, getItemProps } =
      useInteractions([dismiss, role, navigation, typeahead]);
    const triggerRef = useMergeRefs([
      refs.setReference,
      triggerElement?.props.ref,
    ]);
    const internal = getReferenceProps();
    const nativeButton = triggerElement?.type === "button";
    const referenceProps = getReferenceProps({
      ...triggerElement?.props,
      role: triggerElement?.props.role ?? (nativeButton ? undefined : "button"),
      tabIndex: isDisabled ? -1 : (triggerElement?.props.tabIndex ?? 0),
      "aria-disabled": isDisabled || undefined,
    });
    referenceProps.onContextMenu = (event: React.MouseEvent<HTMLElement>) => {
      triggerElement?.props.onContextMenu?.(event);
      if (isDisabled || event.defaultPrevented) return;
      event.preventDefault();
      const { clientX: x, clientY: y, currentTarget: element } = event;
      refs.setPositionReference({
        getBoundingClientRect: () => ({
          x,
          y,
          left: x,
          top: y,
          right: x,
          bottom: y,
          width: 0,
          height: 0,
        }),
        contextElement: element,
      });
      handleOpenChange(true);
    };
    referenceProps.onKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
      triggerElement?.props.onKeyDown?.(event);
      if (
        isDisabled ||
        event.defaultPrevented ||
        event.repeat ||
        event.nativeEvent.isComposing
      )
        return;
      if (
        event.key === "ContextMenu" ||
        (event.shiftKey && event.key === "F10")
      ) {
        event.preventDefault();
        refs.setPositionReference(refs.domReference.current);
        handleOpenChange(true);
      } else {
        if (!isOpen && (event.key === "ArrowDown" || event.key === "ArrowUp"))
          refs.setPositionReference(refs.domReference.current);
        (
          internal.onKeyDown as
            | React.KeyboardEventHandler<HTMLElement>
            | undefined
        )?.(event);
      }
    };
    if (nativeButton) {
      referenceProps.type = triggerElement?.props.type ?? "button";
      referenceProps.disabled = isDisabled;
    }
    const wrapperStyle = useMemo(
      () => mergeStyles(WRAPPER_STYLE, resolveDot(dotProp), style),
      [dotProp, style],
    );
    return (
      <div ref={ref} style={wrapperStyle} {...props}>
        {triggerElement ? (
          React.cloneElement(triggerElement, {
            ...referenceProps,
            ref: triggerRef,
          })
        ) : trigger != null ? (
          <div
            ref={refs.setReference}
            style={TRIGGER_WRAPPER_STYLE}
            {...referenceProps}
          >
            {trigger}
          </div>
        ) : null}
        {isOpen && (
          <FloatingPortal>
            <FloatingFocusManager
              context={context}
              modal={false}
              initialFocus={-1}
            >
              <div
                ref={refs.setFloating}
                data-testid="context-menu-panel"
                data-placement={actualPlacement}
                style={mergeStyles(PANEL_BASE_STYLE, floatingStyles)}
                {...getFloatingProps({
                  "aria-label": ariaLabelledBy
                    ? undefined
                    : (ariaLabel ?? "Context menu"),
                  "aria-labelledby": ariaLabelledBy,
                })}
              >
                <ContextMenuContext.Provider
                  value={{
                    activeIndex,
                    setActiveIndex,
                    getItemProps,
                    close: () => handleOpenChange(false),
                  }}
                >
                  <FloatingList elementsRef={listRef} labelsRef={labelsRef}>
                    {children}
                  </FloatingList>
                </ContextMenuContext.Provider>
              </div>
            </FloatingFocusManager>
          </FloatingPortal>
        )}
      </div>
    );
  },
);
ContextMenu.displayName = "ContextMenu";

// ---------------------------------------------------------------------------
// ContextMenuItem
// ---------------------------------------------------------------------------

export interface ContextMenuItemProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: React.ReactNode;
  variant?: "default" | "destructive" | "disabled";
  dot?: string;
  style?: React.CSSProperties;
}

const ContextMenuItem = React.forwardRef<
  HTMLButtonElement,
  ContextMenuItemProps
>(
  (
    {
      dot: dotProp,
      style,
      icon,
      variant = "default",
      children,
      disabled,
      type = "button",
      onClick,
      onMouseEnter,
      onMouseLeave,
      onFocus,
      onBlur,
      ...props
    },
    ref,
  ) => {
    const [isHovered, setIsHovered] = useState(false);
    const [isFocused, setIsFocused] = useState(false);
    const isDisabled = disabled || variant === "disabled";
    const menu = React.useContext(ContextMenuContext);
    const item = useListItem({
      label: isDisabled || props.hidden ? null : undefined,
    });
    const itemRef = useMergeRefs([ref, item.ref]);
    const interactionProps = {
      ...props,
      onClick: (event: React.MouseEvent<HTMLButtonElement>) => {
        onClick?.(event);
        if (!event.defaultPrevented && !isDisabled) menu?.close();
      },
      onMouseEnter: (event: React.MouseEvent<HTMLButtonElement>) => {
        setIsHovered(true);
        onMouseEnter?.(event);
      },
      onMouseLeave: (event: React.MouseEvent<HTMLButtonElement>) => {
        setIsHovered(false);
        onMouseLeave?.(event);
      },
      onFocus: (event: React.FocusEvent<HTMLButtonElement>) => {
        setIsFocused(true);
        menu?.setActiveIndex(item.index);
        onFocus?.(event);
      },
      onBlur: (event: React.FocusEvent<HTMLButtonElement>) => {
        setIsFocused(false);
        onBlur?.(event);
      },
    };

    const computedStyle = useMemo(() => {
      return mergeStyles(
        ITEM_BASE_STYLE,
        ITEM_VARIANT_STYLE[variant] ?? ITEM_VARIANT_STYLE.default,
        !isDisabled && isHovered
          ? (ITEM_HOVER_STYLE[variant] ?? ITEM_HOVER_STYLE.default)
          : undefined,
        !isDisabled && isFocused
          ? (ITEM_HOVER_STYLE[variant] ?? ITEM_HOVER_STYLE.default)
          : undefined,
        isDisabled ? ITEM_VARIANT_STYLE.disabled : undefined,
        resolveDot(dotProp),
        style,
        props.hidden ? { display: "none" } : undefined,
      );
    }, [
      variant,
      isHovered,
      isFocused,
      isDisabled,
      dotProp,
      style,
      props.hidden,
    ]);

    return (
      <button
        {...(menu ? menu.getItemProps(interactionProps) : interactionProps)}
        ref={itemRef}
        type={type}
        role={menu ? "menuitem" : props.role}
        tabIndex={
          menu ? (menu.activeIndex === item.index ? 0 : -1) : props.tabIndex
        }
        style={computedStyle}
        disabled={isDisabled}
      >
        {icon && <span style={ITEM_ICON_WRAPPER_STYLE}>{icon}</span>}
        <span style={ITEM_LABEL_STYLE}>{children}</span>
      </button>
    );
  },
);
ContextMenuItem.displayName = "ContextMenuItem";

// ---------------------------------------------------------------------------
// ContextMenuSeparator
// ---------------------------------------------------------------------------

export interface ContextMenuSeparatorProps extends React.HTMLAttributes<HTMLDivElement> {
  dot?: string;
  style?: React.CSSProperties;
}

const ContextMenuSeparator = React.forwardRef<
  HTMLDivElement,
  ContextMenuSeparatorProps
>(({ dot: dotProp, style, ...props }, ref) => {
  const computedStyle = useMemo(
    () => mergeStyles(SEPARATOR_STYLE, resolveDot(dotProp), style),
    [dotProp, style],
  );

  return <div ref={ref} style={computedStyle} {...props} />;
});
ContextMenuSeparator.displayName = "ContextMenuSeparator";

// ---------------------------------------------------------------------------
// ContextMenuLabel
// ---------------------------------------------------------------------------

export interface ContextMenuLabelProps extends React.HTMLAttributes<HTMLDivElement> {
  dot?: string;
  style?: React.CSSProperties;
}

const ContextMenuLabel = React.forwardRef<
  HTMLDivElement,
  ContextMenuLabelProps
>(({ dot: dotProp, style, children, ...props }, ref) => {
  const computedStyle = useMemo(
    () => mergeStyles(LABEL_STYLE, resolveDot(dotProp), style),
    [dotProp, style],
  );

  return (
    <div ref={ref} style={computedStyle} {...props}>
      {children}
    </div>
  );
});
ContextMenuLabel.displayName = "ContextMenuLabel";

// ---------------------------------------------------------------------------
// ContextMenuGroup
// ---------------------------------------------------------------------------

export interface ContextMenuGroupProps extends React.HTMLAttributes<HTMLDivElement> {
  dot?: string;
  style?: React.CSSProperties;
}

const ContextMenuGroup = React.forwardRef<
  HTMLDivElement,
  ContextMenuGroupProps
>(({ dot: dotProp, style, children, ...props }, ref) => {
  const computedStyle = useMemo(
    () => mergeStyles(GROUP_STYLE, resolveDot(dotProp), style),
    [dotProp, style],
  );

  return (
    <div ref={ref} style={computedStyle} {...props}>
      {children}
    </div>
  );
});
ContextMenuGroup.displayName = "ContextMenuGroup";

export {
  ContextMenu,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuLabel,
  ContextMenuGroup,
};
