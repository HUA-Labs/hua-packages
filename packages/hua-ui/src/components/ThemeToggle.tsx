"use client";

import { useControlFocus } from "./useControlFocus";
import React, { useState } from "react";
import { resolveDot } from "../hooks/useDotMap";
import { useToggleWebStyle } from "./useToggleWebStyle";
import { Icon } from "./Icon";
import { useTheme } from "./ThemeProvider";

// ---- size tokens --------------------------------------------------------

const SIZE_STYLES: Record<"sm" | "md" | "lg", React.CSSProperties> = {
  sm: { height: 40, width: 40 },
  md: { height: 48, width: 48 },
  lg: { height: 56, width: 56 },
};

const ICON_SIZES: Record<"sm" | "md" | "lg", number> = {
  sm: 16,
  md: 20,
  lg: 24,
};

// ---- shared base styles -------------------------------------------------

const BASE_BUTTON: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  border: "none",
  background: "transparent",
  cursor: "pointer",
  outline: "none",
  ...resolveDot("rounded-lg"),
};

const HOVER_BG: React.CSSProperties = {
  backgroundColor: "var(--color-muted)",
};

const FOCUS_RING: React.CSSProperties = {
  outline: "none",
  boxShadow: "0 0 0 1px var(--color-ring), 0 0 0 3px var(--color-ring)",
};

const SWITCH_BG_LIGHT: React.CSSProperties = {
  backgroundColor: "var(--color-muted)",
};

const SWITCH_BG_DARK: React.CSSProperties = {
  backgroundColor: "var(--color-primary)",
};

/**
 * ThemeToggle component props
 */
export interface ThemeToggleProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** dot style utility string for the root element */
  dot?: string;
  /** Additional inline style for the root element */
  style?: React.CSSProperties;
  /** Toggle size */
  size?: "sm" | "md" | "lg";
  /** Toggle style variant */
  variant?: "button" | "icon" | "switch";
  /** Whether to show a text label */
  showLabel?: boolean;
  /** Custom label text */
  label?: {
    light?: string;
    dark?: string;
    system?: string;
  };
}

/**
 * ThemeToggle component
 *
 * Light/dark toggle using ThemeProvider. An explicit click from system
 * preference selects light; this control does not cycle back to system.
 *
 * @example
 * // Basic usage (button style)
 * <ThemeToggle />
 *
 * @example
 * // Icon only
 * <ThemeToggle variant="icon" size="lg" />
 *
 * @example
 * // Switch style
 * <ThemeToggle variant="switch" />
 *
 * @example
 * // With label
 * <ThemeToggle
 *   showLabel
 *   label={{ light: "밝게", dark: "어둡게" }}
 * />
 */
