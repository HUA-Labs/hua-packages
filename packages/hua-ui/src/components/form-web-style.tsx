import React from "react";
import type { CSSProperties } from "react";
import {
  FORM_FOCUS_BASE,
  FORM_FOCUS_ERROR,
  FORM_FOCUS_SUCCESS,
  FORM_BORDER_ERROR,
  FORM_BORDER_SUCCESS,
  FORM_DISABLED,
} from "../lib/styles/focus";
import { FORM_HOVER } from "../lib/styles/hover";
import { scopedWebStyleId } from "../lib/scoped-web-style";
import { webDotLayerCss } from "./DotStyleContext";

export function formWebStyle(
  control: "input" | "textarea",
  base: CSSProperties,
  focus = FORM_FOCUS_BASE,
) {
  const id = scopedWebStyleId(`hua-${control}`, JSON.stringify([base, focus]));
  const input = `:where(.${id})`;
  const enabled = `${input}:where(:not(:disabled))`;
  const baseRule = (selector: string, styles: CSSProperties) => {
    const declarations = Object.entries(styles).map(([name, value]) => {
      const property = name.replace(
        /[A-Z]/g,
        (letter) => `-${letter.toLowerCase()}`,
      );
      return `${property}: ${typeof value === "number" && name === "borderWidth" ? `${value}px` : value}`;
    });
    return `${selector} { ${declarations.join("; ")} }`;
  };
  const css = [
    baseRule(input, base),
    baseRule(`${enabled}:where(:hover:not(:focus))`, FORM_HOVER),
    baseRule(
      `${enabled}:where([data-hua-form-tone="error"]:not(:focus))`,
      FORM_BORDER_ERROR,
    ),
    baseRule(
      `${enabled}:where([data-hua-form-tone="success"]:not(:focus))`,
      FORM_BORDER_SUCCESS,
    ),
    baseRule(`${enabled}:where(:focus:not([data-hua-form-tone]))`, focus),
    baseRule(
      `${enabled}:where([data-hua-form-tone="error"]:focus)`,
      FORM_FOCUS_ERROR,
    ),
    baseRule(
      `${enabled}:where([data-hua-form-tone="success"]:focus)`,
      FORM_FOCUS_SUCCESS,
    ),
    baseRule(`${input}:where(:disabled)`, FORM_DISABLED),
  ].join("\n");
  return {
    id,
    resource: (
      <style href={id} precedence="hua-ui">
        {webDotLayerCss("dot-defaults", css)}
      </style>
    ),
  };
}
