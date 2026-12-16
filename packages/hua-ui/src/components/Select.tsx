"use client";

import { useControlFocus } from "./useControlFocus";
import React, { useState, useMemo, useId, useEffect } from "react";
import { dotVariants } from "@hua-labs/dot";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { composeRefs } from "../lib/Slot";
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
import { SelectPickerStyles } from "../lib/select-picker-styles";
import { Icon } from "./Icon";
import { useSelectCheckmark } from "../lib/use-select-checkmark";

import { hasLayerRollback, useWebDotStyles } from "./DotStyleContext";
import { webRecipeStyle } from "./web-recipe-style";
import { joinWebClassNames } from "../lib/web-classname";

const WRAPPER_STYLE = { position: "relative" } satisfies CSSProperties;
const LEFT_ICON_STYLE = {
  position: "absolute",
  left: "12px",
  top: "50%",
  transform: "translateY(-50%)",
  color: "var(--color-muted-foreground)",
  pointerEvents: "none",
  zIndex: 10,
} satisfies CSSProperties;
const INDICATOR_STYLE = {
  position: "absolute",
  display: "flex",
  top: "50%",
  pointerEvents: "none",
  transition: TRANSITIONS.transform,
} satisfies CSSProperties;

const wrapperRecipe = webRecipeStyle("select-wrapper", WRAPPER_STYLE);
const leftIconRecipe = webRecipeStyle("select-left-icon", LEFT_ICON_STYLE);
const indicatorRecipe = webRecipeStyle("select-indicator", INDICATOR_STYLE);

export const selectVariantStyles = dotVariants({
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
      sm: "h-8 pl-2 text-sm",
      md: "h-10 pl-3 text-sm",
      lg: "h-12 pl-4 text-base",
    },
  },
  defaultVariants: {
    variant: "default",
    size: "md",
  },
});

