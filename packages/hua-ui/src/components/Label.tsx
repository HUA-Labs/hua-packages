"use client";

import React, { useMemo } from "react";
import { dotVariants, dot as dotFn } from "@hua-labs/dot";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { joinWebClassNames } from "../lib/web-classname";
import { hasLayerRollback, useWebDotStyles } from "./DotStyleContext";

const s = (input: string) => dotFn(input) as React.CSSProperties;

export const labelVariantStyles = dotVariants({
  base: "text-sm font-medium leading-none",
  variants: {
    variant: {
      default: "text-[var(--color-foreground)]",
      glass: "text-white",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});

/** Disabled style per variant */
const DISABLED_STYLE: Record<string, React.CSSProperties> = {
  default: { color: "var(--color-muted-foreground)", cursor: "not-allowed" },
  glass: { color: "rgba(255, 255, 255, 0.5)", cursor: "not-allowed" },
};

/** Error style per variant */
const ERROR_STYLE: Record<string, React.CSSProperties> = {
  default: { color: "var(--color-destructive)" },
  glass: { color: "#f87171" },
};

/**
 * Label component props
 */
export interface LabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {
  required?: boolean;
  error?: boolean;
  disabled?: boolean;
  variant?: "default" | "glass";
  dot?: string;
  style?: React.CSSProperties;
}

/**
 * Label component
 *
 * A component for displaying form field labels.
 *
 * @example
 * <Label htmlFor="email">Email</Label>
 * <Label required htmlFor="name">Name</Label>
 * <Label error htmlFor="password">Password</Label>
 */
const Label = React.forwardRef<HTMLLabelElement, LabelProps>(
  (
    {
      children,
      required = false,
      error = false,
      disabled = false,
      variant = "default",
      dot: dotProp,
      className,
      style,
      ...props
    },
    ref,
  ) => {
    const web = useWebDotStyles(
      hasLayerRollback(style) ? undefined : dotProp,
      undefined,
      style,
      "style-map-inline",
    );
    const computedStyle = useMemo(() => {
      const base = mergeStyles(
        labelVariantStyles({ variant }) as React.CSSProperties,
        error ? ERROR_STYLE[variant] : undefined,
        disabled ? DISABLED_STYLE[variant] : undefined,
        resolveDot(dotProp),
      );
      if (web.hasDotRules) {
        // Let eligible conditions update the inline value without ceding its
        // precedence to ordinary app CSS. Explicit style is merged last.
        for (const [key, value] of Object.entries(base)) {
          if (typeof value === "string" && !key.startsWith("--")) {
            const property = key.replace(
              /[A-Z]/g,
              (letter) => `-${letter.toLowerCase()}`,
            );
            Object.assign(base, {
              [key]: `var(--hua-inline-${web.className}-${property}, ${value})`,
            });
          }
        }
      }
      return mergeStyles(base, style);
    }, [
      variant,
      error,
      disabled,
      dotProp,
      style,
      web.hasDotRules,
      web.className,
    ]);

    const requiredStarStyle = useMemo(
      () =>
        s(
          variant === "glass"
            ? "text-red-400 ml-1"
            : "text-[var(--color-destructive)] ml-1",
        ),
      [variant],
    );

    return (
      <>
        {web.resources}
        <label
          ref={ref}
          className={
            web.hasDotRules
              ? joinWebClassNames(web.className, className)
              : className
          }
          style={computedStyle}
          aria-required={required ? true : undefined}
          data-dot-disabled={web.hasDotRules && disabled ? "" : undefined}
          {...props}
        >
          {children}
          {required && (
            <span style={requiredStarStyle} aria-label="required field">
              *
            </span>
          )}
        </label>
      </>
    );
  },
);
Label.displayName = "Label";

export { Label };
