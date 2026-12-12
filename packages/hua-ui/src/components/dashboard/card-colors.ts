import type { Color } from "../../lib/types/common";

const accents: Record<Color, string> = {
  blue: "#2563eb",
  purple: "#9333ea",
  green: "#059669",
  orange: "#ea580c",
  red: "#dc2626",
  indigo: "#4f46e5",
  pink: "#db2777",
  gray: "#64748b",
  cyan: "#0891b2",
  primary: "var(--color-primary, #0891b2)",
};

export const surface = "var(--color-card, #fff)";
export const ink = "var(--color-card-foreground, #172033)";
export function cardColors(color: Color) {
  const accent = accents[color] ?? accents.blue;
  const mix = (amount: number, base = surface) =>
    `color-mix(in srgb, ${accent} ${amount}%, ${base})`;
  const from = mix(54, "#101827"),
    to = mix(30, "#101827");
  return {
    from,
    to,
    gradientBg: `linear-gradient(135deg, ${from}, ${to})`,
    defaultBorder: mix(38),
    defaultBg: mix(7),
    iconBg: mix(14),
    iconText: mix(30, ink),
    badgeBg: mix(12),
    badgeText: mix(25, ink),
  };
}