export function ThemeToggle({
  dot: dotProp,
  className,
  style,
  size = "md",
  variant = "button",
  showLabel = false,
  label = {
    light: "라이트",
    dark: "다크",
    system: "시스템",
  },
  type = "button",
  onClick,
  onMouseEnter,
  onMouseLeave,
  onFocus,
  onBlur,
  ...props
}: ThemeToggleProps) {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  const [isHovered, setIsHovered] = useState(false);
  const focus = useControlFocus();
  const isFocused = focus.visible;

  const focusStyle = isFocused ? FOCUS_RING : undefined;
  const hoverStyle = isHovered ? HOVER_BG : undefined;
  const switchStyle: React.CSSProperties = {
    position: "relative",
    display: "inline-flex",
    height: 24,
    width: 44,
    alignItems: "center",
    borderRadius: 9999,
    border: "none",
    cursor: "pointer",
    transition: "background-color 300ms ease",
    outline: "none",
  };
  const buttonLayers =
    variant === "switch"
      ? [switchStyle, isDark ? SWITCH_BG_DARK : SWITCH_BG_LIGHT, focusStyle]
      : [
          BASE_BUTTON,
          variant === "icon"
            ? SIZE_STYLES[size]
            : {
                fontSize: "0.875rem",
                fontWeight: 500,
                justifyContent: "flex-start",
                transition: "background-color 300ms ease",
                ...resolveDot("gap-3 pl-4 pr-4 pt-3 pb-3"),
              },
          hoverStyle,
          focusStyle,
        ];
  const host = useToggleWebStyle(buttonLayers, dotProp, className, style);

  const interactionHandlers = {
    onMouseEnter: (event: React.MouseEvent<HTMLButtonElement>) => {
      setIsHovered(true);
      onMouseEnter?.(event);
    },
    onMouseLeave: (event: React.MouseEvent<HTMLButtonElement>) => {
      setIsHovered(false);
      onMouseLeave?.(event);
    },
    onFocus: (event: React.FocusEvent<HTMLButtonElement>) => {
      focus.enter(event);
      onFocus?.(event);
    },
    onBlur: (event: React.FocusEvent<HTMLButtonElement>) => {
      focus.leave();
      onBlur?.(event);
    },
  };

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    onClick?.(event);
    if (event.defaultPrevented) return;
    if (theme === "system") {
      setTheme("light");
    } else if (theme === "light") {
      setTheme("dark");
    } else {
      // dark → light
      setTheme("light");
    }
  };

  // ---- icon variant -------------------------------------------------------

  if (variant === "icon") {
    const moonStyle: React.CSSProperties = {
      position: "absolute",
      inset: 0,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      transition: "transform 300ms ease, opacity 300ms ease",
      transform: isDark ? "rotate(0deg)" : "rotate(90deg)",
      opacity: isDark ? 1 : 0,
    };

    const sunStyle: React.CSSProperties = {
      position: "absolute",
      inset: 0,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      transition: "transform 300ms ease, opacity 300ms ease",
      transform: isDark ? "rotate(90deg)" : "rotate(0deg)",
      opacity: isDark ? 0 : 1,
    };

    return (
      <button
        type={type}
        aria-label={props["aria-labelledby"] ? undefined : "Toggle color theme"}
        onClick={handleClick}
        {...host.props}
        {...interactionHandlers}
        {...props}
      >
        {host.resources}
        <div
          style={{
            position: "relative",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: "100%",
            height: "100%",
          }}
        >
          <div style={moonStyle}>
            <Icon
              name="moon"
              size={ICON_SIZES[size]}
              dot="text-[rgb(99,102,241)]"
            />
          </div>
          <div style={sunStyle}>
            <Icon
              name="sun"
              size={ICON_SIZES[size]}
              dot={isDark ? "text-[rgb(234,179,8)]" : "text-[rgb(217,119,6)]"}
            />
          </div>
        </div>
      </button>
    );
  }

  // ---- switch variant -----------------------------------------------------

  if (variant === "switch") {
    const thumbStyle: React.CSSProperties = {
      display: "inline-block",
      height: 16,
      width: 16,
      borderRadius: "50%",
      backgroundColor: "white",
      boxShadow:
        "0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)",
      transition: "transform 300ms ease",
      transform: isDark ? "translateX(24px)" : "translateX(4px)",
    };

    return (
      <button
        type={type}
        role="switch"
        aria-checked={isDark}
        aria-label={props["aria-labelledby"] ? undefined : "Dark theme"}
        onClick={handleClick}
        {...host.props}
        {...interactionHandlers}
        {...props}
      >
        {host.resources}
        <span style={thumbStyle} />
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            ...resolveDot("pl-1.5 pr-1.5"),
          }}
        >
          <Icon name="sun" size={12} dot="text-[rgb(217,119,6)] opacity-0" />
          <Icon name="moon" size={12} dot="text-[rgb(99,102,241)] opacity-0" />
        </div>
      </button>
    );
  }

  // ---- default button variant --------------------------------------------

  const renderIcon = () => {
    if (theme === "system") {
      return <Icon name="monitor" size={ICON_SIZES[size]} />;
    }
    return resolvedTheme === "dark" ? (
      <Icon name="moon" size={ICON_SIZES[size]} />
    ) : (
      <Icon name="sun" size={ICON_SIZES[size]} dot="text-[rgb(217,119,6)]" />
    );
  };

  return (
    <button
      type={type}
      aria-label={
        showLabel || props["aria-labelledby"] ? undefined : "Toggle color theme"
      }
      onClick={handleClick}
      {...host.props}
      {...interactionHandlers}
      {...props}
    >
      {host.resources}
      {renderIcon()}
      {showLabel && (
        <span style={{ color: "var(--color-foreground)" }}>
          {theme === "system"
            ? label.system
            : theme === "dark"
              ? label.dark
              : label.light}
        </span>
      )}
    </button>
  );
}
