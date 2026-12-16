"use client";

import React from "react";
import { dotVariants, dot as dotFn } from "@hua-labs/dot";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { webRecipeStyle } from "./web-recipe-style";
import { callerClassName, joinWebClassNames } from "../lib/web-classname";
import { hasLayerRollback } from "./DotStyleContext";

const s = (input: string) => dotFn(input) as React.CSSProperties;

export const skeletonVariantStyles = dotVariants({
  base: "block",
  variants: {
    variant: {
      text: "rounded w-full h-4",
      circular: "rounded-full w-10 h-10",
      rounded: "rounded-lg w-full h-[200px]",
      rectangular: "rounded-none w-full h-[200px]",
    },
    animation: {
      pulse: "",
      wave: "",
      shimmer: "",
    },
  },
  defaultVariants: {
    variant: "text",
    animation: "pulse",
  },
});

/** Pulse animation style (uses CSS animation) */
const PULSE_STYLE: React.CSSProperties = {
  backgroundColor: "var(--color-muted)",
  animation:
    "var(--hua-skeleton-pulse, hua-ui-skeleton-pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite)",
};

/** Wave/shimmer gradient animation style */
const SHIMMER_STYLE: React.CSSProperties = {
  background:
    "linear-gradient(90deg, var(--color-muted) 0%, color-mix(in srgb, var(--color-muted-foreground) 20%, transparent) 50%, var(--color-muted) 100%)",
  backgroundSize: "200% 100%",
  animation:
    "var(--hua-skeleton-shimmer, hua-ui-skeleton-shimmer 1.5s ease-in-out infinite)",
};

// Keep defaults self-contained and media-aware before hydration. Explicit
// consumer animation styles still override defaults through the existing merge.
const SKELETON_MOTION_CSS = `
  @keyframes hua-ui-skeleton-pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.5; }
  }
  @keyframes hua-ui-skeleton-shimmer {
    0% { background-position: 200% 0; }
    100% { background-position: -200% 0; }
  }
  @media (prefers-reduced-motion: reduce) {
    [data-hua-skeleton] {
      --hua-skeleton-pulse: none;
      --hua-skeleton-shimmer: none;
    }
  }
`;

/**
 * Skeleton component props
 */
export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "text" | "circular" | "rectangular" | "rounded";
  width?: string | number;
  height?: string | number;
  animation?: "pulse" | "wave" | "shimmer";
  dot?: string;
  style?: React.CSSProperties;
}

/**
 * Skeleton component
 *
 * A skeleton component for displaying loading placeholders.
 *
 * @example
 * <Skeleton />
 * <Skeleton variant="circular" width={40} height={40} />
 * <Skeleton variant="rounded" width="100%" height={200} animation="wave" />
 */
// Only package-owned declarations enter the stylesheet. Dynamic dimensions,
// caller dot and style keep their original inline precedence.
type FrameProps = React.HTMLAttributes<HTMLDivElement> & { dot?: string };
function frame(
  defaults: React.CSSProperties,
  {
    dot,
    style,
    className,
    ...props
  }: FrameProps & { "data-hua-skeleton"?: string },
  ref: React.ForwardedRef<HTMLDivElement> = null,
) {
  const overrides = mergeStyles(resolveDot(dot), style);
  // Explicit clears must also remove the corresponding default.
  const inline =
    hasLayerRollback(style) ||
    style?.all != null ||
    Object.values(style ?? {}).some((value) => value == null || value === "");
  const recipe = inline ? null : webRecipeStyle("skeleton", defaults);
  return (
    <>
      {recipe?.resource}
      <div
        {...props}
        ref={ref}
        className={joinWebClassNames(recipe?.id, callerClassName(className))}
        style={inline ? mergeStyles(defaults, overrides) : overrides}
      />
    </>
  );
}

function Shape({
  variant = "text",
  animation = "pulse",
  size,
  attributes,
  forwardedRef,
}: {
  variant?: SkeletonProps["variant"];
  animation?: SkeletonProps["animation"];
  size?: React.CSSProperties;
  attributes?: FrameProps;
  forwardedRef?: React.ForwardedRef<HTMLDivElement>;
}) {
  const defaults = mergeStyles(
    skeletonVariantStyles({ variant, animation }) as React.CSSProperties,
    animation === "pulse" ? PULSE_STYLE : SHIMMER_STYLE,
    size,
  );
  return (
    <>
      <style href="hua-ui-skeleton-motion" precedence="hua-ui">
        {SKELETON_MOTION_CSS}
      </style>
      {frame(
        defaults,
        { ...attributes, "data-hua-skeleton": "" },
        forwardedRef,
      )}
    </>
  );
}

