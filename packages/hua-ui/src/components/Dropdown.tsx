"use client";

import React, { useState, useMemo } from "react";
import {
  useFloating,
  autoUpdate,
  offset as offsetMiddleware,
  flip,
  shift,
  arrow as arrowMiddleware,
  useClick,
  useDismiss,
  useRole,
  useInteractions,
  FloatingPortal,
  FloatingArrow,
  FloatingFocusManager,
  FloatingList,
  useListItem,
  useListNavigation,
  useTypeahead,
  useMergeRefs,
  type Placement,
} from "@floating-ui/react";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { EASING_FUNCTIONS, DURATIONS } from "../lib/motion/presets";
import { TRANSITIONS } from "../lib/styles/transition";
import { useAccessibleOverlay } from "../lib/accessible-overlay";

// ---------------------------------------------------------------------------
// Static style objects
// ---------------------------------------------------------------------------

const TRIGGER_WRAPPER_STYLE: React.CSSProperties = {
  display: "inline-block",
  cursor: "pointer",
};

const FLOATING_PANEL_BASE: React.CSSProperties = {
  zIndex: 50,
  minWidth: "8rem",
  width: "max-content",
  border: "1px solid var(--color-border)",
  backgroundColor: "var(--color-popover, var(--dropdown-bg, #fff))",
  color: "var(--color-popover-foreground)",
};

const ROUNDED_CSS: Record<string, React.CSSProperties> = {
  none: resolveDot("rounded-none") ?? {},
  sm: resolveDot("rounded") ?? {},
  md: resolveDot("rounded-md") ?? {},
  lg: resolveDot("rounded-lg") ?? {},
  xl: resolveDot("rounded-xl") ?? {},
  full: resolveDot("rounded-full") ?? {},
};

const SHADOW_CSS: Record<string, React.CSSProperties> = {
  none: {},
  sm: resolveDot("shadow-sm") ?? {},
  md: resolveDot("shadow-md") ?? {},
  lg: resolveDot("shadow-lg") ?? {},
  xl: resolveDot("shadow-xl") ?? {},
  "2xl": resolveDot("shadow-2xl") ?? {},
};

// DropdownItem variants
const ITEM_BASE_STYLE: React.CSSProperties = {
  width: "100%",
  display: "flex",
  alignItems: "center",
  ...resolveDot("gap-2 px-3 py-2"),
  fontSize: "0.875rem",
  fontWeight: 500,
  transition: TRANSITIONS.colors,
  background: "none",
  border: "none",
  textAlign: "left" as const,
  cursor: "pointer",
  outline: "none",
  color: "var(--color-foreground)",
};

const ITEM_VARIANT_STYLE: Record<string, React.CSSProperties> = {
  default: {
    color: "var(--color-foreground)",
  },
  destructive: {
    color: "var(--color-destructive)",
  },
  disabled: {
    color: "var(--color-muted-foreground)",
    cursor: "not-allowed",
  },
};

const ITEM_HOVER_STYLE: Record<string, React.CSSProperties> = {
  default: {
    backgroundColor: "var(--color-muted)",
  },
  destructive: {
    backgroundColor:
      "color-mix(in srgb, var(--color-destructive) 10%, transparent)",
  },
  disabled: {},
};

const ITEM_FOCUS_STYLE: React.CSSProperties = {
  backgroundColor: "var(--color-muted)",
  outline: "none",
};

const ITEM_ICON_STYLE: React.CSSProperties = {
  flexShrink: 0,
  width: "1rem",
  height: "1rem",
};

const ITEM_LABEL_STYLE: React.CSSProperties = {
  flex: 1,
  textAlign: "left",
};

// DropdownSeparator
const SEPARATOR_STYLE: React.CSSProperties = {
  height: "1px",
  backgroundColor: "var(--color-border)",
  ...resolveDot("my-2"),
};

// DropdownLabel
const LABEL_STYLE: React.CSSProperties = {
  ...resolveDot("px-4 py-2"),
  fontSize: "0.75rem",
  fontWeight: 600,
  color: "var(--color-muted-foreground)",
  textTransform: "uppercase" as const,
  letterSpacing: "0.05em",
};

// DropdownGroup
const GROUP_STYLE: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  ...resolveDot("gap-1"),
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function resolveFloatingPlacement(
  placement: "top" | "bottom" | "left" | "right",
  align: "start" | "center" | "end",
): Placement {
  if (align === "center") return placement;
  return `${placement}-${align}`;
}

