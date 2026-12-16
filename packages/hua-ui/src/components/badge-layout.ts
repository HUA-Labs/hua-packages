import type { CSSProperties } from "react";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";

// Inline badges also appear inside headings where a div would be invalid.
export const badgeLayout = "inline-flex items-center";
export const statusBadgeStyle = {
  fontSize: "0.75rem",
  fontWeight: 500,
  borderRadius: "9999px",
} as const;

// Keep caller precedence identical for span badges and the default div renderer.
export function composeBadgeStyle(
  base: CSSProperties | (CSSProperties | undefined)[],
  dot?: string,
  style?: CSSProperties,
) {
  return mergeStyles(
    ...(Array.isArray(base) ? base : [base]),
    resolveDot(dot),
    style,
  );
}
