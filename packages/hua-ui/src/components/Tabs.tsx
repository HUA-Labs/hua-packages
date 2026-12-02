"use client";

import React, { useState, useMemo } from "react";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { joinWebClassNames } from "../lib/web-classname";
import { useNavigationWebStyle } from "./navigation-web-style";

// Per-instance identity, without adding public routing/registry state.
const TabsIdContext = React.createContext("");

// ── Style constants ───────────────────────────────────────────────

const BASE_LIST_STYLE: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};

const VARIANT_LIST_STYLES: Record<string, React.CSSProperties> = {
  default: {
    backgroundColor: "var(--color-muted)",
    ...resolveDot("p-3 rounded-xl"),
    border:
      "1px solid color-mix(in srgb, var(--color-border) 50%, transparent)",
  },
  pills: {
    backgroundColor: "var(--color-muted)",
    ...resolveDot("p-3 rounded-xl"),
    border:
      "1px solid color-mix(in srgb, var(--color-border) 50%, transparent)",
  },
  underline: {
    borderBottom: "1px solid var(--color-border)",
    padding: "0",
    borderRadius: "0",
    backgroundColor: "transparent",
  },
  cards: {
    backgroundColor: "color-mix(in srgb, var(--color-muted) 80%, transparent)",
    ...resolveDot("p-3 rounded-xl"),
    border:
      "1px solid color-mix(in srgb, var(--color-border) 50%, transparent)",
  },
};

const SIZE_LIST_STYLES: Record<string, React.CSSProperties> = {
  sm: { height: "3rem" },
  md: { height: "3.5rem" },
  lg: { height: "4rem" },
};

const BASE_TRIGGER_STYLE: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  whiteSpace: "nowrap",
  fontWeight: 500,
  transition: "all 200ms ease-in-out",
  cursor: "pointer",
  border: "none",
  background: "none",
  outline: "none",
};

const SIZE_TRIGGER_STYLES: Record<string, React.CSSProperties> = {
  sm: { height: "2.5rem", ...resolveDot("py-2 px-4"), fontSize: "0.75rem" },
  md: {
    height: "3rem",
    paddingTop: "0.625rem",
    paddingBottom: "0.625rem",
    ...resolveDot("px-5"),
    fontSize: "0.875rem",
  },
  lg: { height: "3.5rem", ...resolveDot("py-3 px-6"), fontSize: "1rem" },
};

const ACTIVE_TRIGGER_STYLE: React.CSSProperties = {
  backgroundColor: "var(--color-background)",
  color: "var(--color-foreground)",
  boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
};

const INACTIVE_TRIGGER_STYLE: React.CSSProperties = {
  color: "var(--color-muted-foreground)",
};

const ACTIVE_UNDERLINE_TRIGGER_STYLE: React.CSSProperties = {
  borderBottom: "2px solid var(--color-primary)",
  color: "var(--color-primary)",
  borderRadius: "0",
  backgroundColor: "transparent",
  boxShadow: "none",
  marginBottom: "-1px",
};

const INACTIVE_UNDERLINE_TRIGGER_STYLE: React.CSSProperties = {
  borderBottom: "2px solid transparent",
  color: "var(--color-muted-foreground)",
  borderRadius: "0",
  backgroundColor: "transparent",
  boxShadow: "none",
  marginBottom: "-1px",
};

const VARIANT_TRIGGER_BASE_STYLES: Record<string, React.CSSProperties> = {
  default: {
    ...resolveDot("rounded-lg px-4"),
    paddingTop: "0.625rem",
    paddingBottom: "0.625rem",
  },
  pills: {
    ...resolveDot("rounded-lg px-4"),
    paddingTop: "0.625rem",
    paddingBottom: "0.625rem",
  },
  underline: { borderRadius: "0" },
  cards: {
    ...resolveDot("rounded-lg px-4"),
    paddingTop: "0.625rem",
    paddingBottom: "0.625rem",
  },
};

const HOVER_TRIGGER_STYLE: React.CSSProperties = {
  color: "var(--color-foreground)",
  backgroundColor: "var(--color-muted)",
};

const HOVER_UNDERLINE_TRIGGER_STYLE: React.CSSProperties = {
  color: "var(--color-foreground)",
  backgroundColor: "transparent",
};

const FOCUS_RING_STYLE: React.CSSProperties = {
  boxShadow: "0 0 0 1px var(--color-ring), 0 0 0 3px var(--color-ring)",
};

