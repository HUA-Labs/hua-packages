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

// Keep the ring inside the scrollport. Native focus-visible follows changes
// of input modality even while focus stays on the same button.
export const navigationFocus = webRecipeStyle("navigation-focus", {}, [
  [":focus-visible[data-hua-pointer-focus]", { outline: "none" }],
  [
    ":focus-visible:not([data-hua-pointer-focus])",
    { outline: "2px solid currentColor", outlineOffset: "-3px" },
  ],
]);

// Chromium can retain :focus-visible when the already focused button is
// clicked. Only suppress that retained outline until keyboard input or blur.
export function navigationFocusEvents({
  onPointerDown,
  onKeyDown,
  onBlur,
}: React.ButtonHTMLAttributes<HTMLButtonElement> = {}) {
  return {
    onPointerDown(event: React.PointerEvent<HTMLButtonElement>) {
      onPointerDown?.(event);
      if (
        !event.defaultPrevented &&
        event.currentTarget.matches(":focus-visible")
      )
        event.currentTarget.setAttribute("data-hua-pointer-focus", "");
    },
    onKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
      event.currentTarget.removeAttribute("data-hua-pointer-focus");
      onKeyDown?.(event);
    },
    onBlur(event: React.FocusEvent<HTMLButtonElement>) {
      event.currentTarget.removeAttribute("data-hua-pointer-focus");
      onBlur?.(event);
    },
  };
}