const ARROW_SIZE = 8;

const DropdownContext = React.createContext<{
  activeIndex: number | null;
  setActiveIndex: (index: number | null) => void;
  getItemProps: (
    props?: React.HTMLProps<HTMLElement>,
  ) => Record<string, unknown>;
} | null>(null);

// ---------------------------------------------------------------------------
// Dropdown (root)
// ---------------------------------------------------------------------------

export interface DropdownProps extends React.HTMLAttributes<HTMLDivElement> {
  trigger: React.ReactNode;
  children: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  placement?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
  offset?: number;
  disabled?: boolean;
  showArrow?: boolean;
  rounded?: "none" | "sm" | "md" | "lg" | "xl" | "full";
  shadow?: "none" | "sm" | "md" | "lg" | "xl" | "2xl";
  dot?: string;
  style?: React.CSSProperties;
  /** Styles/tokens for the portaled menu, independent of its trigger wrapper. */
  portalStyle?: React.CSSProperties;
}

const Dropdown = React.forwardRef<HTMLDivElement, DropdownProps>(
  (
    {
      dot: dotProp,
      trigger,
      children,
      open: controlledOpen,
      onOpenChange,
      placement = "bottom",
      align = "start",
      offset = 8,
      disabled = false,
      showArrow = false,
      rounded = "lg",
      shadow = "md",
      style,
      portalStyle,
      ...props
    },
    ref,
  ) => {
    const [internalOpen, setInternalOpen] = React.useState(false);
    const arrowRef = React.useRef<SVGSVGElement>(null);
    const listRef = React.useRef<Array<HTMLElement | null>>([]);
    const labelsRef = React.useRef<Array<string | null>>([]);
    const [activeIndex, setActiveIndex] = React.useState<number | null>(null);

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

    const floatingPlacement = resolveFloatingPlacement(placement, align);

    const middleware = [
      offsetMiddleware(offset),
      flip(),
      shift({ padding: 8 }),
    ];
    if (showArrow) {
      middleware.push(arrowMiddleware({ element: arrowRef, padding: 8 }));
    }

    const { refs, elements, floatingStyles, context } = useFloating({
      open: isOpen,
      onOpenChange: handleOpenChange,
      placement: floatingPlacement,
      middleware,
      whileElementsMounted: autoUpdate,
    });

    const click = useClick(context, { enabled: !disabled });
    // Escape is admitted after leaf and caller handlers by the shared stack.
    // Floating UI retains pointer dismissal, list navigation and focus lifetime.
    const dismiss = useDismiss(context, { escapeKey: false });
    const overlayRootRef = React.useRef<HTMLElement | null>(null);
    const panelId = React.useId();
    const setFloatingRef = refs.setFloating;
    const setFloating = React.useCallback(
      (node: HTMLDivElement | null) => {
        setFloatingRef(node);
        let root: HTMLElement | null = node;
        while (
          root?.parentElement &&
          root.parentElement !== root.ownerDocument.body
        )
          root = root.parentElement;
        overlayRootRef.current = root;
      },
      [setFloatingRef],
    );
    useAccessibleOverlay({
      active: isOpen && elements.floating !== null,
      modal: false,
      manageFocus: false,
      closeOnEscape: true,
      panelId,
      rootRef: overlayRootRef,
      panelRef: refs.floating,
      onClose: () => handleOpenChange(false),
    });
    const role = useRole(context, { role: "menu" });
    const navigation = useListNavigation(context, {
      listRef,
      activeIndex,
      onNavigate: setActiveIndex,
      loop: true,
      enabled: !disabled,
    });
    const typeahead = useTypeahead(context, {
      listRef: labelsRef,
      activeIndex,
      onMatch: setActiveIndex,
      enabled: isOpen && !disabled,
    });

    const { getReferenceProps, getFloatingProps, getItemProps } =
      useInteractions([click, dismiss, role, navigation, typeahead]);
    const triggerElement =
      React.isValidElement<React.HTMLProps<HTMLElement>>(trigger) &&
      trigger.type !== React.Fragment
        ? trigger
        : null;
    const triggerRef = useMergeRefs([
      refs.setReference,
      triggerElement?.props.ref,
    ]);
    const referenceProps = getReferenceProps(triggerElement?.props);
    const internalReferenceProps = getReferenceProps();
    if (triggerElement) {
      referenceProps.onClick = (event: React.MouseEvent<HTMLElement>) => {
        triggerElement.props.onClick?.(event);
        if (!event.defaultPrevented)
          (
            internalReferenceProps.onClick as
              | React.MouseEventHandler<HTMLElement>
              | undefined
          )?.(event);
      };
      referenceProps.onKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
        triggerElement.props.onKeyDown?.(event);
        if (!event.defaultPrevented)
          (
            internalReferenceProps.onKeyDown as
              | React.KeyboardEventHandler<HTMLElement>
              | undefined
          )?.(event);
      };
      referenceProps.onKeyUp = (event: React.KeyboardEvent<HTMLElement>) => {
        triggerElement.props.onKeyUp?.(event);
        if (!event.defaultPrevented)
          (
            internalReferenceProps.onKeyUp as
              | React.KeyboardEventHandler<HTMLElement>
              | undefined
          )?.(event);
      };
    }

    const rootStyle = useMemo(
      () =>
        mergeStyles(
          { position: "relative", display: "inline-block" },
          resolveDot(dotProp),
          style,
        ),
      [dotProp, style],
    );

    const panelStyle = useMemo(
      () =>
        mergeStyles(
          FLOATING_PANEL_BASE,
          ROUNDED_CSS[rounded],
          SHADOW_CSS[shadow],
          {
            animation: `dropdownEnter ${DURATIONS.soft}ms ${EASING_FUNCTIONS.soft}`,
            transformOrigin: "top",
            overflow: showArrow ? undefined : "hidden",
          },
          floatingStyles,
          portalStyle,
        ),
      [rounded, shadow, showArrow, floatingStyles, portalStyle],
    );

    return (
      <div ref={ref} style={rootStyle} {...props}>
        {/* Trigger */}
        {triggerElement ? (
          React.cloneElement(triggerElement, {
            ...referenceProps,
            ref: triggerRef,
          })
        ) : (
          <div
            ref={refs.setReference}
            style={TRIGGER_WRAPPER_STYLE}
            role="button"
            tabIndex={disabled ? -1 : 0}
            aria-disabled={disabled || undefined}
            {...getReferenceProps()}
          >
            {trigger}
          </div>
        )}

        {/* Dropdown via Portal */}
        {isOpen && (
          <FloatingPortal>
            <FloatingFocusManager
              context={context}
              modal={false}
              initialFocus={-1}
            >
              <div ref={setFloating} style={panelStyle} {...getFloatingProps()}>
                {showArrow && (
                  <FloatingArrow
                    ref={arrowRef}
                    context={context}
                    width={ARROW_SIZE * 2}
                    height={ARROW_SIZE}
                    style={{
                      fill: "var(--color-popover, var(--dropdown-bg, #fff))",
                    }}
                  />
                )}
                <DropdownContext.Provider
                  value={{ activeIndex, setActiveIndex, getItemProps }}
                >
                  <FloatingList elementsRef={listRef} labelsRef={labelsRef}>
                    {/* Clip row fills without clipping the floating arrow. */}
                    {showArrow ? (
                      <div
                        style={{ overflow: "hidden", borderRadius: "inherit" }}
                      >
                        {children}
                      </div>
                    ) : (
                      children
                    )}
                  </FloatingList>
                </DropdownContext.Provider>
              </div>
            </FloatingFocusManager>
          </FloatingPortal>
        )}
      </div>
    );
  },
);
Dropdown.displayName = "Dropdown";