const DISABLED_TRIGGER_STYLE: React.CSSProperties = {
  opacity: 0.5,
  pointerEvents: "none",
};

const CONTENT_BASE_STYLE: React.CSSProperties = {
  ...resolveDot("mt-2"),
};
const CONTENT_WEB_STATES = [[":focus-within", FOCUS_RING_STYLE]] as const;
const TRIGGER_HOVER = ":hover:not([aria-selected=true]):not(:disabled)";
const TRIGGER_FOCUS_AND_DISABLED = [
  [":focus", FOCUS_RING_STYLE],
  [":disabled", DISABLED_TRIGGER_STYLE],
] as const;
const TRIGGER_WEB_STATES = [
  [TRIGGER_HOVER, HOVER_TRIGGER_STYLE],
  ...TRIGGER_FOCUS_AND_DISABLED,
] as const;
const UNDERLINE_TRIGGER_WEB_STATES = [
  [TRIGGER_HOVER, HOVER_UNDERLINE_TRIGGER_STYLE],
  ...TRIGGER_FOCUS_AND_DISABLED,
] as const;

// ── TabsContent ───────────────────────────────────────────────────

/**
 * TabsContent component props
 * @property {string} value - Unique value for tab panel (must match TabsTrigger value)
 * @property {boolean} [active] - Tab panel active state (auto-set)
 */
export interface TabsContentProps extends React.HTMLAttributes<HTMLDivElement> {
  value: string;
  active?: boolean;
  dot?: string;
  style?: React.CSSProperties;
}

/**
 * TabsContent component
 * Displays the tab content panel. Used inside Tabs component.
 */
const TabsContent = React.forwardRef<HTMLDivElement, TabsContentProps>(
  (
    {
      dot: dotProp,
      value,
      active,
      children,
      className,
      style,
      onFocus,
      onBlur,
      ...props
    },
    ref,
  ) => {
    const scopeId = React.useContext(TabsIdContext);
    const [isFocused, setIsFocused] = useState(false);

    const web = useNavigationWebStyle({
      part: "tabs-content",
      base: CONTENT_BASE_STYLE,
      states: CONTENT_WEB_STATES,
      fallbackState: isFocused ? FOCUS_RING_STYLE : undefined,
      dot: dotProp,
      style,
    });
    const id = `${scopeId}tabpanel-${encodeURIComponent(value)}`;
    const labelId = `${scopeId}tab-${encodeURIComponent(value)}`;
    if (active === false) return null;

    return (
      <>
        {web.resources}
        <div
          ref={ref}
          role="tabpanel"
          id={id}
          aria-labelledby={labelId}
          hidden={!active}
          className={joinWebClassNames(web.className, className)}
          style={web.style}
          onFocus={(event) => {
            setIsFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setIsFocused(false);
            onBlur?.(event);
          }}
          {...props}
        >
          {children}
        </div>
      </>
    );
  },
);
TabsContent.displayName = "TabsContent";

// ── Tabs ─────────────────────────────────────────────────────────

/**
 * Tabs component props
 * @property {string} [value] - Currently active tab value (controlled component)
 * @property {string} [defaultValue] - Initial active tab value (uncontrolled component)
 * @property {(value: string) => void} [onValueChange] - Callback when tab changes
 * @property {"horizontal" | "vertical"} [orientation="horizontal"] - Tab orientation
 * @property {"default" | "pills" | "underline" | "cards"} [variant="default"] - Tab style variant
 * @property {"sm" | "md" | "lg"} [size="md"] - Tab size
 */
export interface TabsProps extends React.HTMLAttributes<HTMLDivElement> {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  orientation?: "horizontal" | "vertical";
  variant?: "default" | "pills" | "underline" | "cards";
  size?: "sm" | "md" | "lg";
  dot?: string;
  style?: React.CSSProperties;
}

