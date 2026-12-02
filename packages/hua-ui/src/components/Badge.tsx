"use client";

import React, { useState, useMemo } from "react";
import { dotVariants } from "@hua-labs/dot";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { createGlassStyle } from "../lib/styles/glass";
import { FOCUS_RING_CONTROL } from "../lib/styles/focus";
import { TRANSITIONS } from "../lib/styles/transition";

import { hasLayerRollback, useWebDotStyles } from "./DotStyleContext";
import { joinWebClassNames } from "../lib/web-classname";

const BADGE_INLINE_PROPERTIES = [
  "backgroundColor",
  "borderColor",
  "boxShadow",
  "color",
  "opacity",
] as const;

const INLINE_DOT_PADDING_SIDES = [
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
] as const;

/** Bind a resolved fallback without transferring the declaration to a CSS layer. */
function bindInlineDotVariables(
  style: React.CSSProperties,
  properties: readonly (keyof React.CSSProperties)[],
  className: string,
): void {
  for (const property of properties) {
    const value = style[property];
    if (
      typeof value === "string" ||
      (property === "opacity" && typeof value === "number")
    ) {
      const name = property.replace(
        /[A-Z]/g,
        (letter) => `-${letter.toLowerCase()}`,
      );
      Object.assign(style, {
        [property]: `var(--hua-inline-${className}-${name}, ${value})`,
      });
    }
  }
}

function badgeCallerClassName(value: unknown): string | undefined {
  if (
    value == null ||
    typeof value === "boolean" ||
    typeof value === "function" ||
    typeof value === "symbol"
  ) {
    return undefined;
  }
  return String(value);
}

export const badgeVariantStyles = dotVariants({
  base: "inline-flex items-center border px-2.5 py-0.5 text-xs font-semibold",
  variants: {
    variant: {
      default: "bg-[var(--badge-default-bg)] text-[var(--badge-default-text)]",
      secondary:
        "bg-[var(--badge-secondary-bg)] text-[var(--badge-secondary-text)]",
      destructive: "bg-[var(--badge-destructive-bg)] text-slate-50",
      error: "bg-[var(--badge-destructive-bg)] text-slate-50",
      outline:
        "bg-transparent text-[var(--badge-outline-text)] border border-[var(--badge-outline-border)]",
      glass:
        "bg-[var(--badge-glass-bg)] border border-[var(--badge-glass-border)] text-[var(--badge-glass-text)]",
    },
    rounded: {
      none: "rounded-none",
      sm: "rounded",
      md: "rounded-md",
      lg: "rounded-lg",
      xl: "rounded-xl",
      full: "rounded-full",
    },
  },
  defaultVariants: {
    variant: "default",
    rounded: "full",
  },
});

/** Variant-specific hover overrides */
const VARIANT_HOVER: Record<string, React.CSSProperties> = {
  default: { opacity: 0.8 },
  secondary: { opacity: 0.8 },
  destructive: { opacity: 0.8 },
  error: { opacity: 0.8 },
  outline: { backgroundColor: "var(--badge-outline-hover-bg)" },
  glass: { opacity: 0.8 },
};

/** Glass variant extras (backdrop-blur) */
const GLASS_EXTRAS: React.CSSProperties = createGlassStyle("light");

/**
 * Badge component props
 */
export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?:
    | "default"
    | "secondary"
    | "destructive"
    | "error"
    | "outline"
    | "glass";
  rounded?: "none" | "sm" | "md" | "lg" | "xl" | "full";
  dot?: string;
  style?: React.CSSProperties;
}

/**
 * Badge component
 *
 * A small badge component for displaying status or category.
 *
 * @example
 * <Badge>New</Badge>
 * <Badge variant="destructive">Done</Badge>
 * <Badge variant="outline">Pending</Badge>
 */
const Badge = React.memo(
  React.forwardRef<HTMLDivElement, BadgeProps>(
    (
      {
        dot: dotProp,
        variant = "default",
        rounded = "full",
        className,
        style,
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

      const web = useWebDotStyles(
        hasLayerRollback(style) ? undefined : dotProp,
        undefined,
        style,
        "style-map-inline",
      );
      const inlineClassName = web.hasDotRules ? web.className : undefined;

      const computedStyle = useMemo(() => {
        const base = badgeVariantStyles({
          variant,
          rounded,
        }) as React.CSSProperties;
        const layers = [
          base,
          { transition: TRANSITIONS.normal },
          variant === "glass" ? GLASS_EXTRAS : undefined,
          isHovered ? VARIANT_HOVER[variant] : undefined,
          isFocused ? FOCUS_RING_CONTROL : undefined,
          resolveDot(dotProp),
        ];
        if (!inlineClassName) return mergeStyles(...layers, style);
        const inline = mergeStyles(...layers);
        bindInlineDotVariables(
          inline,
          BADGE_INLINE_PROPERTIES,
          inlineClassName,
        );
        if (inline.padding == null)
          bindInlineDotVariables(
            inline,
            INLINE_DOT_PADDING_SIDES,
            inlineClassName,
          );
        return mergeStyles(inline, style);
      }, [
        variant,
        rounded,
        isHovered,
        isFocused,
        dotProp,
        style,
        inlineClassName,
      ]);

      return (
        <>
          {web.resources}
          <div
            ref={ref}
            className={
              inlineClassName
                ? joinWebClassNames(
                    inlineClassName,
                    badgeCallerClassName(className),
                  )
                : className
            }
            style={computedStyle}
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
          />
        </>
      );
    },
  ),
);
Badge.displayName = "Badge";

export { Badge };
