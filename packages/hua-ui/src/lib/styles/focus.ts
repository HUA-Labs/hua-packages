/**
 * Shared focus ring utilities for HUA-UI components
 *
 * Focus ring types by component category:
 * - button: Single 1px ring (Button, Toggle)
 * - form: Thin color-mix ring + borderColor (Input, Select, Textarea)
 * - control: Simple ring (Checkbox, Switch, Badge)
 */

import type { CSSProperties } from "react";

// ── Button-style focus (single 1px ring) ────────────────────────────────

export const FOCUS_RING_OFFSET: CSSProperties = {
  outline: "none",
  boxShadow: "0 0 0 1px var(--color-ring)",
};

export const FOCUS_RING_THIN: CSSProperties = {
  outline: "none",
  boxShadow: "0 0 0 1px var(--color-ring)",
};

export const FOCUS_RING_DESTRUCTIVE: CSSProperties = {
  outline: "none",
  boxShadow: "0 0 0 1px var(--color-destructive)",
};

/**
 * Get focus ring for a Button/Toggle variant.
 */
export function getButtonFocusRing(variant: string): CSSProperties {
  if (variant === "destructive") return FOCUS_RING_DESTRUCTIVE;
  if (variant === "outline" || variant === "ghost" || variant === "link")
    return FOCUS_RING_THIN;
  return FOCUS_RING_OFFSET;
}

// ── Control-style focus ────────────────────────────────────────────────────

/** Checkbox: one compact focus ring */
export const FOCUS_RING_CONTROL_SOFT: CSSProperties = {
  outline: "none",
  boxShadow: "0 0 0 1px var(--color-ring)",
};

/** Switch, Badge: one compact focus ring */
export const FOCUS_RING_CONTROL: CSSProperties = {
  outline: "none",
  boxShadow: "0 0 0 1px var(--color-ring)",
};

// ── Form-style focus (Input, Select, Textarea) ────────────────────────────

/** Base form focus — used by default/outline variants */
export const FORM_FOCUS_BASE: CSSProperties = {
  outline: "none",
  boxShadow: "0 0 0 1px color-mix(in srgb, var(--color-ring) 50%, transparent)",
  borderColor: "var(--color-ring)",
};

/** Form error focus */
export const FORM_FOCUS_ERROR: CSSProperties = {
  outline: "none",
  boxShadow: "0 0 0 1px var(--color-destructive)",
  borderColor: "var(--color-destructive)",
};

/** Form success focus */
export const FORM_FOCUS_SUCCESS: CSSProperties = {
  outline: "none",
  boxShadow: "0 0 0 1px var(--color-success)",
  borderColor: "var(--color-success)",
};

/** Form error border (non-focus) */
export const FORM_BORDER_ERROR: CSSProperties = {
  borderColor: "var(--color-destructive)",
};

/** Form success border (non-focus) */
export const FORM_BORDER_SUCCESS: CSSProperties = {
  borderColor: "var(--color-success)",
};

/** Form disabled style — re-exported from disabled.ts for backward compat */
export { DISABLED_INPUT as FORM_DISABLED } from "./disabled";

// ── Radio focus shadow map ─────────────────────────────────────────────────

export const RADIO_FOCUS_SHADOW: Record<string, string> = {
  default: "0 0 0 1px var(--color-ring)",
  outline: "0 0 0 1px var(--color-ring)",
  filled: "0 0 0 1px var(--color-ring)",
  glass: "0 0 0 1px color-mix(in srgb, var(--color-ring) 50%, transparent)",
  error: "0 0 0 1px var(--color-destructive)",
  success: "0 0 0 1px var(--color-success)",
};
