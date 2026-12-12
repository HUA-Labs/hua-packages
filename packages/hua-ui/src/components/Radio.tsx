"use client";
import { NativeSelectionStyle } from "../lib/styles/native-selection";

import React, { useState, useMemo } from "react";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { createGlassStyle } from "../lib/styles/glass";
import { RADIO_FOCUS_SHADOW } from "../lib/styles/focus";
import { CONTROL_HOVER_BORDER } from "../lib/styles/hover";
import { TRANSITIONS } from "../lib/styles/transition";

// --- Static style constants ---

const SR_ONLY_STYLE: React.CSSProperties = {
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clip: "rect(0,0,0,0)",
  whiteSpace: "nowrap",
  border: 0,
};

const WRAPPER_STYLE: React.CSSProperties = {
  display: "flex",
  alignItems: "flex-start",
  ...resolveDot("gap-3"),
};

const LABEL_COL_STYLE: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
};

const LABEL_STYLE: React.CSSProperties = {
  fontSize: "0.875rem",
  fontWeight: 500,
  color: "var(--color-foreground)",
  cursor: "pointer",
};

const DESCRIPTION_STYLE: React.CSSProperties = {
  fontSize: "0.875rem",
  color: "var(--color-muted-foreground)",
};

// --- Size maps ---

type Size = "sm" | "md" | "lg";

const CIRCLE_SIZE: Record<Size, React.CSSProperties> = {
  sm: { width: "1rem", height: "1rem" },
  md: { width: "1.25rem", height: "1.25rem" },
  lg: { width: "1.5rem", height: "1.5rem" },
};

const DOT_SIZE: Record<Size, React.CSSProperties> = {
  sm: { width: "0.375rem", height: "0.375rem" },
  md: { width: "0.5rem", height: "0.5rem" },
  lg: { width: "0.625rem", height: "0.625rem" },
};

// --- Variant base styles ---

type Variant = "default" | "outline" | "filled" | "glass";

const VARIANT_BASE: Record<Variant, React.CSSProperties> = {
  default: {
    borderColor: "var(--color-input)",
    backgroundColor: "var(--color-background)",
    color: "var(--color-primary)",
  },
  outline: {
    borderWidth: 2,
    borderStyle: "solid",
    borderColor: "var(--color-input)",
    backgroundColor: "transparent",
    color: "var(--color-primary)",
  },
  filled: {
    borderColor: "transparent",
    backgroundColor: "var(--color-muted)",
    color: "var(--color-primary)",
  },
  glass: {
    ...createGlassStyle("light"),
    borderColor: "rgba(255,255,255,0.3)",
    color: "#fff",
  },
};

// Focus ring — imported from shared focus.ts

/**
 * Radio component props
 *
 * @typedef {Object} RadioProps
 * @property {"default" | "outline" | "filled" | "glass"} [variant="default"] - Radio style variant
 * @property {"sm" | "md" | "lg"} [size="md"] - Radio size
 * @property {boolean} [error=false] - Error state
 * @property {boolean} [success=false] - Success state
 * @property {string} [label] - Radio button label text
 * @property {string} [description] - Radio button description text
 * @property {string} [dot] - Dot utility string for additional styles on the wrapper
 * @property {React.CSSProperties} [style] - Inline styles for the wrapper
 * @extends {Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'>}
 */
export interface RadioProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "size"
> {
  variant?: Variant;
  size?: Size;
  error?: boolean;
  success?: boolean;
  label?: string;
  description?: string;
  dot?: string;
  style?: React.CSSProperties;
}

/**
 * Radio component
 *
 * A radio button input field. Multiple Radio components with the same name attribute
 * work as a group. Automatically sets ARIA attributes for accessibility.
 *
 * @component
 * @example
 * // Basic usage (group)
 * <Radio name="option" value="1" label="Option 1" />
 * <Radio name="option" value="2" label="Option 2" />
 *
 * @example
 * // Error state
 * <Radio name="gender" value="male" label="Male" error />
 *
 * @param {RadioProps} props - Radio component props
 * @param {React.Ref<HTMLInputElement>} ref - input element ref
 * @returns {JSX.Element} Radio component
 */
