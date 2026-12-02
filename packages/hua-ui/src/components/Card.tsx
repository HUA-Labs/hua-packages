"use client";

import React, { useState, useMemo } from "react";
import { dotVariants, dot as dotFn } from "@hua-labs/dot";
import { dotClass } from "@hua-labs/dot/class";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { ELEVATION_SHADOWS } from "../lib/styles/elevation";
import { composeRefs } from "../lib/Slot";
import { useAnimatedEntrance } from "../hooks/useAnimatedEntrance";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { createSpringTransition } from "../lib/styles/animation";
import { joinWebClassNames } from "../lib/web-classname";
import { hasLayerRollback, useWebDotStyles } from "./DotStyleContext";
import { webRecipeStyle, type WebRecipeRule } from "./web-recipe-style";

const s = (input: string) => dotFn(input) as React.CSSProperties;

export const cardVariants = dotVariants({
  base: "",
  variants: {
    variant: {
      default: "bg-[var(--color-card)] text-[var(--color-card-foreground)]",
      outline: "bg-transparent border border-solid border-border",
      elevated: "bg-[var(--color-card)] text-[var(--color-card-foreground)]",
    },
    rounded: {
      none: "rounded-none",
      sm: "rounded",
      md: "rounded-md",
      lg: "rounded-lg",
      xl: "rounded-xl",
      full: "rounded-full",
    },
    shadow: {
      none: "shadow-none",
      sm: "shadow-sm",
      md: "shadow-md",
      lg: "shadow-lg",
      xl: "shadow-xl",
      "2xl": "shadow-2xl",
    },
    padding: {
      none: "",
      sm: "p-3",
      md: "p-4",
      lg: "p-6",
      xl: "p-8",
    },
  },
  defaultVariants: {
    variant: "default",
    rounded: "lg",
    padding: "none",
  },
});

const HOVER_STYLE: React.CSSProperties = {
  boxShadow: ELEVATION_SHADOWS.md,
  transform: "translateY(-2px)",
  cursor: "pointer",
};

const HOVER_STYLE_REDUCED: React.CSSProperties = {
  boxShadow: ELEVATION_SHADOWS.md,
  cursor: "pointer",
};

const SPRING_TRANSITION: string = createSpringTransition(
  ["transform", "box-shadow"],
  200,
);

function useCardWebStyle(
  part: string,
  base: React.CSSProperties,
  dot: string | undefined,
  classDot: string | undefined,
  style: React.CSSProperties | undefined,
  legacy = false,
  states?: readonly WebRecipeRule[],
) {
  const keepInline = legacy || !!classDot || hasLayerRollback(style);
  const web = useWebDotStyles(keepInline ? undefined : dot, undefined, style);
  const recipe = useMemo(
    () =>
      web.enabled && !keepInline ? webRecipeStyle(part, base, states) : null,
    [web.enabled, keepInline, part, base, states],
  );
  const classDotName = useMemo(
    () => (classDot ? dotClass(classDot) : undefined),
    [classDot],
  );
  return {
    enabled: recipe !== null,
    className: joinWebClassNames(recipe?.id, web.className, classDotName),
    resources: (
      <>
        {recipe?.resource}
        {web.resources}
      </>
    ),
  };
}

function useCardPartStyle(
  part: string,
  defaults: string,
  dot: string | undefined,
  classDot: string | undefined,
  style: React.CSSProperties | undefined,
) {
  const base = s(defaults);
  const web = useCardWebStyle(part, base, dot, classDot, style);
  const computedStyle = useMemo(
    () =>
      web.enabled
        ? mergeStyles(style)
        : mergeStyles(base, resolveDot(dot), style),
    [web.enabled, base, dot, style],
  );
  return { ...web, style: computedStyle };
}

/**
 * Card 컴포넌트의 props / Card component props
 */