/**
 * Tabs component
 *
 * Component that provides tab navigation.
 * Supports keyboard navigation (Arrow keys, Home/End) and automatically sets ARIA attributes.
 *
 * @example
 * <Tabs defaultValue="tab1">
 *   <TabsList>
 *     <TabsTrigger value="tab1">Tab 1</TabsTrigger>
 *     <TabsTrigger value="tab2">Tab 2</TabsTrigger>
 *   </TabsList>
 *   <TabsContent value="tab1">Content 1</TabsContent>
 *   <TabsContent value="tab2">Content 2</TabsContent>
 * </Tabs>
 *
 * @example
 * // Controlled component
 * const [activeTab, setActiveTab] = useState("tab1")
 * <Tabs value={activeTab} onValueChange={setActiveTab}>
 *   <TabsList>
 *     <TabsTrigger value="tab1">Tab 1</TabsTrigger>
 *   </TabsList>
 *   <TabsContent value="tab1">Content</TabsContent>
 * </Tabs>
 *
 * @example
 * // Various variants
 * <Tabs variant="pills" size="lg">
 *   <TabsList>
 *     <TabsTrigger value="tab1">Pills style</TabsTrigger>
 *   </TabsList>
 * </Tabs>
 */
const Tabs = React.forwardRef<HTMLDivElement, TabsProps>(
  (
    {
      dot: dotProp,
      value,
      defaultValue,
      onValueChange,
      orientation = "horizontal",
      variant = "default",
      size = "md",
      children,
      className,
      style,
      ...props
    },
    ref,
  ) => {
    const scopeId = `${React.useId()}-`;
    const [activeTab, setActiveTab] = React.useState<string | undefined>(
      value ?? defaultValue,
    );
    const isControlled = value !== undefined;
    const currentValue = isControlled ? value : activeTab;

    const handleTabChange = (newValue: string) => {
      if (!isControlled) {
        setActiveTab(newValue);
      }
      onValueChange?.(newValue);
    };

    React.useEffect(() => {
      if (value !== undefined) {
        setActiveTab(value);
      }
    }, [value]);

    const vertical = orientation === "vertical";
    const base = useMemo<React.CSSProperties>(
      () => (vertical ? { width: "100%", display: "flex" } : { width: "100%" }),
      [vertical],
    );
    const web = useNavigationWebStyle({
      part: "tabs",
      base,
      dot: dotProp,
      style,
    });

    return (
      <TabsIdContext.Provider value={scopeId}>
        {web.resources}
        <div
          ref={ref}
          className={joinWebClassNames(web.className, className)}
          style={web.style}
          {...props}
        >
          {React.Children.map(children, (child) => {
            if (React.isValidElement(child)) {
              if (child.type === TabsContent) {
                const childProps = child.props as TabsContentProps;
                return React.cloneElement(child, {
                  active: childProps.value === currentValue,
                } as Partial<TabsContentProps>);
              }
              if (child.type === TabsList) {
                return React.cloneElement(child, {
                  value: currentValue,
                  onValueChange: handleTabChange,
                  orientation,
                  variant,
                  size,
                } as Partial<TabsListProps>);
              }
              if (typeof child.type !== "string") {
                return React.cloneElement(child, {
                  value: currentValue,
                  onValueChange: handleTabChange,
                  orientation,
                  variant,
                  size,
                } as Record<string, unknown>);
              }
            }
            return child;
          })}
        </div>
      </TabsIdContext.Provider>
    );
  },
);
Tabs.displayName = "Tabs";

// ── TabsList ──────────────────────────────────────────────────────

/**
 * TabsList component props
 * @property {string} [value] - Currently active tab value (auto-passed from Tabs)
 * @property {(value: string) => void} [onValueChange] - Tab change callback (auto-passed from Tabs)
 * @property {"horizontal" | "vertical"} [orientation] - Tab orientation (auto-passed from Tabs)
 * @property {"default" | "pills" | "underline" | "cards"} [variant] - Tab style (auto-passed from Tabs)
 * @property {"sm" | "md" | "lg"} [size] - Tab size (auto-passed from Tabs)
 */
export interface TabsListProps extends React.HTMLAttributes<HTMLDivElement> {
  value?: string;
  onValueChange?: (value: string) => void;
  orientation?: "horizontal" | "vertical";
  variant?: "default" | "pills" | "underline" | "cards";
  size?: "sm" | "md" | "lg";
  dot?: string;
  style?: React.CSSProperties;
}

/**
 * TabsList component
 * Displays the list of tab triggers. Used inside Tabs component.
 */
