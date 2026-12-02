import { useState, useEffect } from "react";
import type { ReducedMotionReturn } from "../types";

/**
 * useReducedMotion - 모션 감소 설정 감지 훅
 * Reduced motion preference detection hook
 *
 * @description
 * 사용자의 prefers-reduced-motion 설정을 감지.
 * 접근성을 위해 모션을 줄이거나 비활성화할 때 사용.
 * Detects user's prefers-reduced-motion setting.
 * Used to reduce or disable motion for accessibility.
 *
 * @returns {boolean} 모션 감소 선호 여부 / Whether reduced motion is preferred
 *
 * @example
 * ```tsx
 * const prefersReducedMotion = useReducedMotion()
 *
 * return (
 *   <motion.div
 *     animate={prefersReducedMotion ? {} : { scale: [1, 1.1, 1] }}
 *     transition={{ duration: prefersReducedMotion ? 0 : 0.3 }}
 *   >
 *     Accessible Motion
 *   </motion.div>
 * )
 * ```
 */
export function useReducedMotion(): boolean {
  return useReducedMotionPreference() ?? false;
}

/** Internal preference snapshot. Undefined until the client checks the media query. */
export function useReducedMotionPreference(): boolean | undefined {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>();

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (typeof window.matchMedia !== "function") {
      setPrefersReducedMotion(false);
      return;
    }

    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handleChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };

    setPrefersReducedMotion(mediaQuery.matches);
    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", handleChange);
      return () => mediaQuery.removeEventListener("change", handleChange);
    }
    mediaQuery.addListener?.(handleChange);
    return () => mediaQuery.removeListener?.(handleChange);
  }, []);

  return prefersReducedMotion;
}

/**
 * useReducedMotionObject - 객체 형태 반환 (backwards compat)
 * Returns `{ prefersReducedMotion: boolean }` for backwards compatibility.
 *
 * @deprecated Use `useReducedMotion()` which returns `boolean` directly.
 *
 * @example
 * ```tsx
 * const { prefersReducedMotion } = useReducedMotionObject()
 * ```
 */
export function useReducedMotionObject(): ReducedMotionReturn {
  const prefersReducedMotion = useReducedMotion();
  return { prefersReducedMotion };
}
