"use client";

import { useControlFocus } from "./useControlFocus";
import React, { useState, useMemo } from "react";
import { mergeStyles } from "../hooks/useDotMap";
import { composeRefs } from "../lib/Slot";
import { useInlineWebDotStyle } from "./useToggleWebStyle";

/**
 * EmotionButton 컴포넌트의 props / EmotionButton component props
 * @typedef {Object} EmotionButtonProps
 * @property {string} emotion - 감정 이모지 또는 텍스트 / Emotion emoji or text
 * @property {boolean} [isSelected=false] - 선택 상태 / Selected state
 * @property {"sm" | "md" | "lg"} [size="md"] - 버튼 크기 / Button size
 * @extends {React.ButtonHTMLAttributes<HTMLButtonElement>}
 */
export interface EmotionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  emotion: string;
  isSelected?: boolean;
  size?: "sm" | "md" | "lg";
  dot?: string;
  style?: React.CSSProperties;
}

/**
 * EmotionButton 컴포넌트 / EmotionButton component
 *
 * 감정을 선택하는 버튼 컴포넌트입니다.
 * 이모지나 텍스트로 감정을 표시하며, 선택 상태를 지원합니다.
 *
 * Button component for selecting emotions.
 * Displays emotion as emoji or text and supports selected state.
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * <EmotionButton emotion="😊" />
 *
 * @example
 * // 선택 상태 / Selected state
 * <EmotionButton
 *   emotion="😊"
 *   isSelected
 *   size="lg"
 * />
 *
 * @param {EmotionButtonProps} props - EmotionButton 컴포넌트의 props / EmotionButton component props
 * @param {React.Ref<HTMLButtonElement>} ref - button 요소 ref / button element ref
 * @returns {JSX.Element} EmotionButton 컴포넌트 / EmotionButton component
 */
const EmotionButton = React.forwardRef<HTMLButtonElement, EmotionButtonProps>(
  (
    {
      dot: dotProp,
      className,
      style,
      emotion,
      children,
      isSelected = false,
      disabled,
      size = "md",
      type = "button",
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

    const sizeStyles: Record<string, React.CSSProperties> = {
      sm: { width: "2rem", height: "2rem", fontSize: "0.875rem" },
      md: { width: "3rem", height: "3rem", fontSize: "1.125rem" },
      lg: { width: "4rem", height: "4rem", fontSize: "1.25rem" },
    };

    const baseStyle = useMemo(() => {
      const base: React.CSSProperties = {
        borderRadius: "9999px",
        borderWidth: "2px",
        borderStyle: "solid",
        transition: "all 200ms ease",
        outline: "none",
        cursor: "pointer",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
      };

      const selectedStyles: React.CSSProperties = isSelected
        ? {
            borderColor: "rgb(99 102 241)",
            backgroundColor: "rgb(238 242 255)",
          }
        : {
            borderColor: "var(--color-border, rgb(209 213 219))",
            backgroundColor: "var(--color-background, rgb(255 255 255))",
          };

      const hoverStyle: React.CSSProperties = isHovered
        ? { transform: "scale(1.05)" }
        : {};

      const focusStyle: React.CSSProperties = isFocused
        ? { boxShadow: "0 0 0 1px var(--color-ring, rgb(99 102 241))" }
        : {};

      return mergeStyles(
        base,
        sizeStyles[size],
        selectedStyles,
        hoverStyle,
        focusStyle,
      );
    }, [isSelected, isHovered, isFocused, size]);
    const host = useInlineWebDotStyle<HTMLButtonElement>(
      [baseStyle],
      dotProp,
      className,
      style,
    );
    const hostRef = useMemo(
      () => composeRefs(ref, host.props.ref),
      [ref, host.props.ref],
    );

    return (
      <button
        {...host.props}
        ref={hostRef}
        type={type}
        aria-pressed={isSelected}
        disabled={disabled}
        data-dot-disabled={host.hasDotRules && disabled ? "" : undefined}
        onMouseEnter={(e) => {
          setIsHovered(true);
          onMouseEnter?.(e);
        }}
        onMouseLeave={(e) => {
          setIsHovered(false);
          onMouseLeave?.(e);
        }}
        onFocus={(e) => {
          focus.enter(e);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          focus.leave();
          onBlur?.(e);
        }}
        {...props}
      >
        {host.resources}
        {children ?? emotion}
      </button>
    );
  },
);
EmotionButton.displayName = "EmotionButton";

export { EmotionButton };
