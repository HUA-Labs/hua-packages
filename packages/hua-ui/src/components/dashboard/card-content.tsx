import type { CSSProperties, ReactNode } from "react";
import { cardColors, ink } from "./card-colors";
import { webRecipeStyle } from "../web-recipe-style";

const trendRow = webRecipeStyle("dashboard-trend-row", {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "baseline",
  gap: "0.25rem",
  marginTop: "0.75rem",
  fontSize: "0.75rem",
});

export const cardBounds: CSSProperties = {
  minWidth: 0,
  boxSizing: "border-box",
  overflowWrap: "anywhere",
};

export const secondaryInk = `color-mix(in srgb, ${ink} 85%, var(--color-card, #fff))`;

export function CardValue({
  as: Tag = "div",
  children,
  style,
}: {
  as?: "div" | "h3" | "span";
  children: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <Tag
      style={{
        ...cardBounds,
        margin: 0,
        fontSize: "1.5rem",
        fontWeight: 700,
        lineHeight: 1.25,
        fontVariantNumeric: "tabular-nums",
        ...style,
      }}
    >
      {children}
    </Tag>
  );
}

export function formatCardValue(value: string | number) {
  return typeof value === "number" ? value.toLocaleString() : value;
}

export function CardPlaceholder({
  height = "2.5rem",
  style,
}: {
  height?: CSSProperties["height"];
  style?: CSSProperties;
}) {
  return (
    <div
      aria-hidden="true"
      style={{
        height,
        maxWidth: "100%",
        borderRadius: "0.25rem",
        backgroundColor: "var(--color-muted, #e5e7eb)",
        ...style,
      }}
    />
  );
}

export function trendInk(up: boolean) {
  return cardColors(up ? "green" : "red").iconText;
}

export function CardTrend({
  trend,
  gradient,
  stat = false,
}: {
  trend: { value: number; positive?: boolean; label: string };
  gradient: boolean;
  stat?: boolean;
}) {
  const up = trend.positive !== false;
  const foreground = gradient ? "white" : trendInk(up);
  const caption = gradient ? "white" : secondaryInk;
  return (
    <>
      {trendRow.resource}
      <div className={trendRow.id}>
        <span
          style={{
            fontWeight: 500,
            color: stat
              ? `var(--stat-card-trend-${up ? "pos" : "neg"}, ${foreground})`
              : foreground,
          }}
        >
          {up ? "↑" : "↓"} {Math.abs(trend.value)}%
        </span>
        <span
          style={{
            color:
              stat && !gradient
                ? `var(--stat-card-trend-muted, ${caption})`
                : caption,
          }}
        >
          {trend.label}
        </span>
      </div>
    </>
  );
}

export function CardReading({
  loading,
  value,
  as,
  style,
  placeholderColor,
}: {
  loading: boolean;
  value: string | number;
  as?: "h3" | "div";
  style: CSSProperties;
  placeholderColor?: string;
}) {
  return loading ? (
    <CardPlaceholder
      style={{
        marginBottom: "0.5rem",
        ...(placeholderColor && { backgroundColor: placeholderColor }),
      }}
    />
  ) : (
    <CardValue as={as} style={style}>
      {formatCardValue(value)}
    </CardValue>
  );
}
