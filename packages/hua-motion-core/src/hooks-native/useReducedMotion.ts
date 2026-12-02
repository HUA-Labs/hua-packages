import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

export interface NativeReducedMotionState {
  prefersReducedMotion: boolean;
  isReady: boolean;
}

type ReduceMotionSubscription = {
  remove?: () => void;
};

/**
 * React Native reduced-motion bridge backed by AccessibilityInfo.
 *
 * The hook defaults to false until the async native value resolves, then keeps
 * listening for reduceMotionChanged updates.
 */
export function useReducedMotionState(): NativeReducedMotionState {
  const [state, setState] = useState<NativeReducedMotionState>({
    prefersReducedMotion: false,
    isReady: false,
  });

  useEffect(() => {
    let mounted = true;
    let receivedChange = false;

    const handleChange = (prefersReducedMotion: boolean) => {
      if (!mounted) return;
      receivedChange = true;
      setState({ prefersReducedMotion, isReady: true });
    };

    const subscription = AccessibilityInfo.addEventListener?.(
      "reduceMotionChanged",
      handleChange,
    ) as ReduceMotionSubscription | undefined;

    AccessibilityInfo.isReduceMotionEnabled()
      .then((prefersReducedMotion) => {
        // An event received after subscribing is newer than the initial snapshot.
        if (!mounted || receivedChange) return;
        setState({ prefersReducedMotion, isReady: true });
      })
      .catch(() => {
        if (!mounted) return;
        setState((current) => ({ ...current, isReady: true }));
      });

    return () => {
      mounted = false;
      subscription?.remove?.();
    };
  }, []);

  return state;
}

export function useReducedMotion(): boolean {
  return useReducedMotionState().prefersReducedMotion;
}
