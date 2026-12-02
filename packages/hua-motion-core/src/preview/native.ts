import { useEffect, useRef, useState } from "react";
import { Animated } from "react-native";
import { useReducedMotionState } from "../hooks-native/useReducedMotion";
import { validateAppMotionRecipe } from "./contract";
export { useAppMotionList } from "./list";

export function useAppMotionRecipe(input: unknown, batchIndex = 0) {
  const result = validateAppMotionRecipe(input, "native");
  const {
    intent,
    durationMs = 0,
    staggerDelayMs = 0,
    pressedScale = 1,
    disabled,
  } = result.ok ? result.plan : {};
  const [value] = useState(() => new Animated.Value(1));
  const active = useRef<Animated.CompositeAnimation | undefined>(undefined);
  const { isReady, prefersReducedMotion } = useReducedMotionState();
  const enabled = !!intent && !disabled && isReady && !prefersReducedMotion;
  // Restoring normal motion must not replay an entrance already presented in reduced mode.
  const presented = useRef(false);
  useEffect(() => {
    active.current?.stop();
    value.setValue(1);
    if (isReady && (!enabled || intent === "scale")) presented.current = true;
    if (enabled && intent !== "scale" && !presented.current) {
      presented.current = true;
      if (durationMs > 0) {
        value.setValue(0);
        active.current = Animated.timing(value, {
          toValue: 1,
          duration: durationMs,
          delay:
            intent === "stagger" ? Math.max(0, batchIndex) * staggerDelayMs : 0,
          useNativeDriver: true,
        });
        active.current.start();
      }
    }
    return () => {
      active.current?.stop();
      active.current = undefined;
    };
  }, [isReady, enabled, intent, durationMs, staggerDelayMs, batchIndex, value]);
  const scale = (down: boolean) => {
    if (intent !== "scale" || !enabled) return;
    active.current?.stop();
    const toValue = down ? pressedScale : 1;
    if (!durationMs) {
      value.setValue(toValue);
      return;
    }
    active.current = Animated.timing(value, {
      toValue,
      duration: durationMs,
      useNativeDriver: true,
    });
    active.current.start();
  };
  return {
    style:
      intent === "scale"
        ? { transform: [{ scale: enabled ? value : 1 }] }
        : intent
          ? { opacity: enabled ? value : 1 }
          : {},
    pressHandlers: {
      onPressIn: () => scale(true),
      onPressOut: () => scale(false),
    },
    issues: result.ok ? [] : result.issues,
  };
}