const Skeleton = React.forwardRef<HTMLDivElement, SkeletonProps>(
  ({ variant, animation, width, height, dot, style, ...props }, ref) => (
    <Shape
      variant={variant}
      animation={animation}
      forwardedRef={ref}
      attributes={{
        ...props,
        style: mergeStyles(
          width != null
            ? { width: typeof width === "number" ? width + "px" : width }
            : undefined,
          height != null
            ? { height: typeof height === "number" ? height + "px" : height }
            : undefined,
          resolveDot(dot),
          style,
        ),
      }}
    />
  ),
);
Skeleton.displayName = "Skeleton";

// Convenience components
export const SkeletonText = React.forwardRef<
  HTMLDivElement,
  Omit<SkeletonProps, "variant">
>(({ dot: dotProp, ...props }, ref) => (
  <Skeleton ref={ref} variant="text" dot={dotProp} {...props} />
));
SkeletonText.displayName = "SkeletonText";

export const SkeletonCircle = React.forwardRef<
  HTMLDivElement,
  Omit<SkeletonProps, "variant">
>(({ dot: dotProp, ...props }, ref) => (
  <Skeleton ref={ref} variant="circular" dot={dotProp} {...props} />
));
SkeletonCircle.displayName = "SkeletonCircle";

export const SkeletonRectangle = React.forwardRef<
  HTMLDivElement,
  Omit<SkeletonProps, "variant">
>(({ dot: dotProp, ...props }, ref) => (
  <Skeleton ref={ref} variant="rectangular" dot={dotProp} {...props} />
));
SkeletonRectangle.displayName = "SkeletonRectangle";

export const SkeletonRounded = React.forwardRef<
  HTMLDivElement,
  Omit<SkeletonProps, "variant">
>(({ dot: dotProp, ...props }, ref) => (
  <Skeleton ref={ref} variant="rounded" dot={dotProp} {...props} />
));
SkeletonRounded.displayName = "SkeletonRounded";

function Group({
  layout,
  children,
}: {
  layout: () => React.CSSProperties;
  children: React.ReactNode;
}) {
  return frame(layout(), { children });
}
// Resolve spacing at render time so a configured Dot scale still applies.
const cells = () => ({ display: "flex", ...resolveDot("gap-4") });
const row = () => ({ ...cells(), alignItems: "center" });
const column = () => ({
  display: "flex",
  flexDirection: "column" as const,
  ...resolveDot("gap-2"),
});
const stack = () => ({ ...cells(), flexDirection: "column" as const });
const growingColumn = () => ({ ...column(), flex: 1 });
// The composite designs use fixed text lines even when h-4 is customized.
function Line({
  width = "100%",
  height = "16px",
}: {
  width?: string;
  height?: string;
}) {
  return <Shape size={{ width, height }} />;
}
function Summary({
  diameter,
  profile = false,
}: {
  diameter: string;
  profile?: boolean;
}) {
  return (
    <>
      <Shape variant="circular" size={{ width: diameter, height: diameter }} />
      <Group layout={growingColumn}>
        <Line
          width={profile ? "50%" : "75%"}
          height={profile ? "20px" : "16px"}
        />
        <Line height="12px" width={profile ? "33.333%" : "50%"} />
      </Group>
    </>
  );
}
function composite(
  name: string,
  layout: () => React.CSSProperties,
  children: React.ReactNode,
) {
  const Component = React.forwardRef<HTMLDivElement, FrameProps>((props, ref) =>
    frame(layout(), { ...props, children }, ref),
  );
  Component.displayName = name;
  return Component;
}
export const SkeletonCard = composite(
  "SkeletonCard",
  () => ({ ...s("p-6"), ...stack() }),
  <>
    <Group layout={row}>
      <Summary diameter="48px" />
    </Group>
    <Shape variant="rounded" size={{ height: "128px" }} />
    <Group layout={column}>
      <Line />
      <Line width="83.333%" />
      <Line width="66.667%" />
    </Group>
  </>,
);
export const SkeletonAvatar = composite(
  "SkeletonAvatar",
  row,
  <Summary diameter="48px" />,
);
export const SkeletonImage = composite(
  "SkeletonImage",
  column,
  <>
    <Shape variant="rounded" size={{ height: "192px" }} />
    <Line width="50%" />
  </>,
);
export const SkeletonUserProfile = composite(
  "SkeletonUserProfile",
  stack,
  <>
    <Group layout={row}>
      <Summary diameter="64px" profile />
    </Group>
    <Group layout={column}>
      <Line />
      <Line width="83.333%" />
    </Group>
  </>,
);
export const SkeletonList = composite(
  "SkeletonList",
  stack,
  Array.from({ length: 3 }, (_, i) => (
    <Group key={i} layout={row}>
      <Summary diameter="40px" />
    </Group>
  )),
);
export const SkeletonTable = composite(
  "SkeletonTable",
  stack,
  Array.from({ length: 6 }, (_, i) => (
    <Group key={i} layout={cells}>
      {Array.from({ length: 4 }, (_, j) => (
        <Line key={j} width="25%" />
      ))}
    </Group>
  )),
);
export { Skeleton };
