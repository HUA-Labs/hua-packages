import type { CSSProperties } from "react";
import { mergeStyles, resolveDot } from "../hooks/useDotMap";
import { useWebStyleRef } from "../hooks/useWebStyleRef";
import { joinWebClassNames } from "../lib/web-classname";
import { hasLayerRollback, useWebDotStyles } from "./DotStyleContext";

const sizedProperties = new Set([
  "width",
  "height",
  "fontSize",
  "borderRadius",
]);

function callerClassName(value: unknown): string | undefined {
  if (
    value == null ||
    typeof value === "boolean" ||
    typeof value === "function" ||
    typeof value === "symbol"
  )
    return undefined;
  return String(value);
}

/** Preserve inline control defaults while binding the active Web Dot values. */
export function useInlineWebDotStyle<T extends HTMLElement>(
  layers: (CSSProperties | undefined)[],
  dot: string | undefined,
  className: string | undefined,
  style: CSSProperties | undefined,
) {
  const web = useWebDotStyles(
    hasLayerRollback(style) ? undefined : dot,
    undefined,
    style,
    "style-map-inline",
  );
  const generated = web.hasDotRules ? web.className : undefined;
  const callerDot = resolveDot(dot);
  let computed: CSSProperties;
  if (generated) {
    const inline = mergeStyles(...layers, callerDot);
    // The button's empty background shorthand also owns the color fallback.
    if (inline.background === "none" || inline.background === "transparent") {
      inline.backgroundColor ??= "transparent";
    }
    if (style?.background !== undefined) delete inline.backgroundColor;
    for (const [property, value] of Object.entries(inline)) {
      if (property.startsWith("--")) continue;
      const fallback =
        typeof value === "string"
          ? value
          : typeof value !== "number"
            ? undefined
            : value === 0 || property === "fontWeight"
              ? String(value)
              : sizedProperties.has(property)
                ? `${value}px`
                : undefined;
      if (fallback === undefined) continue;
      const name = property.replace(
        /[A-Z]/g,
        (letter) => `-${letter.toLowerCase()}`,
      );
      Object.assign(inline, {
        [property]: `var(--hua-inline-${generated}-${name}, ${fallback})`,
      });
    }
    computed = mergeStyles(inline, style);
  } else {
    computed = mergeStyles(...layers, callerDot, style);
  }
  const ref = useWebStyleRef<T>(generated ? computed : undefined);
  return {
    hasDotRules: Boolean(generated),
    props: {
      ref,
      className: generated
        ? joinWebClassNames(generated, callerClassName(className))
        : className,
      style: computed,
    },
    resources: generated && web.resources,
  };
}

export const useToggleWebStyle = useInlineWebDotStyle<HTMLButtonElement>;
