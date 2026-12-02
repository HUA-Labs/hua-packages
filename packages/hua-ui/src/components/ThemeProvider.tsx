"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

type Theme = "light" | "dark" | "system";

function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark" || value === "system";
}

/**
 * ThemeProvider 컴포넌트의 props / ThemeProvider component props
 * @typedef {Object} ThemeProviderProps
 * @property {React.ReactNode} children - 자식 컴포넌트 / Child components
 * @property {"light" | "dark" | "system"} [defaultTheme="light"] - 기본 테마 / Default theme
 * @property {string} [storageKey="hua-ui-theme"] - localStorage 키 / localStorage key
 * @property {boolean} [enableSystem=true] - 시스템 테마 감지 활성화 / Enable system theme detection
 * @property {boolean} [enableTransition=true] - 테마 전환 애니메이션 활성화 / Enable theme transition animation
 */
export interface ThemeProviderProps {
  children: React.ReactNode;
  defaultTheme?: Theme;
  storageKey?: string;
  enableSystem?: boolean;
  enableTransition?: boolean;
}

/**
 * ThemeProvider의 상태 타입 / ThemeProvider state type
 * @typedef {Object} ThemeProviderState
 * @property {"light" | "dark" | "system"} theme - 현재 테마 / Current theme
 * @property {(theme: "light" | "dark" | "system") => void} setTheme - 테마 설정 함수 / Theme setter function
 * @property {"light" | "dark"} resolvedTheme - 실제 적용된 테마 (system일 경우 시스템 테마) / Actually applied theme (system theme when system is selected)
 * @property {() => void} toggleTheme - 테마 토글 함수 / Theme toggle function
 */
export interface ThemeProviderState {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  resolvedTheme: "light" | "dark";
  toggleTheme: () => void;
}

const initialState: ThemeProviderState = {
  theme: "system",
  setTheme: () => null,
  resolvedTheme: "light",
  toggleTheme: () => null,
};

const ThemeProviderContext = createContext<ThemeProviderState>(initialState);

/**
 * ThemeProvider 컴포넌트 / ThemeProvider component
 *
 * 테마 관리를 위한 Context Provider 컴포넌트입니다.
 * localStorage에 테마를 저장하고, 시스템 테마를 감지할 수 있습니다.
 * useTheme 훅을 통해 테마 상태에 접근할 수 있습니다.
 *
 * Context Provider component for theme management.
 * Saves theme to localStorage and can detect system theme.
 * Access theme state through useTheme hook.
 *
 * @component
 * @example
 * // 기본 사용 / Basic usage
 * <ThemeProvider>
 *   <App />
 * </ThemeProvider>
 *
 * @example
 * // 커스텀 설정 / Custom settings
 * <ThemeProvider
 *   defaultTheme="dark"
 *   storageKey="my-app-theme"
 *   enableSystem={true}
 *   enableTransition={true}
 * >
 *   <App />
 * </ThemeProvider>
 *
 * @param {ThemeProviderProps} props - ThemeProvider 컴포넌트의 props / ThemeProvider component props
 * @returns {JSX.Element} ThemeProvider 컴포넌트 / ThemeProvider component
 */
export function ThemeProvider({
  children,
  defaultTheme = "light",
  storageKey = "hua-ui-theme",
  enableSystem = true,
  enableTransition = true,
  ...props
}: ThemeProviderProps): React.ReactElement {
  const [theme, setTheme] = useState<Theme>(defaultTheme);
  const [systemTheme, setSystemTheme] = useState<"light" | "dark">("light");
  const resolvedTheme =
    theme === "system" ? (enableSystem ? systemTheme : "light") : theme;

  useEffect(() => {
    try {
      const savedTheme = window.localStorage.getItem(storageKey);
      if (isTheme(savedTheme)) setTheme(savedTheme);
    } catch {
      // Storage is optional; denied persistence must not remove the UI.
    }
  }, [storageKey]);

  useEffect(() => {
    const root = window.document.documentElement;

    const mediaQuery =
      theme === "system" &&
      enableSystem &&
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: dark)")
        : undefined;
    const apply = () => {
      const next: "light" | "dark" =
        theme === "dark" || (theme === "system" && mediaQuery?.matches)
          ? "dark"
          : "light";
      root.classList.remove("light", "dark");
      root.classList.add(next);
      if (theme === "system") setSystemTheme(next);
    };
    apply();
    mediaQuery?.addEventListener("change", apply);
    return () => mediaQuery?.removeEventListener("change", apply);
  }, [theme, enableSystem]);

  useEffect(() => {
    if (!enableTransition) return;
    const classes = document.documentElement.classList;
    const owned = ["transition-colors", "duration-300"].filter(
      (name) => !classes.contains(name),
    );
    classes.add(...owned);
    return () => classes.remove(...owned);
  }, [enableTransition]);

  const selectTheme = (next: Theme) => {
    if (!isTheme(next)) return;
    setTheme(next);
    try {
      window.localStorage.setItem(storageKey, next);
    } catch {
      // Keep the explicit in-memory selection when persistence is unavailable.
    }
  };

  const value = {
    theme,
    setTheme: selectTheme,
    resolvedTheme,
    toggleTheme: () =>
      selectTheme(resolvedTheme === "light" ? "dark" : "light"),
  };

  return (
    <ThemeProviderContext.Provider {...props} value={value}>
      {children}
    </ThemeProviderContext.Provider>
  );
}

/**
 * useTheme 훅 / useTheme hook
 *
 * ThemeProvider의 테마 상태에 접근하는 훅입니다.
 * Provider 밖에서는 호환성을 위해 기본 상태와 no-op 제어를 반환합니다.
 *
 * Hook to access ThemeProvider's theme state.
 * Outside a provider, returns the compatibility fallback with no-op controls.
 *
 * @example
 * const { theme, setTheme, resolvedTheme, toggleTheme } = useTheme()
 *
 * @returns {ThemeProviderState} 테마 상태와 함수들 / Theme state and functions
 */
export const useTheme = () => {
  const context = useContext(ThemeProviderContext);

  return context;
};
