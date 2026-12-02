"use client";

import React, { useMemo } from "react";
import { dotVariants } from "@hua-labs/dot";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { joinWebClassNames } from "../lib/web-classname";
import { useLayoutStyles } from "./LayoutStyleContext";
import {
  stackRecipe,
  stackSpacing,
  stackDefaultSpacing,
} from "./layout-recipes";

export const stackVariants = dotVariants(stackRecipe);

function hasStackShorthand(style?: React.CSSProperties) {
  return (
    style?.flexFlow != null ||
    style?.placeItems != null ||
    style?.placeContent != null
  );
}

/**
 * Stack 컴포넌트의 props
 */
export interface StackProps extends React.HTMLAttributes<HTMLDivElement> {
  direction?: "vertical" | "horizontal";
  spacing?: "none" | "sm" | "md" | "lg" | "xl";
  align?: "start" | "center" | "end" | "stretch";
  justify?: "start" | "center" | "end" | "between" | "around" | "evenly";
  wrap?: boolean;
  dot?: string;
}

/**
 * Stack 컴포넌트
 *
 * Flexbox를 사용한 스택 레이아웃 컴포넌트입니다.
 *
 * @example
 * <Stack spacing="md"><div>1</div><div>2</div></Stack>
 * <Stack direction="horizontal" spacing="lg" align="center" justify="between">{...}</Stack>
 * <Stack direction="horizontal" wrap spacing="sm">{tags}</Stack>
 */
const Stack = React.forwardRef<HTMLDivElement, StackProps>(
  (
    {
      dot: dotProp,
      direction = stackRecipe.defaultVariants.direction,
      spacing = stackDefaultSpacing,
      align = stackRecipe.defaultVariants.align,
      justify = stackRecipe.defaultVariants.justify,
      wrap = false,
      className,
      style,
      ...props
    },
    ref,
  ) => {
    const layout = useLayoutStyles(style, hasStackShorthand(style));
    const { computedStyle, packaged } = useMemo(() => {
      const dotStyle = resolveDot(dotProp);
      if (layout && !hasStackShorthand(dotStyle)) {
        return { computedStyle: mergeStyles(dotStyle, style), packaged: true };
      }
      const base = stackVariants({
        direction,
        align,
        justify,
      }) as React.CSSProperties;
      // Keep rem scaling; the BIT recipe reads this same metric source.
      const gapStyle = { gap: stackSpacing[spacing] };
      const wrapStyle: React.CSSProperties | undefined = wrap
        ? { flexWrap: "wrap" }
        : undefined;
      return {
        computedStyle: mergeStyles(base, gapStyle, wrapStyle, dotStyle, style),
        packaged: false,
      };
    }, [layout, direction, spacing, align, justify, wrap, dotProp, style]);

    if (!packaged) {
      return (
        <div ref={ref} className={className} style={computedStyle} {...props} />
      );
    }

    return (
      <div
        {...props}
        ref={ref}
        className={joinWebClassNames("hua-stack", className)}
        style={computedStyle}
        data-hua-stack-direction={
          direction === stackRecipe.defaultVariants.direction
            ? undefined
            : direction
        }
        data-hua-stack-align={
          align === stackRecipe.defaultVariants.align ? undefined : align
        }
        data-hua-stack-justify={
          justify === stackRecipe.defaultVariants.justify ? undefined : justify
        }
        data-hua-stack-spacing={
          spacing === stackDefaultSpacing ? undefined : spacing
        }
        data-hua-stack-wrap={wrap ? "" : undefined}
      />
    );
  },
);
Stack.displayName = "Stack";

export { Stack };
