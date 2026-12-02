"use client";

import React, { useMemo } from "react";
import { dotVariants, dot as dotFn } from "@hua-labs/dot";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { joinWebClassNames } from "../lib/web-classname";
import { useLayoutStyles } from "./LayoutStyleContext";
import { containerRecipe } from "./layout-recipes";

export const containerVariants = dotVariants(containerRecipe);

// Logical dimensions and spacing can target the same physical recipe properties.
const LOGICAL_CONTAINER_PROPERTY =
  /^(?:margin|padding)(?:Block|Inline)(?:Start|End)?$|^(?:(?:block|inline)Size|max(?:Block|Inline)Size)$/;

const CENTERED_STYLE: React.CSSProperties = {
  marginLeft: "auto",
  marginRight: "auto",
};

/**
 * Container 컴포넌트의 props
 */
export interface ContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: "sm" | "md" | "lg" | "xl" | "full";
  padding?: "none" | "sm" | "md" | "lg" | "xl";
  centered?: boolean;
  fluid?: boolean;
  dot?: string;
}

/**
 * Container 컴포넌트
 *
 * 콘텐츠를 감싸는 컨테이너 컴포넌트입니다.
 * 반응형 최대 너비와 패딩을 제공하여 일관된 레이아웃을 구성합니다.
 *
 * @example
 * <Container><h1>제목</h1></Container>
 * <Container size="sm" padding="none"><div>콘텐츠</div></Container>
 * <Container fluid padding="xl"><div>전체 너비</div></Container>
 */
const Container = React.forwardRef<HTMLDivElement, ContainerProps>(
  (
    {
      dot: dotProp,
      size = containerRecipe.defaultVariants.size,
      padding = containerRecipe.defaultVariants.padding,
      centered = true,
      fluid = false,
      className,
      style,
      ...props
    },
    ref,
  ) => {
    const layout = useLayoutStyles(
      style,
      style &&
        Object.keys(style).some((key) => LOGICAL_CONTAINER_PROPERTY.test(key)),
    );
    const effectiveSize = fluid ? "full" : size;
    const computedStyle = useMemo(() => {
      if (layout) return mergeStyles(resolveDot(dotProp), style);
      const base = containerVariants({
        size: effectiveSize,
        padding,
      }) as React.CSSProperties;
      return mergeStyles(
        base,
        fluid ? (dotFn("max-w-full") as React.CSSProperties) : undefined,
        centered ? CENTERED_STYLE : undefined,
        resolveDot(dotProp),
        style,
      );
    }, [layout, effectiveSize, padding, centered, fluid, dotProp, style]);

    if (!layout) {
      return (
        <div ref={ref} className={className} style={computedStyle} {...props} />
      );
    }

    return (
      <div
        {...props}
        ref={ref}
        className={joinWebClassNames("hua-container", className)}
        style={computedStyle}
        data-hua-container-size={
          effectiveSize === containerRecipe.defaultVariants.size
            ? undefined
            : effectiveSize
        }
        data-hua-container-padding={
          padding === containerRecipe.defaultVariants.padding
            ? undefined
            : padding
        }
        data-hua-container-uncentered={centered ? undefined : ""}
        data-hua-layout-theme={layout.themeId}
      />
    );
  },
);
Container.displayName = "Container";

export { Container };
