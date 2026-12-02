import React, { useMemo } from "react";
import { Pressable as RNPressable } from "react-native";
import type {
  PressableProps as RNPressableProps,
  View,
  ViewStyle,
} from "react-native";
import { useDotMap, mergeStyles } from "./useDotMap";

export interface PressableProps extends Omit<RNPressableProps, "style"> {
  dot?: string;
  style?: RNPressableProps["style"];
}

type InteractiveHandlers = Pick<
  RNPressableProps,
  "onHoverIn" | "onHoverOut" | "onPressIn" | "onPressOut" | "onFocus" | "onBlur"
>;

const Pressable = React.forwardRef<View, PressableProps>(
  (
    {
      dot: dotProp,
      style,
      disabled,
      accessibilityState,
      onHoverIn,
      onHoverOut,
      onPressIn,
      onPressOut,
      onFocus,
      onBlur,
      ...props
    },
    ref,
  ) => {
    const { style: dotStyle, handlers } = useDotMap(dotProp ?? "", {
      disabled: disabled === true,
    });

    const computedStyle = useMemo<RNPressableProps["style"]>(() => {
      const baseStyle = dotStyle as unknown as ViewStyle;
      if (typeof style === "function") {
        return (state) => mergeStyles<ViewStyle>(baseStyle, style(state));
      }
      return mergeStyles<ViewStyle>(baseStyle, style);
    }, [dotStyle, style]);

    const composedHandlers = useMemo<InteractiveHandlers>(
      () => ({
        onHoverIn: (event) => {
          handlers.onHoverIn();
          onHoverIn?.(event);
        },
        onHoverOut: (event) => {
          handlers.onHoverOut();
          onHoverOut?.(event);
        },
        onPressIn: (event) => {
          handlers.onPressIn();
          onPressIn?.(event);
        },
        onPressOut: (event) => {
          handlers.onPressOut();
          onPressOut?.(event);
        },
        onFocus: (event) => {
          handlers.onFocus();
          onFocus?.(event);
        },
        onBlur: (event) => {
          handlers.onBlur();
          onBlur?.(event);
        },
      }),
      [handlers, onBlur, onFocus, onHoverIn, onHoverOut, onPressIn, onPressOut],
    );

    const mergedAccessibilityState = useMemo(
      () =>
        disabled === true
          ? { ...accessibilityState, disabled: true }
          : accessibilityState,
      [accessibilityState, disabled],
    );

    return (
      <RNPressable
        {...props}
        ref={ref}
        style={computedStyle}
        disabled={disabled}
        accessibilityState={mergedAccessibilityState}
        {...composedHandlers}
      />
    );
  },
);
Pressable.displayName = "Pressable";

export { Pressable };