const TabsList = React.forwardRef<HTMLDivElement, TabsListProps>(
  (
    {
      dot: dotProp,
      value,
      onValueChange,
      orientation = "horizontal",
      variant = "default",
      size = "md",
      children,
      className,
      style,
      onKeyDown,
      ...props
    },
    ref,
  ) => {
    const tabValues = useMemo(() => {
      const values: string[] = [];
      React.Children.forEach(children, (child) => {
        if (React.isValidElement(child)) {
          const childProps = child.props as {
            value?: string;
            disabled?: boolean;
          };
          if (childProps.value !== undefined && !childProps.disabled) {
            values.push(childProps.value);
          }
        }
      });
      return values;
    }, [children]);

    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
      onKeyDown?.(e);
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const previous = orientation === "horizontal" ? "ArrowLeft" : "ArrowUp";
      const next = orientation === "horizontal" ? "ArrowRight" : "ArrowDown";
      if (![previous, next, "Home", "End"].includes(e.key)) return;
      // Read actual enabled buttons from this list only. No interpolated selector
      // from a caller value, and no navigation into disabled or nested tabs.
      const triggers = Array.from(
        e.currentTarget.querySelectorAll<HTMLButtonElement>("button[role=tab]"),
      ).filter(
        (node) =>
          !node.disabled &&
          node.closest('[role="tablist"]') === e.currentTarget,
      );
      const current = (e.target as Element).closest("button[role=tab]");
      const currentIndex = triggers.findIndex((node) => node === current);
      if (currentIndex < 0 || !triggers.length) return;
      e.preventDefault();
      const newIndex =
        e.key === "Home"
          ? 0
          : e.key === "End"
            ? triggers.length - 1
            : (currentIndex + (e.key === next ? 1 : -1) + triggers.length) %
              triggers.length;
      const target = triggers[newIndex];
      const nextValue = target?.getAttribute("data-tab-value");
      if (target && nextValue !== null && nextValue !== undefined) {
        target.focus();
        if (orientation === "horizontal") {
          target.scrollIntoView?.({ block: "nearest", inline: "nearest" });
        }
        if (nextValue !== value) onValueChange?.(nextValue);
      }
    };

    const base = useMemo(
      () =>
        mergeStyles(
          BASE_LIST_STYLE,
          orientation === "vertical"
            ? ({ flexDirection: "column" } as React.CSSProperties)
            : undefined,
          VARIANT_LIST_STYLES[variant] ?? VARIANT_LIST_STYLES.default,
          SIZE_LIST_STYLES[size] ?? SIZE_LIST_STYLES.md,
        ),
      [orientation, variant, size],
    );
    const web = useNavigationWebStyle({
      part: "tabs-list",
      base,
      dot: dotProp,
      style,
    });

    return (
      <>
        {web.resources}
        <div
          ref={ref}
          role="tablist"
          aria-orientation={orientation}
          onKeyDown={handleKeyDown}
          className={joinWebClassNames(web.className, className)}
          style={web.style}
          {...props}
        >
          {React.Children.map(children, (child) => {
            if (React.isValidElement(child)) {
              if (typeof child.type === "string") {
                return child;
              }
              const childProps = child.props as {
                value?: string;
                disabled?: boolean;
                tabIndex?: number;
              };
              const focusValue =
                value !== undefined && tabValues.includes(value)
                  ? value
                  : tabValues[0];
              return React.cloneElement(child, {
                onValueChange,
                orientation,
                variant,
                size,
                active: childProps.value === value,
                tabIndex:
                  childProps.tabIndex ??
                  (!childProps.disabled && childProps.value === focusValue
                    ? 0
                    : -1),
              } as Partial<TabsTriggerProps>);
            }
            return child;
          })}
        </div>
      </>
    );
  },
);
TabsList.displayName = "TabsList";

// ── TabsTrigger ───────────────────────────────────────────────────

/**
 * TabsTrigger component props
 * @property {string} value - Unique trigger value (must match TabsContent value)
 * @property {(value: string) => void} [onValueChange] - Tab change callback (auto-passed from TabsList)
 * @property {"horizontal" | "vertical"} [orientation] - Tab orientation (auto-passed from TabsList)
 * @property {"default" | "pills" | "underline" | "cards"} [variant] - Tab style (auto-passed from TabsList)
 * @property {"sm" | "md" | "lg"} [size] - Tab size (auto-passed from TabsList)
 * @property {boolean} [active] - Active state (auto-set)
 */
