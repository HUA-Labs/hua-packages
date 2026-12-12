import type React from "react";

/** dot 토큰 조합 (falsy 자동 필터) */
export function buildDot(
  ...parts: (string | false | undefined | null)[]
): string {
  return parts.filter(Boolean).join(" ");
}

export const justifyDot: Record<string, string> = {
  start: "justify-start",
  center: "justify-center",
  end: "justify-end",
  between: "justify-between",
};
export const alignDot: Record<string, string> = {
  start: "items-start",
  center: "items-center",
  end: "items-end",
  stretch: "items-stretch",
};
export const textAlignDot = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
  inherit: "",
};

export type TextAlign = keyof typeof textAlignDot;

/** 임의값 style props → CSSProperties */
export function buildCustomStyle(
  base: React.CSSProperties | undefined,
  overrides: {
    backgroundColor?: string;
    padding?: string | number;
    margin?: string | number;
    borderRadius?: string | number;
    border?: string;
  },
): React.CSSProperties | undefined {
  const s: React.CSSProperties = {
    ...base,
    ...(overrides.backgroundColor && {
      backgroundColor: overrides.backgroundColor,
    }),
    ...(overrides.padding !== undefined && {
      padding:
        typeof overrides.padding === "number"
          ? `${overrides.padding}px`
          : overrides.padding,
    }),
    ...(overrides.margin !== undefined && {
      margin:
        typeof overrides.margin === "number"
          ? `${overrides.margin}px`
          : overrides.margin,
    }),
    ...(overrides.borderRadius !== undefined && {
      borderRadius:
        typeof overrides.borderRadius === "number"
          ? `${overrides.borderRadius}px`
          : overrides.borderRadius,
    }),
    ...(overrides.border && { border: overrides.border }),
  };
  return Object.keys(s).length > 0 ? s : undefined;
}

/** 타이포그래피 style props */
export interface TypographyStyleProps {
  fontSize?: string;
  lineHeight?: string;
  fontWeight?: string;
  letterSpacing?: string;
}

export function buildTypoStyle(
  base: React.CSSProperties | undefined,
  t: TypographyStyleProps,
): React.CSSProperties | undefined {
  const extra: React.CSSProperties = {};
  if (t.fontSize) extra.fontSize = t.fontSize;
  if (t.lineHeight) extra.lineHeight = t.lineHeight;
  if (t.fontWeight) extra.fontWeight = t.fontWeight;
  if (t.letterSpacing) extra.letterSpacing = t.letterSpacing;
  if (Object.keys(extra).length === 0) return base;
  return base ? { ...base, ...extra } : extra;
}
