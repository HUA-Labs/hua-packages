/** Theme-owned Web elevation with usable defaults when the optional sheet is absent. */
export const ELEVATION_SHADOWS = {
  none: "none",
  sm: "var(--hua-elevation-shadow-sm, 0 1px 3px rgb(15 23 42 / 0.1), 0 1px 2px rgb(15 23 42 / 0.06))",
  md: "var(--hua-elevation-shadow-md, 0 4px 12px -2px rgb(15 23 42 / 0.14), 0 2px 4px -1px rgb(15 23 42 / 0.08))",
  lg: "var(--hua-elevation-shadow-lg, 0 12px 32px -6px rgb(15 23 42 / 0.2), 0 4px 10px -3px rgb(15 23 42 / 0.1))",
  xl: "var(--hua-elevation-shadow-xl, 0 24px 56px -12px rgb(15 23 42 / 0.26), 0 8px 20px -6px rgb(15 23 42 / 0.14))",
  "2xl":
    "var(--hua-elevation-shadow-2xl, 0 32px 80px -16px rgb(15 23 42 / 0.32), 0 12px 28px -8px rgb(15 23 42 / 0.18))",
} as const;
