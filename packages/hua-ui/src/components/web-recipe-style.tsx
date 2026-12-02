import React, { useMemo, type CSSProperties } from "react";
import type { DotWebVariantMode } from "@hua-labs/dot/class";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { joinWebClassNames } from "../lib/web-classname";
import { scopedWebStyleId } from "../lib/scoped-web-style";
import {
  hasLayerRollback,
  useWebDotStyles,
  webDotLayerCss,
} from "./DotStyleContext";

export type WebRecipeRule = readonly [selector: string, style: CSSProperties];

export function webRecipeStyle(
  part: string,
  base: CSSProperties,
  states: readonly WebRecipeRule[] = [],
  layer: "dot-defaults" | "dot" = "dot-defaults",
) {
  const rules: WebRecipeRule[] = [["", base], ...states];
  const id = scopedWebStyleId(`hua-${part}`, JSON.stringify(rules));
  const css = rules
    .map(([selector, declarations]) => {
      const body = Object.entries(declarations).map(([name, value]) => {
        const property = name.replace(
          /[A-Z]/g,
          (letter) => `-${letter.toLowerCase()}`,
        );
        return `${property}:${value}`;
      });
      const target =
        layer === "dot" && selector
          ? `.${id}:where(${selector})`
          : `:where(.${id}${selector})`;
      return `${target}{${body.join(";")}}`;
    })
    .join("\n");
  return {
    id,
    resource: (
      <style href={id} precedence="hua-ui">
        {webDotLayerCss(layer, css)}
      </style>
    ),
  };
}

export function useWebRecipeStyle({
  part,
  base,
  dot,
  style,
  className,
  rules,
  fallbackState,
  variantMode = "style",
}: {
  part: string;
  base: CSSProperties;
  dot?: string;
  style?: CSSProperties;
  className?: string;
  rules?: readonly WebRecipeRule[];
  fallbackState?: CSSProperties;
  variantMode?: DotWebVariantMode;
}) {
  const rollback = hasLayerRollback(style);
  const web = useWebDotStyles(
    rollback ? undefined : dot,
    undefined,
    style,
    variantMode,
  );
  const enabled = web.enabled && !rollback;
  const shared = useMemo(
    () => (enabled ? webRecipeStyle(part, base, rules) : null),
    [part, base, rules, enabled],
  );
  return {
    enabled,
    className: joinWebClassNames(shared?.id, web.className, className),
    style: enabled
      ? mergeStyles(style)
      : mergeStyles(base, fallbackState, resolveDot(dot), style),
    resources: (
      <>
        {shared?.resource}
        {web.resources}
      </>
    ),
  };
}
