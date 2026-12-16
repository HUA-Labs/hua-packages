"use client";
import { badgeLayout, composeBadgeStyle } from "./badge-layout";

import { useControlFocus } from "./useControlFocus";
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

const badgeBaseStyles = dotVariants({
  base: `${badgeLayout} border px-2.5 py-0.5 text-xs font-semibold`,
  variants: {
    variant: {
      default:
        "bg-[var(--badge-default-bg,#262626)] text-[var(--badge-default-text,#fafafa)]",
      secondary:
        "bg-[var(--badge-secondary-bg,var(--color-secondary,#dae2e5))] text-[var(--badge-secondary-text,var(--color-secondary-foreground,#0a161a))]",
      destructive:
        "bg-[var(--badge-destructive-bg,var(--color-destructive,#ca2c22))] text-[var(--badge-destructive-text,var(--color-destructive-foreground,#fff))]",
      error:
        "bg-[var(--badge-destructive-bg,var(--color-destructive,#ca2c22))] text-[var(--badge-destructive-text,var(--color-destructive-foreground,#fff))]",
      outline:
        "bg-transparent text-[var(--badge-outline-text,var(--color-foreground,#0a161a))]",
      glass:
        "bg-[var(--badge-glass-bg,rgba(127,127,127,0.12))] text-[var(--badge-glass-text,var(--color-foreground,#0a161a))]",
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

// Keep text and its backing at full opacity, including on hover.
const OUTLINE_HOVER = {
  backgroundColor:
    "var(--badge-outline-hover-bg, var(--color-secondary, #dae2e5))",
};
const { backdropFilter, WebkitBackdropFilter } = createGlassStyle("light");
// Dot treats arbitrary border variables as widths. Keep color separate and
// supply a line style even when the consumer has no CSS reset.
export function badgeVariantStyles(
  options: Parameters<typeof badgeBaseStyles>[0],
) {
  const base = badgeBaseStyles(options);
  const variant = options?.variant;
  if (variant !== "outline" && variant !== "glass") return base;

  return {
    ...base,
    ...(variant === "glass" ? { backdropFilter, WebkitBackdropFilter } : {}),
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: `var(--badge-${variant}-border, var(--color-muted-foreground, #62757b))`,
  };
}

const GLASS_HOVER = { borderColor: "var(--badge-glass-border, currentColor)" };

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
      const focus = useControlFocus();
      const isFocused = focus.visible;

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
          // React patches a changed longhand without reapplying an unchanged
          // border shorthand. Leave the caller's border intact on both edges.
          isHovered && variant === "outline"
            ? OUTLINE_HOVER
            : isHovered && style?.border == null
              ? variant === "glass"
                ? GLASS_HOVER
                : { borderColor: "currentColor" }
              : undefined,
          focus.pointer ? { outline: "none" } : undefined,
          isFocused ? FOCUS_RING_CONTROL : undefined,
        ];
        if (!inlineClassName) return composeBadgeStyle(layers, dotProp, style);
        const inline = mergeStyles(...layers, resolveDot(dotProp));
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
        focus.pointer,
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
              focus.enter(event);
              onFocus?.(event);
            }}
            onBlur={(event) => {
              focus.leave();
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
