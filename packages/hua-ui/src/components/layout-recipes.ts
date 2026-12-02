import layoutMetrics from "./layout-metrics.json";
import { GRID_LAYOUT_POLICY } from "./grid-layout-policy";

export const stackRecipe = Object.freeze({
  base: "",
  variants: {
    direction: {
      vertical: "flex flex-col",
      horizontal: "flex flex-row",
    },
    align: {
      start: "items-start",
      center: "items-center",
      end: "items-end",
      stretch: "items-stretch",
    },
    justify: {
      start: "justify-start",
      center: "justify-center",
      end: "justify-end",
      between: "justify-between",
      around: "justify-around",
      evenly: "justify-evenly",
    },
  },
  defaultVariants: Object.freeze({
    direction: "vertical",
    align: "start",
    justify: "start",
  } as const),
} as const);

function rem(value: number) {
  return value === 0 ? "0px" : `${value}rem`;
}

export const stackDefaultSpacing = "md";

export const stackSpacing = Object.fromEntries(
  Object.entries(layoutMetrics.stack.variants).map(
    ([name, { itemSpacing }]) => [name, rem(itemSpacing)],
  ),
);

function paddingDot(variant: keyof typeof layoutMetrics.container.variants) {
  const padding = layoutMetrics.container.variants[variant];
  return `pt-${padding.paddingTop} pr-${padding.paddingRight} pb-${padding.paddingBottom} pl-${padding.paddingLeft}`;
}

export const containerRecipe = Object.freeze({
  base: "w-full",
  variants: {
    size: {
      sm: "max-w-2xl",
      md: "max-w-4xl",
      lg: "max-w-6xl",
      xl: "max-w-7xl",
      full: "max-w-full",
    },
    padding: {
      none: "",
      sm: paddingDot("sm"),
      md: paddingDot("md"),
      lg: paddingDot("lg"),
      xl: paddingDot("xl"),
    },
  },
  defaultVariants: Object.freeze({ size: "lg", padding: "md" } as const),
} as const);

export const gridRecipe = Object.freeze({
  base: "grid",
  variants: {
    gap: {
      none: "gap-0",
      sm: "gap-4",
      md: "gap-6",
      lg: "gap-8",
      xl: "gap-12",
    },
  },
  defaultVariants: Object.freeze({ gap: "md" } as const),
} as const);

export const gridAxisGaps = Object.fromEntries(
  Object.entries(GRID_LAYOUT_POLICY.gapRem).map(([name, value]) => [
    name,
    rem(value),
  ]),
);
