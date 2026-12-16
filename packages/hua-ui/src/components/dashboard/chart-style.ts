import type { CSSProperties } from "react";
import { ink, surface } from "./card-colors";

export const chartFrame: CSSProperties = {
  minWidth: 0,
  boxSizing: "border-box",
  padding: "clamp(12px, 4%, 22px)",
  borderRadius: 8,
  backgroundColor: surface,
  color: ink,
  border: "1px solid var(--color-border, #dedee2)",
  fontVariantNumeric: "tabular-nums",
};
export const chartTitle: CSSProperties = {
  margin: "0 0 16px",
  fontSize: "1rem",
  lineHeight: 1.4,
  fontWeight: 600,
  overflowWrap: "anywhere",
};
export const chartMuted = "var(--color-muted-foreground, #52525b)";
export const chartTone = (weight: number) =>
  `color-mix(in srgb, ${ink} ${weight}%, ${surface})`;

export const barWidthLimit = (width: number | undefined, fallback: number) =>
  width !== undefined && Number.isFinite(width) && width > 0 ? width : fallback;