export interface TabsTriggerProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  value: string;
  onValueChange?: (value: string) => void;
  orientation?: "horizontal" | "vertical";
  variant?: "default" | "pills" | "underline" | "cards";
  size?: "sm" | "md" | "lg";
  active?: boolean;
  dot?: string;
  style?: React.CSSProperties;
}

/**
 * TabsTrigger component
 * Button that activates a tab. Used inside TabsList component.
 */
const TabsTrigger = React.forwardRef<HTMLButtonElement, TabsTriggerProps>(
  (
    {
      dot: dotProp,
      value,
      onValueChange,
      orientation: _orientation = "horizontal",
      variant = "default",
      size = "md",
      active = false,
      children,
      disabled,
      className,
      style,
      onClick,
      onFocus,
      onBlur,
      onMouseEnter,
      onMouseLeave,
      ...props
    },
    ref,
  ) => {
    const scopeId = React.useContext(TabsIdContext);
    const [isHovered, setIsHovered] = useState(false);
    const [isFocused, setIsFocused] = useState(false);

    const isUnderline = variant === "underline";
    const base = useMemo(
      () =>
        mergeStyles(
          BASE_TRIGGER_STYLE,
          VARIANT_TRIGGER_BASE_STYLES[variant] ??
            VARIANT_TRIGGER_BASE_STYLES.default,
          SIZE_TRIGGER_STYLES[size] ?? SIZE_TRIGGER_STYLES.md,
          active
            ? isUnderline
              ? ACTIVE_UNDERLINE_TRIGGER_STYLE
              : ACTIVE_TRIGGER_STYLE
            : isUnderline
              ? INACTIVE_UNDERLINE_TRIGGER_STYLE
              : INACTIVE_TRIGGER_STYLE,
        ),
      [active, isUnderline, size, variant],
    );
    const web = useNavigationWebStyle({
      part: "tabs-trigger",
      base,
      states: isUnderline ? UNDERLINE_TRIGGER_WEB_STATES : TRIGGER_WEB_STATES,
      fallbackState: mergeStyles(
        !active && isHovered && !disabled
          ? isUnderline
            ? HOVER_UNDERLINE_TRIGGER_STYLE
            : HOVER_TRIGGER_STYLE
          : undefined,
        isFocused ? FOCUS_RING_STYLE : undefined,
        disabled ? DISABLED_TRIGGER_STYLE : undefined,
      ),
      dot: dotProp,
      style,
    });

    const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
      onClick?.(event);
      if (!event.defaultPrevented && !disabled && onValueChange) {
        onValueChange(value);
      }
    };

    return (
      <>
        {web.resources}
        <button
          ref={ref}
          role="tab"
          aria-selected={active}
          aria-controls={`${scopeId}tabpanel-${encodeURIComponent(value)}`}
          id={`${scopeId}tab-${encodeURIComponent(value)}`}
          data-tab-value={value}
          tabIndex={active ? 0 : -1}
          className={joinWebClassNames(web.className, className)}
          style={web.style}
          onClick={handleClick}
          type="button"
          disabled={disabled}
          onMouseEnter={(event) => {
            setIsHovered(true);
            onMouseEnter?.(event);
          }}
          onMouseLeave={(event) => {
            setIsHovered(false);
            onMouseLeave?.(event);
          }}
          onFocus={(event) => {
            setIsFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setIsFocused(false);
            onBlur?.(event);
          }}
          {...props}
        >
          {children}
        </button>
      </>
    );
  },
);
TabsTrigger.displayName = "TabsTrigger";

// ── Convenience components ────────────────────────────────────────

const TabsPills = React.forwardRef<HTMLDivElement, TabsProps>(
  ({ dot, style, ...props }, ref) => (
    <Tabs ref={ref} variant="pills" dot={dot} style={style} {...props} />
  ),
);
TabsPills.displayName = "TabsPills";

const TabsUnderline = React.forwardRef<HTMLDivElement, TabsProps>(
  ({ dot, style, ...props }, ref) => (
    <Tabs ref={ref} variant="underline" dot={dot} style={style} {...props} />
  ),
);
TabsUnderline.displayName = "TabsUnderline";

const TabsCards = React.forwardRef<HTMLDivElement, TabsProps>(
  ({ dot, style, ...props }, ref) => (
    <Tabs ref={ref} variant="cards" dot={dot} style={style} {...props} />
  ),
);
TabsCards.displayName = "TabsCards";

export {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  TabsPills,
  TabsUnderline,
  TabsCards,
};