// ---------------------------------------------------------------------------
// DropdownItem
// ---------------------------------------------------------------------------

export interface DropdownItemProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: React.ReactNode;
  variant?: "default" | "destructive" | "disabled";
  dot?: string;
  style?: React.CSSProperties;
}

const DropdownItem = React.forwardRef<HTMLButtonElement, DropdownItemProps>(
  (
    {
      dot: dotProp,
      icon,
      variant = "default",
      children,
      disabled,
      style,
      type = "button",
      onFocus,
      onBlur,
      onMouseEnter,
      onMouseLeave,
      ...props
    },
    ref,
  ) => {
    const [isHovered, setIsHovered] = useState(false);
    const [isFocused, setIsFocused] = useState(false);

    const isDisabled = disabled || variant === "disabled";
    const menu = React.useContext(DropdownContext);
    const item = useListItem({ label: isDisabled ? null : undefined });
    const itemRef = useMergeRefs([ref, item.ref]);
    const interactionProps = {
      ...props,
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
      const variantStyle =
        ITEM_VARIANT_STYLE[variant] ?? ITEM_VARIANT_STYLE.default;
      const hoverStyle =
        isHovered && !isDisabled
          ? (ITEM_HOVER_STYLE[variant] ?? ITEM_HOVER_STYLE.default)
          : undefined;
      const focusStyle =
        isFocused && !isDisabled ? ITEM_FOCUS_STYLE : undefined;
      return mergeStyles(
        ITEM_BASE_STYLE,
        variantStyle,
        hoverStyle,
        focusStyle,
        resolveDot(dotProp),
        style,
      );
    }, [variant, isHovered, isFocused, isDisabled, dotProp, style]);

    return (
      <button
        ref={itemRef}
        type={type}
        role={menu ? "menuitem" : undefined}
        tabIndex={menu ? (menu.activeIndex === item.index ? 0 : -1) : undefined}
        style={computedStyle}
        disabled={isDisabled}
        {...(menu ? menu.getItemProps(interactionProps) : interactionProps)}
      >
        {icon && <div style={ITEM_ICON_STYLE}>{icon}</div>}
        <span style={ITEM_LABEL_STYLE}>{children}</span>
      </button>
    );
  },
);
DropdownItem.displayName = "DropdownItem";

