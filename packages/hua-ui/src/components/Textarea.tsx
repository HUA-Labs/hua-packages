"use client";

import React, { useState, useMemo } from "react";
import { dotVariants } from "@hua-labs/dot";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import type { CSSProperties } from "react";
import { createGlassStyle } from "../lib/styles/glass";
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
import { useWebDotStyles } from "./DotStyleContext";
import { formWebStyle } from "./form-web-style";
import { joinWebClassNames } from "../lib/web-classname";

export const textareaVariantStyles = dotVariants({
  base: "flex w-full rounded-md border",
  variants: {
    variant: {
      default:
        "border-input bg-[var(--color-background)] text-[var(--color-foreground)]",
      outline:
        "border border-input bg-transparent text-[var(--color-foreground)]",
      filled:
        "border-transparent bg-[var(--color-secondary)]/50 text-[var(--color-foreground)]",
      ghost: "border-transparent bg-transparent text-[var(--color-foreground)]",
      glass: "",
    },
    size: {
      sm: "px-3 py-2 text-sm",
      md: "px-4 py-3 text-base",
      lg: "px-4 py-3 text-lg",
    },
    resize: {
      none: "",
      vertical: "",
      horizontal: "",
      both: "",
    },
  },
  defaultVariants: {
    variant: "default",
    size: "md",
    resize: "none",
  },
});

/** Resize → CSSProperties mapping (can't be dot utilities) */
const RESIZE_STYLE: Record<string, CSSProperties> = {
  none: { resize: "none" },
  vertical: { resize: "vertical" },
  horizontal: { resize: "horizontal" },
  both: { resize: "both" },
};

/** MinHeight per size */
const MIN_HEIGHT: Record<string, CSSProperties> = {
  sm: { minHeight: "80px" },
  md: { minHeight: "100px" },
  lg: { minHeight: "120px" },
};

/** Extra base styles per variant (can't be expressed as dot utilities) */
const VARIANT_EXTRAS: Record<string, CSSProperties> = {
  glass: {
    ...createGlassStyle("light"),
    borderColor: "rgba(255, 255, 255, 0.3)",
    color: "white",
  },
};

/** Focus styles per variant (ghost/filled/glass have unique overrides) */
const VARIANT_FOCUS: Record<string, CSSProperties> = {
  default: FORM_FOCUS_BASE,
  outline: FORM_FOCUS_BASE,
  filled: {
    ...FORM_FOCUS_BASE,
    backgroundColor: "var(--color-background)",
  },
  ghost: {
    outline: "none",
    boxShadow: "0 0 0 1px var(--color-muted-foreground)",
    backgroundColor: "var(--color-muted)",
    borderColor: "var(--color-border)",
  },
  glass: {
    outline: "none",
    boxShadow:
      "0 0 0 1px color-mix(in srgb, var(--color-ring) 20%, transparent)",
    borderColor: "color-mix(in srgb, var(--color-ring) 50%, transparent)",
    backgroundColor: "rgba(255, 255, 255, 0.2)",
  },
};

/**
 * Textarea 컴포넌트의 props / Textarea component props
 */
export interface TextareaProps extends Omit<
  React.TextareaHTMLAttributes<HTMLTextAreaElement>,
  "size"
> {
  variant?: "default" | "outline" | "filled" | "ghost" | "glass";
  size?: "sm" | "md" | "lg";
  error?: boolean;
  success?: boolean;
  /** Default: none. Opt into vertical, horizontal or both when needed. */
  resize?: "none" | "vertical" | "horizontal" | "both";
  dot?: string;
  style?: CSSProperties;
}

/**
 * Textarea 컴포넌트 / Textarea component
 *
 * 여러 줄 텍스트 입력을 위한 텍스트 영역 컴포넌트입니다.
 * 다양한 스타일 변형과 크기를 지원하며, 접근성 속성을 포함합니다.
 *
 * Text area component for multi-line text input.
 * Supports various style variants and sizes, includes accessibility attributes.
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * <Textarea placeholder="내용을 입력하세요" />
 *
 * @example
 * // 에러 상태 / Error state
 * <Textarea
 *   error
 *   placeholder="에러가 발생했습니다"
 *   aria-label="설명 입력"
 * />
 *
 * @example
 * // 크기 조절 비활성화 / Disable resize
 * <Textarea
 *   resize="none"
 *   rows={5}
 *   placeholder="고정 크기 텍스트 영역"
 * />
 *
 * @param {TextareaProps} props - Textarea 컴포넌트의 props / Textarea component props
 * @param {React.Ref<HTMLTextAreaElement>} ref - textarea 요소 ref / textarea element ref
 * @returns {JSX.Element} Textarea 컴포넌트 / Textarea component
 *
 * Booleanish aria-invalid tokens are preserved, while error forces true and
 * invalid styling follows the emitted semantic state.
 */
const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    {
      dot: dotProp,
      className,
      style: styleProp,
      variant = "default",
      size = "md",
      error = false,
      success = false,
      resize = "none",
      "aria-invalid": ariaInvalid,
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

    const isAriaInvalid =
      ariaInvalid === true ||
      ariaInvalid === "true" ||
      ariaInvalid === "grammar" ||
      ariaInvalid === "spelling";
    const isInvalid = error || isAriaInvalid;
    const emittedAriaInvalid = error ? true : ariaInvalid;
    const isDisabled = props.disabled ?? false;

    const web = useWebDotStyles(dotProp, undefined, styleProp, "style");
    const variantFocus = VARIANT_FOCUS[variant] ?? VARIANT_FOCUS.default;
    const base = useMemo(
      () =>
        mergeStyles(
          { transition: TRANSITIONS.normal },
          textareaVariantStyles({ variant, size, resize }) as CSSProperties,
          VARIANT_EXTRAS[variant],
          RESIZE_STYLE[resize],
          MIN_HEIGHT[size],
        ),
      [variant, size, resize, web.configVersion],
    );
    const shared = useMemo(
      () => (web.enabled ? formWebStyle("textarea", base, variantFocus) : null),
      [web.enabled, base, variantFocus],
    );

    const computedStyle = useMemo(() => {
      if (shared) return mergeStyles(styleProp);
      if (isDisabled) {
        return mergeStyles(base, FORM_DISABLED, resolveDot(dotProp), styleProp);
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
          stateStyles = variantFocus;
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

      return mergeStyles(base, stateStyles, resolveDot(dotProp), styleProp);
    }, [
      base,
      shared,
      variantFocus,
      isHovered,
      isFocused,
      isDisabled,
      isInvalid,
      success,
      dotProp,
      styleProp,
    ]);

    return (
      <>
        {shared?.resource}
        {web.resources}
        <textarea
          className={joinWebClassNames(shared?.id, web.className, className)}
          data-hua-web-field={shared ? "textarea" : undefined}
          data-hua-form-tone={
            shared
              ? isInvalid
                ? "error"
                : success
                  ? "success"
                  : undefined
              : undefined
          }
          style={computedStyle}
          ref={ref}
          aria-invalid={emittedAriaInvalid}
          onMouseEnter={(event) => {
            if (!shared) setIsHovered(true);
            onMouseEnter?.(event);
          }}
          onMouseLeave={(event) => {
            if (!shared) setIsHovered(false);
            onMouseLeave?.(event);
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
  },
);
Textarea.displayName = "Textarea";

export { Textarea };
