import { useEffect, useMemo, useState } from "react";
import { dot, dotMap } from "@hua-labs/dot/native";
import type { DotStyleMap, RNStyleObject } from "@hua-labs/dot/native";
import type { StyleProp } from "react-native";

/**
 * Resolve a dot utility string to an RN style object.
 */
export function resolveDot(input?: string): ReturnType<typeof dot> {
  if (!input) return {};
  return dot(input);
}

/**
 * Merge multiple RN style sources. Later sources override earlier ones.
 */
export function mergeStyles<T>(...sources: StyleProp<T>[]): StyleProp<T> {
  return sources;
}

/**
 * useDotMap — RN용 interactive style 관리 훅
 *
 * hover/focus/active/disabled 상태에 따라 RN style을 자동 전환.
 * Pressable의 onHoverIn/onPressIn 등 RN 이벤트 핸들러를 반환.
 *
 * @example
 * const { style, handlers } = useDotMap(
 *   'bg-white hover:bg-gray-100 active:bg-gray-200',
 *   { disabled: isDisabled }
 * );
 * <Pressable style={style} {...handlers} />
 */
export function useDotMap(
  input: string,
  options?: { disabled?: boolean },
): {
  style: ReturnType<typeof dot>;
  handlers: {
    onHoverIn: () => void;
    onHoverOut: () => void;
    onPressIn: () => void;
    onPressOut: () => void;
    onFocus: () => void;
    onBlur: () => void;
  };
} {
  const [isHovered, setIsHovered] = useState(false);
  const [isPressed, setIsPressed] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!options?.disabled) return;
    setIsHovered(false);
    setIsPressed(false);
    setIsFocused(false);
  }, [options?.disabled]);

  const styleMap = useMemo((): ReturnType<typeof dotMap> => {
    if (!input) return { base: {} };
    return dotMap(input);
  }, [input]);

  const style = useMemo((): ReturnType<typeof dot> => {
    const result = { ...styleMap.base };

    if (options?.disabled && styleMap.disabled) {
      Object.assign(result, styleMap.disabled);
    } else {
      if (isPressed && styleMap.active) {
        Object.assign(result, styleMap.active);
      }
      if (isHovered && styleMap.hover) {
        Object.assign(result, styleMap.hover);
      }
      if (isFocused) {
        if (styleMap["focus-visible"]) {
          Object.assign(result, styleMap["focus-visible"]);
        } else if (styleMap.focus) {
          Object.assign(result, styleMap.focus);
        }
      }
    }

    return result;
  }, [styleMap, isHovered, isPressed, isFocused, options?.disabled]);

  const handlers = useMemo(
    () => ({
      onHoverIn: () => {
        if (!options?.disabled) setIsHovered(true);
      },
      onHoverOut: () => setIsHovered(false),
      onPressIn: () => {
        if (!options?.disabled) setIsPressed(true);
      },
      onPressOut: () => setIsPressed(false),
      onFocus: () => {
        if (!options?.disabled) setIsFocused(true);
      },
      onBlur: () => setIsFocused(false),
    }),
    [options?.disabled],
  );

  return { style, handlers };
}

export type { DotStyleMap, RNStyleObject };
