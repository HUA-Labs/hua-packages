import React, { useMemo, type CSSProperties } from "react";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { joinWebClassNames } from "../lib/web-classname";
import { useWebDotStyles } from "./DotStyleContext";
import { webRecipeStyle, type WebRecipeRule } from "./web-recipe-style";

/** Browser rules for shared navigation defaults; the inline lane uses the same values. */
export function useNavigationWebStyle({
  part,
  base,
  states,
  fallbackState,
  dot,
  style,
}: {
  part: string;
  base: CSSProperties;
  states?: readonly WebRecipeRule[];
  fallbackState?: CSSProperties;
  dot?: string;
  style?: CSSProperties;
}) {
  const web = useWebDotStyles(dot, undefined, style, "style");
  const shared = useMemo(
    () => (web.enabled ? webRecipeStyle(part, base, states) : null),
    [base, part, states, web.enabled],
  );

  return {
    className: joinWebClassNames(shared?.id, web.className),
    style: shared
      ? style
      : mergeStyles(base, fallbackState, resolveDot(dot), style),
    resources: (
      <>
        {shared?.resource}
        {web.resources}
      </>
    ),
  };
}