/** Extra base styles per variant (can't be expressed as dot utilities) */
const OPEN_EDGE = { borderColor: "var(--hua-select-open-edge, transparent)" };
const VARIANT_EXTRAS: Record<string, CSSProperties> = {
  filled: OPEN_EDGE,
  ghost: OPEN_EDGE,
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
    boxShadow:
      "0 0 0 1px color-mix(in srgb, var(--color-muted-foreground) 40%, transparent)",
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
 * Select 컴포넌트의 props / Select component props
 */
export interface SelectProps extends Omit<
  React.SelectHTMLAttributes<HTMLSelectElement>,
  "size"
> {
  variant?: "default" | "outline" | "filled" | "ghost" | "glass";
  size?: "sm" | "md" | "lg";
  error?: boolean;
  success?: boolean;
  leftIcon?: React.ReactNode;
  /** Decorative trailing Icon size in pixels; defaults to 16 independently of IconProvider.size. */
  indicatorSize?: number;
  placeholder?: string;
  dot?: string;
  style?: CSSProperties;
}

/**
 * SelectOption 컴포넌트의 props / SelectOption component props
 * @typedef {Object} SelectOptionProps
 * @property {string} value - 옵션 값 / Option value
 * @property {React.ReactNode} children - 옵션 표시 텍스트 / Option display text
 * @extends {React.OptionHTMLAttributes<HTMLOptionElement>}
 */
export interface SelectOptionProps extends React.OptionHTMLAttributes<HTMLOptionElement> {
  value: string;
  children: React.ReactNode;
}

/**
 * Select 컴포넌트 / Select component
 *
 * 드롭다운 선택 메뉴를 제공하는 컴포넌트입니다.
 * 다양한 스타일 변형과 크기를 지원하며, 접근성 속성을 포함합니다.
 *
 * Dropdown selection menu component.
 * Supports various style variants and sizes, includes accessibility attributes.
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * <Select>
 *   <option value="option1">옵션 1</option>
 *   <option value="option2">옵션 2</option>
 * </Select>
 *
 * @example
 * // 에러 상태와 아이콘 / Error state with icon
 * <Select
 *   error
 *   leftIcon={<Icon name="alert" />}
 *   aria-label="국가 선택"
 * >
 *   <option value="">국가를 선택하세요</option>
 *   <option value="kr">한국</option>
 *   <option value="us">미국</option>
 * </Select>
 *
 * @example
 * // 다양한 변형 / Various variants
 * <Select variant="outline" size="lg">
 *   <option value="1">항목 1</option>
 * </Select>
 *
 * @param {SelectProps} props - Select 컴포넌트의 props / Select component props
 * @param {React.Ref<HTMLSelectElement>} ref - select 요소 ref / select element ref
 * @returns {JSX.Element} Select 컴포넌트 / Select component
 */
const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      dot: dotProp,
      className,
      style: styleProp,
      variant = "default",
      size = "md",
      error = false,
      success = false,
      leftIcon,
      indicatorSize = 16,
      placeholder,
      children,
      "aria-label": ariaLabel,
      "aria-invalid": ariaInvalid,
      id: idProp,
      onFocus,
      onBlur,
      onMouseEnter,
      onMouseLeave,
      ...props
    },
    ref,
  ) => {
    const { iconRef: checkIconRef, mask: checkIconMask } = useSelectCheckmark();
    const autoId = useId();
    const id = idProp || autoId;
    const pickerAnchor = `--hua-select-${Array.from(autoId, (char) => char.codePointAt(0)!.toString(16)).join("-")}`;

    const selectRef = React.useRef<HTMLSelectElement>(null);
    const combinedRef = useMemo(() => composeRefs(selectRef, ref), [ref]);

    useEffect(() => {
      const node = selectRef.current;
      if (!node || props.multiple) return;
      let active = true;
      let resetTimer: ReturnType<typeof setTimeout> | undefined;
      const resetDisplay = (event: Event) => {
        if (event.target !== node.form) return;
        clearTimeout(resetTimer);
        // A native-event microtask can run before the reset default action.
        // The next task observes final selectedness, including cancellation.
        resetTimer = setTimeout(() => {
          if (!active || event.defaultPrevented || !node.isConnected) return;
          // Chromium resets selectedness without refreshing selectedcontent.
          // Reattach only the browser-owned display; never write value/selection.
          const content = node.querySelector("selectedcontent");
          const button = content?.parentElement;
          if (content && button) {
            content.remove();
            button.append(content);
          }
        }, 0);
      };
      node.ownerDocument.addEventListener("reset", resetDisplay, true);
      return () => {
        active = false;
        clearTimeout(resetTimer);
        node.ownerDocument.removeEventListener("reset", resetDisplay, true);
      };
    }, [props.multiple]);

    const [isHovered, setIsHovered] = useState(false);
    const focus = useControlFocus();
    const isFocused = focus.visible;

    const isDisabled = props.disabled ?? false;
    const isInvalid =
      error === true ||
      ariaInvalid === true ||
      ariaInvalid === "true" ||
      ariaInvalid === "grammar" ||
      ariaInvalid === "spelling";
    const emittedAriaInvalid = error ? true : ariaInvalid;

    // Center the glyph in a square end cap, preserving space for larger icons.
    const indicatorWidth = Math.max(
      size === "sm" ? 32 : size === "lg" ? 48 : 40,
      indicatorSize + 16,
    );
    const paddingRight =
      (size === "sm" ? 36 : size === "lg" ? 48 : 40) +
      Math.max(0, indicatorSize - 16);

    // Keep the legacy inline cascade for raw classes while allowing CSS rules
    // to supply responsive properties without an inline declaration.
    const rollback = hasLayerRollback(styleProp);
    const keepInline = Boolean(className) || rollback;
    const web = useWebDotStyles(
      rollback ? undefined : dotProp,
      undefined,
      styleProp,
      keepInline ? "style-environment" : "style",
    );
    const useClasses = web.enabled && !keepInline;
    const hasLeftIcon = Boolean(leftIcon);
    const recipeStyle = useMemo(() => {
      const base = mergeStyles(
        {
          transition:
            "background-color 200ms, border-color 200ms, color 200ms, box-shadow 200ms",
          appearance:
            "var(--hua-select-appearance, none)" as CSSProperties["appearance"],
        } as CSSProperties,
        selectVariantStyles({ variant, size }) as CSSProperties,
        {
          borderRadius: "var(--hua-select-open-radius, var(--radius-sm, 4px))",
        },
        VARIANT_EXTRAS[variant],
        hasLeftIcon ? { paddingLeft: "40px" } : undefined,
        useClasses
          ? { paddingRight: "var(--hua-select-trigger-padding-right)" }
          : undefined,
      );

      if (isDisabled) {
        return mergeStyles(base, FORM_DISABLED);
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
          stateStyles = VARIANT_FOCUS[variant] ?? VARIANT_FOCUS.default;
        }
      }

      // The open picker inherits the trigger border. Keep the extra keyboard
      // focus ring only when closed or using the platform picker.
      if (isFocused && stateStyles.boxShadow) {
        stateStyles = {
          ...stateStyles,
          boxShadow: `var(--hua-select-open-shadow, ${stateStyles.boxShadow})`,
        } as CSSProperties;
      }

      // Error/success border (non-focus)
      if (!isFocused) {
        if (isInvalid) {
          stateStyles = mergeStyles(stateStyles, FORM_BORDER_ERROR);
        } else if (success) {
          stateStyles = mergeStyles(stateStyles, FORM_BORDER_SUCCESS);
        }
      }

      return mergeStyles(
        base,
        focus.pointer ? { outline: "none" } : undefined,
        stateStyles,
      );
    }, [
      variant,
      size,
      isHovered,
      isFocused,
      focus.pointer,
      isDisabled,
      isInvalid,
      success,
      hasLeftIcon,
      useClasses,
      web.configVersion,
    ]);
    const shared = useMemo(
      () => (useClasses ? webRecipeStyle("select", recipeStyle) : null),
      [recipeStyle, useClasses],
    );

    const pickerStyle = {
      "--hua-select-anchor": pickerAnchor,
      "--hua-select-check-mask": checkIconMask,
    } as CSSProperties;
    const computedStyle = shared
      ? mergeStyles(
          pickerStyle,
          {
            "--hua-select-trigger-padding-right": `${paddingRight}px`,
          } as CSSProperties,
          styleProp,
        )
      : mergeStyles(
          pickerStyle,
          recipeStyle,
          { paddingRight: `${paddingRight}px` },
          resolveDot(dotProp),
          styleProp,
        );
    const chevronPosition: CSSProperties = {
      right: 0,
      width: `${indicatorWidth}px`,
      justifyContent: "center",
      alignItems: "center",
      transform: `translateY(-50%) rotate(var(--hua-select-chevron-rotation, ${isFocused || focus.pointer ? "180deg" : "0deg"}))`,
    };

    return (
      <div
        className={shared ? wrapperRecipe.id : undefined}
        style={shared ? undefined : WRAPPER_STYLE}
      >
        <SelectPickerStyles web={Boolean(shared)} />
        {shared?.resource}
        {web.resources}
        {shared && (
          <>
            {wrapperRecipe.resource}
            {hasLeftIcon && leftIconRecipe.resource}
            {indicatorRecipe.resource}
          </>
        )}
        <span hidden aria-hidden="true" data-hua-select-check-source="">
          <Icon ref={checkIconRef} name="check" size={16} aria-hidden />
        </span>
        {leftIcon && (
          <div
            className={shared ? leftIconRecipe.id : undefined}
            style={shared ? undefined : LEFT_ICON_STYLE}
          >
            {leftIcon}
          </div>
        )}
        <select
          ref={combinedRef}
          id={id}
          className={joinWebClassNames(shared?.id, web.className, className)}
          style={computedStyle}
          aria-label={ariaLabel}
          aria-invalid={emittedAriaInvalid}
          onMouseEnter={(e) => {
            setIsHovered(true);
            onMouseEnter?.(e);
          }}
          onMouseLeave={(e) => {
            setIsHovered(false);
            onMouseLeave?.(e);
          }}
          onFocus={(e) => {
            // A native base-select picker moves focus to an option and back.
            // Preserve the input modality across that internal round trip.
            if (
              !(
                e.relatedTarget instanceof Node &&
                e.currentTarget.contains(e.relatedTarget)
              )
            )
              focus.enter(e);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            if (
              !(
                e.relatedTarget instanceof Node &&
                e.currentTarget.contains(e.relatedTarget)
              )
            )
              focus.leave();
            onBlur?.(e);
          }}
          {...props}
          data-hua-select=""
          data-hua-select-web={shared ? "" : undefined}
          data-hua-select-check-icon={checkIconMask ? "" : undefined}
        >
          {!props.multiple && (
            <button
              type="button"
              data-hua-select-value=""
              inert
              // Constant markup only. The browser clones option content here;
              // React must not hydrate/reconcile that browser-owned subtree.
              suppressHydrationWarning
              dangerouslySetInnerHTML={{
                __html: "<selectedcontent></selectedcontent>",
              }}
            />
          )}
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {children}
        </select>
        <div
          data-hua-select-indicator=""
          className={shared ? indicatorRecipe.id : undefined}
          style={
            shared
              ? chevronPosition
              : mergeStyles(INDICATOR_STYLE, chevronPosition)
          }
          aria-hidden="true"
        >
          <Icon
            name="chevronDown"
            size={indicatorSize}
            variant="muted"
            aria-hidden
          />
        </div>
      </div>
    );
  },
);
Select.displayName = "Select";

const SelectOption = React.forwardRef<HTMLOptionElement, SelectOptionProps>(
  ({ ...props }, ref) => <option ref={ref} {...props} />,
);
SelectOption.displayName = "SelectOption";

export { Select, SelectOption };