export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "outline" | "elevated";
  rounded?: "none" | "sm" | "md" | "lg" | "xl" | "full";
  /** Explicit elevation, including none, is retained during hover. */
  shadow?: "none" | "sm" | "md" | "lg" | "xl" | "2xl";
  /** @default "none" — use `padding="md"` for standard card padding */
  padding?: "none" | "sm" | "md" | "lg" | "xl";
  hoverable?: boolean;
  /** Enable preset entrance animation (reads from MotionConfigContext) */
  animated?: boolean;
  dot?: string;
  /** CSS-rule features: responsive (sm:, md:), state (hover:, focus:), pseudo-elements */
  classDot?: string;
}

/**
 * Card 컴포넌트 / Card component
 *
 * 콘텐츠를 카드 형태로 표시하는 컴포넌트입니다.
 *
 * @example
 * <Card>
 *   <CardHeader><CardTitle>제목</CardTitle></CardHeader>
 *   <CardContent><p>내용</p></CardContent>
 * </Card>
 */
const Card = React.forwardRef<HTMLDivElement, CardProps>(
  (
    {
      dot: dotProp,
      classDot,
      className,
      variant = "default",
      rounded = "lg",
      shadow,
      padding = "none",
      hoverable,
      animated,
      style,
      onMouseEnter,
      onMouseLeave,
      ...props
    },
    ref,
  ) => {
    const entrance = useAnimatedEntrance<HTMLDivElement>({
      role: "card",
      enabled: animated,
    });
    const hostRef = useMemo(
      () => composeRefs(ref, entrance.ref),
      [ref, entrance.ref],
    );
    const [isHovered, setIsHovered] = useState(false);
    const reducedMotion = useReducedMotion();
    const baseStyle = useMemo(() => {
      const base = cardVariants({
        variant,
        rounded,
        shadow: "none",
        padding,
      }) as React.CSSProperties;
      const borderStyle: React.CSSProperties = {
        borderWidth: variant === "outline" ? "1px" : "0px",
        borderStyle: "solid",
        borderColor: "var(--color-border)",
      };
      const hoverTransition = hoverable
        ? {
            transition: reducedMotion
              ? "box-shadow 200ms ease-out"
              : SPRING_TRANSITION,
          }
        : undefined;
      return mergeStyles(
        base,
        borderStyle,
        {
          boxShadow:
            ELEVATION_SHADOWS[
              shadow ?? (variant === "elevated" ? "md" : "none")
            ],
        },
        variant === "elevated"
          ? { backgroundColor: "var(--hua-surface-raised, var(--color-card))" }
          : undefined,
        hoverTransition,
      );
    }, [variant, rounded, shadow, padding, hoverable, reducedMotion]);
    const hoverStyle = useMemo(
      () =>
        hoverable
          ? mergeStyles(
              reducedMotion ? HOVER_STYLE_REDUCED : HOVER_STYLE,
              shadow === undefined
                ? undefined
                : { boxShadow: ELEVATION_SHADOWS[shadow] },
            )
          : undefined,
      [hoverable, reducedMotion, shadow],
    );
    const states = useMemo<readonly WebRecipeRule[] | undefined>(
      () =>
        hoverStyle ? [["[data-hua-card-hovered]", hoverStyle]] : undefined,
      [hoverStyle],
    );
    const web = useCardWebStyle(
      "card",
      baseStyle,
      dotProp,
      classDot,
      style,
      !!animated,
      states,
    );
    const computedStyle = useMemo(
      () =>
        web.enabled
          ? mergeStyles(style)
          : mergeStyles(
              baseStyle,
              isHovered ? hoverStyle : undefined,
              entrance.className
                ? { willChange: "opacity, transform" }
                : undefined,
              entrance.style,
              resolveDot(dotProp),
              style,
            ),
      [
        web.enabled,
        style,
        baseStyle,
        isHovered,
        hoverStyle,
        entrance.className,
        entrance.style,
        dotProp,
      ],
    );

    return (
      <>
        {web.resources}
        <div
          ref={hostRef}
          className={joinWebClassNames(web.className, className)}
          style={computedStyle}
          data-hua-card-hovered={
            web.enabled && hoverable && isHovered ? "" : undefined
          }
          onMouseEnter={(event) => {
            if (hoverable) setIsHovered(true);
            onMouseEnter?.(event);
          }}
          onMouseLeave={(event) => {
            if (hoverable) setIsHovered(false);
            onMouseLeave?.(event);
          }}
          {...props}
        />
      </>
    );
  },
);

