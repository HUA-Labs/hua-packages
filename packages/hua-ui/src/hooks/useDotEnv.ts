"use client";

import { useState, useEffect, useMemo } from "react";
import { useBreakpoint } from "./useBreakpoint";
import type { DotOptions } from "@hua-labs/dot";

/**
 * Detect dark mode by observing `document.documentElement.classList`.
 * Works with any theme provider (ThemeProvider, next-themes, manual toggle).
 */
function useIsDark(enabled: boolean): boolean {
  // Match the server snapshot even when a theme script has already set .dark.
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    const el = document.documentElement;
    const sync = () => setIsDark(el.classList.contains("dark"));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(el, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, [enabled]);

  return isDark;
}

/**
 * useDotEnv — dot()에 전달할 환경 옵션 (breakpoint + dark) 반환
 *
 * Box/Text/Pressable 내부에서 사용하여 responsive/dark 자동 적용.
 *
 * @example
 * const env = useDotEnv()
 * // Non-responsive tokens in dot(), responsive/dark in className:
 * const styles = dot('p-4', env)
 * // className="md:p-8 dark:bg-gray-900"
 */
export function useDotEnv(enabled = true): DotOptions {
  const breakpoint = useBreakpoint(enabled);
  const isDark = useIsDark(enabled);
  return useMemo(() => ({ dark: isDark, breakpoint }), [isDark, breakpoint]);
}