// ---------------------------------------------------------------------------
// DropdownSeparator
// ---------------------------------------------------------------------------

export interface DropdownSeparatorProps extends React.HTMLAttributes<HTMLDivElement> {
  dot?: string;
  style?: React.CSSProperties;
}

const DropdownSeparator = React.forwardRef<
  HTMLDivElement,
  DropdownSeparatorProps
>(({ dot: dotProp, style, ...props }, ref) => {
  const computedStyle = useMemo(
    () => mergeStyles(SEPARATOR_STYLE, resolveDot(dotProp), style),
    [dotProp, style],
  );
  return <div ref={ref} style={computedStyle} {...props} />;
});
DropdownSeparator.displayName = "DropdownSeparator";

// ---------------------------------------------------------------------------
// DropdownLabel
// ---------------------------------------------------------------------------

export interface DropdownLabelProps extends React.HTMLAttributes<HTMLDivElement> {
  dot?: string;
  style?: React.CSSProperties;
}

const DropdownLabel = React.forwardRef<HTMLDivElement, DropdownLabelProps>(
  ({ dot: dotProp, children, style, ...props }, ref) => {
    const computedStyle = useMemo(
      () => mergeStyles(LABEL_STYLE, resolveDot(dotProp), style),
      [dotProp, style],
    );
    return (
      <div ref={ref} style={computedStyle} {...props}>
        {children}
      </div>
    );
  },
);
DropdownLabel.displayName = "DropdownLabel";

// ---------------------------------------------------------------------------
// DropdownMenu
// ---------------------------------------------------------------------------

export interface DropdownMenuProps extends React.HTMLAttributes<HTMLDivElement> {
  dot?: string;
  style?: React.CSSProperties;
}

const DropdownMenu = React.forwardRef<HTMLDivElement, DropdownMenuProps>(
  ({ dot: dotProp, children, style, ...props }, ref) => {
    const computedStyle = useMemo(
      () => mergeStyles(resolveDot(dotProp), style),
      [dotProp, style],
    );
    return (
      <div ref={ref} style={computedStyle} {...props}>
        {children}
      </div>
    );
  },
);
DropdownMenu.displayName = "DropdownMenu";

// ---------------------------------------------------------------------------
// DropdownGroup
// ---------------------------------------------------------------------------

export interface DropdownGroupProps extends React.HTMLAttributes<HTMLDivElement> {
  dot?: string;
  style?: React.CSSProperties;
}

const DropdownGroup = React.forwardRef<HTMLDivElement, DropdownGroupProps>(
  ({ dot: dotProp, children, style, ...props }, ref) => {
    const computedStyle = useMemo(
      () => mergeStyles(GROUP_STYLE, resolveDot(dotProp), style),
      [dotProp, style],
    );
    return (
      <div ref={ref} style={computedStyle} {...props}>
        {children}
      </div>
    );
  },
);
DropdownGroup.displayName = "DropdownGroup";

export {
  Dropdown,
  DropdownItem,
  DropdownSeparator,
  DropdownLabel,
  DropdownMenu,
  DropdownGroup,
};