Card.displayName = "Card";

export interface CardHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
  dot?: string;
  /** CSS-rule features: responsive (sm:, md:), state (hover:, focus:), pseudo-elements */
  classDot?: string;
}

const CardHeader = React.forwardRef<HTMLDivElement, CardHeaderProps>(
  ({ dot: dotProp, classDot, className, style, ...props }, ref) => {
    const web = useCardPartStyle(
      "card-header",
      "flex flex-col gap-1",
      dotProp,
      classDot,
      style,
    );
    return (
      <>
        {web.resources}
        <div
          ref={ref}
          className={joinWebClassNames(web.className, className)}
          style={web.style}
          {...props}
        />
      </>
    );
  },
);

CardHeader.displayName = "CardHeader";

export interface CardTitleProps extends React.HTMLAttributes<HTMLHeadingElement> {
  dot?: string;
  /** CSS-rule features: responsive (sm:, md:), state (hover:, focus:), pseudo-elements */
  classDot?: string;
}

const CardTitle = React.forwardRef<HTMLHeadingElement, CardTitleProps>(
  ({ dot: dotProp, classDot, className, style, ...props }, ref) => {
    const web = useCardPartStyle(
      "card-title",
      "text-lg font-semibold leading-tight tracking-tight",
      dotProp,
      classDot,
      style,
    );
    return (
      <>
        {web.resources}
        <h3
          ref={ref}
          className={joinWebClassNames(web.className, className)}
          style={web.style}
          {...props}
        />
      </>
    );
  },
);

CardTitle.displayName = "CardTitle";

export interface CardDescriptionProps extends React.HTMLAttributes<HTMLParagraphElement> {
  dot?: string;
  /** CSS-rule features: responsive (sm:, md:), state (hover:, focus:), pseudo-elements */
  classDot?: string;
}

const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  CardDescriptionProps
>(({ dot: dotProp, classDot, className, style, ...props }, ref) => {
  const web = useCardPartStyle(
    "card-description",
    "text-sm text-[var(--color-muted-foreground)]",
    dotProp,
    classDot,
    style,
  );
  return (
    <>
      {web.resources}
      <p
        ref={ref}
        className={joinWebClassNames(web.className, className)}
        style={web.style}
        {...props}
      />
    </>
  );
});

CardDescription.displayName = "CardDescription";

export interface CardContentProps extends React.HTMLAttributes<HTMLDivElement> {
  dot?: string;
  /** CSS-rule features: responsive (sm:, md:), state (hover:, focus:), pseudo-elements */
  classDot?: string;
}

const CardContent = React.forwardRef<HTMLDivElement, CardContentProps>(
  ({ dot: dotProp, classDot, className, style, ...props }, ref) => {
    const web = useCardPartStyle(
      "card-content",
      "p-4",
      dotProp,
      classDot,
      style,
    );
    return (
      <>
        {web.resources}
        <div
          ref={ref}
          className={joinWebClassNames(web.className, className)}
          style={web.style}
          {...props}
        />
      </>
    );
  },
);

CardContent.displayName = "CardContent";

export interface CardFooterProps extends React.HTMLAttributes<HTMLDivElement> {
  dot?: string;
  /** CSS-rule features: responsive (sm:, md:), state (hover:, focus:), pseudo-elements */
  classDot?: string;
}

const CardFooter = React.forwardRef<HTMLDivElement, CardFooterProps>(
  ({ dot: dotProp, classDot, className, style, ...props }, ref) => {
    const web = useCardPartStyle(
      "card-footer",
      "flex items-center",
      dotProp,
      classDot,
      style,
    );
    return (
      <>
        {web.resources}
        <div
          ref={ref}
          className={joinWebClassNames(web.className, className)}
          style={web.style}
          {...props}
        />
      </>
    );
  },
);

CardFooter.displayName = "CardFooter";

export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardDescription,
  CardContent,
};
