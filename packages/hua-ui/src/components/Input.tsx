"use client";

import React, { useState, useMemo, useId } from "react";
import { dotVariants } from "@hua-labs/dot";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { createGlassStyle } from "../lib/styles/glass";
import { mergeCallerBorderStyle } from "../lib/styles/caller-border";
import {
  FORM_FOCUS_BASE,
  FORM_FOCUS_ERROR,
  FORM_FOCUS_SUCCESS,
  FORM_BORDER_ERROR,
  FORM_BORDER_SUCCESS,
  FORM_DISABLED,
} from "../lib/styles/focus";
import { FORM_HOVER } from "../lib/styles/hover";
import { TRANSITIONS } from "../lib/styles/transition";
import type { CSSProperties } from "react";
import { Box } from "./Box";
import { useWebDotStyles } from "./DotStyleContext";
import { formWebStyle } from "./form-web-style";
import { webRecipeStyle } from "./web-recipe-style";
import { joinWebClassNames } from "../lib/web-classname";

// Native inputs can ignore the inherited body color. Keep this default in
// the recipe layer so a caller's class can still set the value color.
const valueForeground = { color: "var(--color-foreground)" };
const standaloneForeground = webRecipeStyle(
  "input-foreground",
  valueForeground,
);

export const inputVariantStyles = dotVariants({
  base: "flex w-full border border-solid",
  variants: {
    variant: {
      default: "border-input bg-[var(--color-background)]",
      outline: "border border-input bg-transparent",
      filled: "border-transparent bg-[var(--color-secondary)]/50",
      glass: "",
    },
    rounded: {
      none: "rounded-none",
      sm: "rounded",
      md: "rounded-md",
      lg: "rounded-lg",
      xl: "rounded-xl",
      full: "rounded-full",
    },
    size: {
      sm: "h-8 px-2 py-1 text-sm",
      md: "h-10 px-3 py-2 text-sm",
      lg: "h-12 px-4 py-3 text-base",
    },
  },
  defaultVariants: {
    variant: "default",
    rounded: "md",
    size: "md",
  },
});

// Use longhand borders alongside the base so React can change variants without
// a removed glass shorthand clearing the component-owned width/style.
const { border: _lightGlassBorder, ...lightGlassStyle } =
  createGlassStyle("light");

/** Extra base styles per variant (can't be expressed as dot utilities) */
const VARIANT_EXTRAS: Record<string, CSSProperties> = {
  glass: {
    color: "white",
    ...lightGlassStyle,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: "rgba(255, 255, 255, 0.2)",
  },
};

/**
 * Input 컴포넌트의 props / Input component props
 */
export interface InputProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "size"
> {
  variant?: "default" | "outline" | "filled" | "glass";
  rounded?: "none" | "sm" | "md" | "lg" | "xl" | "full";
  size?: "sm" | "md" | "lg";
  error?: boolean;
  success?: boolean;
  dot?: string;
  style?: CSSProperties;
  leftIcon?: React.ReactNode;
}

/**
 * Input 컴포넌트 / Input component
 *
 * 표준 HTML input 요소를 래핑한 스타일링된 입력 필드 컴포넌트입니다.
 *
 * @example
 * <Input type="text" placeholder="이름을 입력하세요" />
 * <Input type="email" error placeholder="이메일" />
 */
const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      dot: dotProp,
      className,
      type,
      variant = "default",
      rounded = "md",
      size = "md",
      error,
      success,
      style,
      leftIcon,
      id: idProp,
      "aria-invalid": ariaInvalid,
      onFocus,
      onBlur,
      onMouseEnter,
      onMouseLeave,
      ...props
    },
    ref,
  ) => {
    const autoId = useId();
    const id = idProp || autoId;

    const [isHovered, setIsHovered] = useState(false);
    const [isFocused, setIsFocused] = useState(false);

    const isInvalid =
      error === true ||
      ariaInvalid === true ||
      ariaInvalid === "true" ||
      ariaInvalid === "grammar" ||
      ariaInvalid === "spelling";
    const emittedAriaInvalid = error ? true : ariaInvalid;
    const isDisabled = props.disabled ?? false;
    const web = useWebDotStyles(dotProp, undefined, style, "style");
    const hasIcon = !!leftIcon;

    const base = useMemo(
      () =>
        mergeStyles(
          { boxSizing: "border-box", transition: TRANSITIONS.normal },
          inputVariantStyles({ variant, rounded, size }) as CSSProperties,
          VARIANT_EXTRAS[variant],
          hasIcon
            ? {
                paddingLeft:
                  size === "sm" ? "32px" : size === "lg" ? "44px" : "40px",
              }
            : undefined,
        ),
      [variant, rounded, size, hasIcon, web.configVersion],
    );
    const shared = useMemo(
      () =>
        web.enabled
          ? formWebStyle("input", { ...valueForeground, ...base })
          : null,
      [base, web.enabled],
    );

    const computedStyle = useMemo(() => {
      if (shared) return mergeCallerBorderStyle({}, style);
      if (isDisabled) {
        return mergeCallerBorderStyle(
          mergeStyles(base, FORM_DISABLED, resolveDot(dotProp)),
          style,
        );
      }

      let stateStyles: CSSProperties = {};

      if (isHovered && !isFocused) {
        stateStyles = FORM_HOVER;
      }

      if (isFocused) {
        if (isInvalid) {
          stateStyles = FORM_FOCUS_ERROR;
        } else if (success) {
          stateStyles = FORM_FOCUS_SUCCESS;
        } else {
          stateStyles = FORM_FOCUS_BASE;
        }
      }

      // Error/success border (non-focus)
      if (!isFocused) {
        if (isInvalid) {
          stateStyles = mergeStyles(stateStyles, FORM_BORDER_ERROR);
        } else if (success) {
          stateStyles = mergeStyles(stateStyles, FORM_BORDER_SUCCESS);
        }
      }

      return mergeCallerBorderStyle(
        mergeStyles(base, stateStyles, resolveDot(dotProp)),
        style,
      );
    }, [
      base,
      shared,
      isHovered,
      isFocused,
      isDisabled,
      isInvalid,
      success,
      dotProp,
      style,
    ]);

    const recipe =
      shared ?? (variant === "glass" ? null : standaloneForeground);
    const inputElement = (
      <>
        {recipe?.resource}
        {web.resources}
        <input
          type={type}
          id={id}
          style={computedStyle}
          ref={ref}
          aria-invalid={emittedAriaInvalid}
          className={joinWebClassNames(recipe?.id, web.className, className)}
          data-hua-web-field={shared ? "input" : undefined}
          data-hua-form-tone={
            shared
              ? isInvalid
                ? "error"
                : success
                  ? "success"
                  : undefined
              : undefined
          }
          onMouseEnter={(e) => {
            if (!shared) setIsHovered(true);
            onMouseEnter?.(e);
          }}
          onMouseLeave={(e) => {
            if (!shared) setIsHovered(false);
            onMouseLeave?.(e);
          }}
          onFocus={(e) => {
            if (!shared) setIsFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            if (!shared) setIsFocused(false);
            onBlur?.(e);
          }}
          {...props}
        />
      </>
    );

    if (leftIcon) {
      return (
        <Box dot="relative">
          <Box dot="absolute left-[12px] top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none z-10">
            {leftIcon}
          </Box>
          {inputElement}
        </Box>
      );
    }

    return inputElement;
  },
);
Input.displayName = "Input";

export { Input };
