"use client";

import { componentLayers } from "../lib/web-layers";
import React, { useMemo } from "react";
import { GRID_LAYOUT_POLICY, type GridBreakpoints } from "./grid-layout-policy";
import { dotVariants } from "@hua-labs/dot";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";

import { joinWebClassNames } from "../lib/web-classname";
import { useLayoutStyles } from "./LayoutStyleContext";
import { LAYOUT_LAYER } from "./Layout.styles";
import {
  GRID_POLICY_ATTR,
  GRID_RESPONSIVE_ATTR,
  gridResponsiveCss,
} from "./grid-responsive-css";
import { gridRecipe, gridAxisGaps } from "./layout-recipes";

export const gridVariants = dotVariants(gridRecipe);

/**
 * Grid 컴포넌트의 props
 */
export interface GridProps extends React.HTMLAttributes<HTMLDivElement> {
  cols?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
  gap?: "none" | "sm" | "md" | "lg" | "xl";
  gapX?: "none" | "sm" | "md" | "lg" | "xl";
  gapY?: "none" | "sm" | "md" | "lg" | "xl";
  responsive?: boolean;
  /** Query the containing layout instead of the viewport when a query container exists. */
  responsiveBasis?: "viewport" | "container";
  /** Explicit consumer policy; defaults preserve the existing 768/1024 thresholds. */
  breakpoints?: GridBreakpoints;
  dot?: string;
}

/**
 * Grid 컴포넌트
 *
 * CSS Grid를 사용한 그리드 레이아웃 컴포넌트입니다.
 *
 * @example
 * <Grid cols={3} gap="md"><div>1</div><div>2</div><div>3</div></Grid>
 * <Grid cols={4} gapX="lg" gapY="sm">{items}</Grid>
 * <Grid cols={6} responsive={false} gap="lg"><div>고정 6열</div></Grid>
 */
const Grid = React.forwardRef<HTMLDivElement, GridProps>(
  (
    {
      dot: dotProp,
      cols = 1,
      gap = gridRecipe.defaultVariants.gap,
      gapX,
      gapY,
      responsive = true,
      responsiveBasis = "viewport",
      breakpoints = GRID_LAYOUT_POLICY.breakpoints,
      className,
      style,
      children,
      ...props
    },
    ref,
  ) => {
    const hasResponsiveColumns = responsive && cols > 1;
    if (
      !Number.isFinite(breakpoints.medium) ||
      !Number.isFinite(breakpoints.large) ||
      breakpoints.medium <= 0 ||
      breakpoints.large <= breakpoints.medium
    )
      throw Error("HUA_GRID_BREAKPOINTS_INVALID");
    const layout = useLayoutStyles(
      style,
      style?.grid != null || style?.gridTemplate != null,
    );
    const packaged =
      layout &&
      Number.isInteger(cols) &&
      cols >= 1 &&
      cols <= GRID_LAYOUT_POLICY.maxColumns;
    const defaultPolicy =
      responsiveBasis === "viewport" &&
      breakpoints.medium === GRID_LAYOUT_POLICY.breakpoints.medium &&
      breakpoints.large === GRID_LAYOUT_POLICY.breakpoints.large;
    const policyId = `${packaged ? "css-" : ""}${responsiveBasis}-${breakpoints.medium}-${breakpoints.large}`;
    // React hoists and deduplicates runtime policies across the SSR response.
    const needsResource = hasResponsiveColumns && !(packaged && defaultPolicy);
    const selector = defaultPolicy
      ? `[${GRID_RESPONSIVE_ATTR}]`
      : `[${GRID_POLICY_ATTR}="${policyId}"]`;
    const responsiveStyle = needsResource
      ? gridResponsiveCss(
          packaged ? `:where(${selector})` : selector,
          responsiveBasis,
          breakpoints,
        )
      : undefined;

    const computedStyle = useMemo(() => {
      if (packaged) return mergeStyles(resolveDot(dotProp), style);
      const base = gridVariants({
        gap,
      }) as React.CSSProperties;

      const colStyle: React.CSSProperties = hasResponsiveColumns
        ? ({
            "--hua-ui-grid-columns": cols,
            "--hua-ui-grid-medium-columns": Math.min(
              cols,
              GRID_LAYOUT_POLICY.mediumMaxColumns,
            ),
          } as React.CSSProperties)
        : { gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` };

      // gapX / gapY overrides
      const gapOverrides: React.CSSProperties | undefined =
        gapX || gapY
          ? {
              ...(gapX ? { columnGap: gridAxisGaps[gapX] } : {}),
              ...(gapY ? { rowGap: gridAxisGaps[gapY] } : {}),
            }
          : undefined;

      return mergeStyles(
        base,
        colStyle,
        gapOverrides,
        resolveDot(dotProp),
        style,
      );
    }, [packaged, cols, gap, gapX, gapY, hasResponsiveColumns, dotProp, style]);

    return (
      <>
        {responsiveStyle && (
          <style
            href={
              defaultPolicy
                ? "hua-ui-grid-responsive"
                : `hua-ui-grid-${policyId}`
            }
            precedence="hua-ui"
          >
            {packaged
              ? componentLayers(
                  `@layer ${LAYOUT_LAYER} {\n${responsiveStyle}\n}`,
                )
              : responsiveStyle}
          </style>
        )}
        <div
          {...props}
          ref={ref}
          className={
            packaged ? joinWebClassNames("hua-grid", className) : className
          }
          style={computedStyle}
          data-hua-grid-cols={packaged && cols > 1 ? cols : undefined}
          data-hua-grid-gap={
            packaged && gap !== gridRecipe.defaultVariants.gap ? gap : undefined
          }
          data-hua-grid-gap-x={packaged ? gapX : undefined}
          data-hua-grid-gap-y={packaged ? gapY : undefined}
          data-hua-layout-theme={packaged ? layout.themeId : undefined}
          data-hua-grid-responsive={
            !packaged && hasResponsiveColumns && defaultPolicy ? "" : undefined
          }
          data-hua-grid-css-responsive={
            packaged && hasResponsiveColumns && defaultPolicy ? "" : undefined
          }
          data-hua-grid-policy={
            hasResponsiveColumns && !defaultPolicy ? policyId : undefined
          }
        >
          {children}
        </div>
      </>
    );
  },
);
Grid.displayName = "Grid";

export { Grid };
