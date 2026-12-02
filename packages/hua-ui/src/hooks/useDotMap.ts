"use client";

import { useState, useMemo, useRef } from "react";
import type { FocusEvent, KeyboardEvent, MouseEvent } from "react";
import { dotMap, dot as dotFn } from "@hua-labs/dot";
import type { DotStyleMap, StyleObject } from "@hua-labs/dot";
import { useDotEnv } from "./useDotEnv";
import { mergeWebStyles } from "../lib/merge-web-styles";

/**
 * useDotMap — dotMap() 기반 interactive style 관리 훅
 *
 * Web hover/focus/focus-visible/disabled 상태에 따라 inline style을 전환합니다.
 * active/focus-within bucket 선택은 아직 이 Web hook에서 추적하지 않습니다.
 * React Native는 별도 native entry의 hook을 사용합니다.
 * dark mode + responsive breakpoint 자동 감지.
 *
 * @example
 * const { style, handlers } = useDotMap(
 *   'bg-white hover:bg-gray-100 focus:ring-2 dark:bg-gray-900 md:p-8',
 *   { disabled: isDisabled }
 * );
 * <div style={style} {...handlers} />
 */
export function useDotMap(
  input: string,
  options?: { disabled?: boolean },
): {
  style: StyleObject;
  handlers: {
    onMouseEnter: () => void;
    onMouseLeave: () => void;
    onFocus: (event?: FocusEvent<HTMLElement>) => void;
    onBlur: () => void;
    onKeyDown: (event?: KeyboardEvent<HTMLElement>) => void;
    onMouseDown: (event?: MouseEvent<HTMLElement>) => void;
  };
} {
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isFocusVisible, setIsFocusVisible] = useState(false);
  const focusTarget = useRef<HTMLElement | null>(null);
  const env = useDotEnv(!!input);

  const styleMap = useMemo((): DotStyleMap => {
    if (!input) return { base: {} };
    return dotMap(input, env);
  }, [input, env]);

  const style = useMemo((): StyleObject => {
    const layers: StyleObject[] = [styleMap.base as StyleObject];

    if (options?.disabled) {
      if (styleMap.disabled) layers.push(styleMap.disabled as StyleObject);
    } else {
      if (isHovered && styleMap.hover) {
        layers.push(styleMap.hover as StyleObject);
      }
      if (isFocused) {
        if (styleMap.focus) {
          layers.push(styleMap.focus as StyleObject);
        }
        if (isFocusVisible && styleMap["focus-visible"]) {
          layers.push(styleMap["focus-visible"] as StyleObject);
        }
      }
    }

    return mergeWebStyles(...layers) as StyleObject;
  }, [styleMap, isHovered, isFocused, isFocusVisible, options?.disabled]);

  const handlers = useMemo(() => {
    const updateFocusVisible = (
      event?: KeyboardEvent<HTMLElement> | MouseEvent<HTMLElement>,
    ) => {
      const target = event?.currentTarget ?? focusTarget.current;
      setIsFocusVisible(
        !!target &&
          target === focusTarget.current &&
          target.matches(":focus-visible"),
      );
    };
    return {
      onMouseEnter: () => setIsHovered(true),
      onMouseLeave: () => setIsHovered(false),
      onFocus: (event?: FocusEvent<HTMLElement>) => {
        const ownFocus = !event || event.target === event.currentTarget;
        const target =
          event?.currentTarget ??
          (typeof document !== "undefined"
            ? (document.activeElement as HTMLElement | null)
            : null);
        focusTarget.current = ownFocus ? target : null;
        setIsFocused(ownFocus);
        setIsFocusVisible(ownFocus && !!target?.matches(":focus-visible"));
      },
      onBlur: () => {
        focusTarget.current = null;
        setIsFocused(false);
        setIsFocusVisible(false);
      },
      onKeyDown: updateFocusVisible,
      onMouseDown: updateFocusVisible,
    };
  }, []);

  return { style, handlers };
}

/**
 * Merge multiple style sources: variant base styles + dot prop + explicit style.
 * Later declarations override earlier ones. Supported physical padding/margin
 * expand to side properties so React can restore them after a layer changes.
 * Supported gap expands to row/column properties when an axis layer is present.
 * Opaque CSS is preserved; this is not a full CSS cascade implementation.
 */
export function mergeStyles(
  ...sources: (StyleObject | React.CSSProperties | undefined)[]
): React.CSSProperties {
  return mergeWebStyles(...sources);
}

/**
 * Resolve a dot utility string to a CSSProperties object.
 * Thin wrapper around dot() for React component usage.
 */
export function resolveDot(input?: string): React.CSSProperties {
  if (!input) return {};
  return dotFn(input) as React.CSSProperties;
}

export type { DotStyleMap, StyleObject };