const Radio = React.forwardRef<HTMLInputElement, RadioProps>(
  (
    {
      variant = "default",
      size = "md",
      error = false,
      success = false,
      label,
      description,
      id,
      dot: dotProp,
      className,
      style,
      disabled,
      onFocus,
      onBlur,
      "aria-invalid": ariaInvalid,
      "aria-describedby": ariaDescribedBy,
      ...props
    },
    ref,
  ) => {
    const generatedId = React.useId();
    const radioId = id || generatedId;
    const labelId = label ? `${radioId}-label` : undefined;
    const descriptionId = description ? `${radioId}-description` : undefined;

    const [isFocused, setIsFocused] = useState(false);
    const [isHovered, setIsHovered] = useState(false);

    // Support both controlled and uncontrolled modes
    const isControlled = props.checked !== undefined;
    const needsReadOnly = isControlled && !props.onChange && !props.readOnly;

    // Resolve which focus shadow to use
    const focusShadowKey = error ? "error" : success ? "success" : variant;
    const focusShadow =
      RADIO_FOCUS_SHADOW[focusShadowKey] ?? RADIO_FOCUS_SHADOW["default"];

    // State border color overrides
    const stateBorderColor = error
      ? "var(--color-destructive, #dc2626)"
      : success
        ? "var(--color-success, #15803d)"
        : undefined;

    // Computed circle (outer) style
    const circleStyle = useMemo((): React.CSSProperties => {
      const unchecked = mergeStyles(
        {
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: "50%",
          border: "1px solid",
          transition: TRANSITIONS.normal,
          cursor: disabled ? "not-allowed" : "pointer",
          opacity: disabled ? 0.5 : 1,
          outline: "none",
        },
        CIRCLE_SIZE[size],
        VARIANT_BASE[variant],
        isHovered && !disabled ? CONTROL_HOVER_BORDER : undefined,
        stateBorderColor ? { borderColor: stateBorderColor } : undefined,
        isFocused ? { boxShadow: focusShadow } : undefined,
      );
      return {
        ...unchecked,
        "--hua-radio-selected-color":
          stateBorderColor ?? "var(--color-primary, #2563eb)",
        "--hua-selection-fill": "var(--color-primary, #2563eb)",
        borderColor: `var(--hua-radio-border, ${unchecked.borderColor})`,
      } as React.CSSProperties;
    }, [
      size,
      variant,
      isFocused,
      isHovered,
      disabled,
      focusShadow,
      stateBorderColor,
    ]);

    // Computed inner dot style
    const innerDotStyle = useMemo(
      (): React.CSSProperties =>
        mergeStyles(
          {
            borderRadius: "50%",
            backgroundColor: "var(--hua-selection-fill)",
            // A local backing keeps the dot legible even over translucent glass.
            boxShadow:
              "0 0 0 2px var(--hua-selection-ink, var(--color-primary-foreground, white))",
            transition: TRANSITIONS.normal,
            opacity: "var(--hua-native-mark, 0)",
            transform: "scale(var(--hua-native-mark, 0))",
          },
          DOT_SIZE[size],
        ),
      [size],
    );

    // Computed wrapper style (supports dot prop + style override)
    const wrapperStyle = useMemo(
      (): React.CSSProperties =>
        mergeStyles(WRAPPER_STYLE, resolveDot(dotProp), style),
      [dotProp, style],
    );

    return (
      <div style={wrapperStyle}>
        <NativeSelectionStyle />
        <div style={{ position: "relative" }}>
          <input
            type="radio"
            id={radioId}
            className={className}
            style={SR_ONLY_STYLE}
            ref={ref}
            aria-invalid={error || (ariaInvalid ?? false)}
            aria-label={!label ? props["aria-label"] : undefined}
            aria-labelledby={label ? labelId : undefined}
            aria-describedby={
              [descriptionId, ariaDescribedBy].filter(Boolean).join(" ") ||
              undefined
            }
            role="radio"
            disabled={disabled}
            readOnly={needsReadOnly || props.readOnly}
            onFocus={(e) => {
              setIsFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setIsFocused(false);
              onBlur?.(e);
            }}
            {...props}
            data-hua-radio-input=""
          />
          <label
            htmlFor={radioId}
            style={circleStyle}
            data-hua-radio-circle=""
            aria-hidden="true"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
          >
            <span style={innerDotStyle} />
          </label>
        </div>
        {(label || description) && (
          <div style={LABEL_COL_STYLE}>
            {label && (
              <label
                htmlFor={radioId}
                id={labelId}
                style={
                  disabled
                    ? { ...LABEL_STYLE, cursor: "not-allowed", opacity: 0.5 }
                    : LABEL_STYLE
                }
              >
                {label}
              </label>
            )}
            {description && (
              <p id={descriptionId} style={DESCRIPTION_STYLE}>
                {description}
              </p>
            )}
          </div>
        )}
      </div>
    );
  },
);
Radio.displayName = "Radio";

export { Radio };
