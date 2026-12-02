"use client";

import type { CSSProperties } from "react";
import {
  isInlineBorderProperty,
  useResolvedInlineStyle,
} from "./useResolvedGapStyle";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { callerClassName, joinWebClassNames } from "../lib/web-classname";
import { hasLayerRollback, useWebDotStyles } from "./DotStyleContext";

export function useInlineWebDotStyle(
  base: CSSProperties,
  dot: string | undefined,
  className: string | undefined,
  style: CSSProperties | undefined,
  mergeCallerStyle: (
    base: CSSProperties,
    caller?: CSSProperties,
  ) => CSSProperties = mergeStyles,
  options?: { gapOwner?: boolean; borderOwner?: boolean },
) {
  const web = useWebDotStyles(
    hasLayerRollback(style) ? undefined : dot,
    undefined,
    style,
    "style-map-inline",
    undefined,
    {
      projectInlineGap: options?.gapOwner,
      projectInlineBorder: options?.borderOwner,
    },
  );
  const resolved = mergeStyles(base, resolveDot(dot));
  const inline = { ...resolved };

  if (web.hasDotRules && web.className) {
    for (const [property, fallback] of Object.entries(inline)) {
      if (
        property.startsWith("--") ||
        (options?.borderOwner && isInlineBorderProperty(property)) ||
        (options?.gapOwner && ["gap", "rowGap", "columnGap"].includes(property))
      )
        continue;
      if (
        (typeof fallback === "string" && !/!important\s*$/i.test(fallback)) ||
        (typeof fallback === "number" &&
          (property === "opacity" || fallback === 0))
      ) {
        const name = property.replace(
          /[A-Z]/g,
          (letter) => `-${letter.toLowerCase()}`,
        );
        Object.assign(inline, {
          [property]: `var(--hua-inline-${web.className}-${name}, ${fallback})`,
        });
      }
    }
  }

  const host = useResolvedInlineStyle(
    Boolean(options?.gapOwner),
    resolved,
    style,
    mergeCallerStyle(inline, style),
    web.inlineGapRules,
    Boolean(options?.borderOwner),
    web.inlineBorderRules,
  );
  return {
    ...host,
    className: web.hasDotRules
      ? joinWebClassNames(web.className, callerClassName(className))
      : className,
    resources: web.resources,
  };
}
