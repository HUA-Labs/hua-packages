import type { StyleObject } from "../types";
import { RING_PARTS } from "../ring-parts";

const P = "--dot-c-";
const SHADOW_VARS = ["ring-width", "ring-color", "ring", "shadow"];
const vars = [
  ...SHADOW_VARS,
  "direction",
  "from",
  "from-pos",
  "via",
  "via-pos",
  "via-stop",
  "to",
  "to-pos",
  "display",
  "space-direction",
];
// Low-specificity, element-local initial values block custom-property inheritance.
// Never emit a global * reset or register document-global @property definitions.
const COMPOSITION_RESET = vars.map((key) => `${P}${key}: initial`).join("; ");
const v = (key: string, fallback = "") => `var(${P}${key}, ${fallback})`;

export function composeClassStyle(
  input: StyleObject,
  state?: string,
): {
  style: StyleObject;
  fallback: StyleObject;
  reset: string;
} {
  const style = { ...input };
  const fallback: StyleObject = {};
  let reset = false;
  let stateReset = "";
  const set = (key: string, value: string | number) => {
    style[P + key] = value;
    reset = true;
  };
  const ring = RING_PARTS.some((key) => input[key] !== undefined);
  const shadow = input.__dot_shadowLayer;
  if (ring || shadow !== undefined) {
    // A style-map state replaces the whole box shadow. It may borrow base
    // parts, but an overlapping interaction must not supply any of them.
    const prefix = state ? `${state}-` : "";
    const shadowVar = (key: string, fallback: string) =>
      state ? v(prefix + key, v(key, fallback)) : v(key, fallback);
    if (state) {
      stateReset = SHADOW_VARS.map(
        (key) => `${P}${prefix}${key}: initial`,
      ).join("; ");
    }
    if (ring) {
      if (input.__dot_ringWidth !== undefined)
        set(prefix + "ring-width", input.__dot_ringWidth);
      if (input.__dot_ringColor !== undefined)
        set(prefix + "ring-color", input.__dot_ringColor);
      const color = String(input.__dot_ringDefaultColor).replace(
        / !important$/,
        "",
      );
      set(
        prefix + "ring",
        `0 0 0 ${shadowVar("ring-width", "3px")} ${shadowVar("ring-color", color)}`,
      );
    }
    if (shadow !== undefined) {
      const value = String(shadow);
      // `none` is not a valid layer in a comma-separated shadow list.
      set(
        prefix + "shadow",
        value.replace(/^none(?= !important$|$)/, "0 0 #0000"),
      );
    }
    const important = [...RING_PARTS, "__dot_shadowLayer"].some((key) =>
      String(input[key]).endsWith(" !important"),
    );
    style.boxShadow = `${shadowVar("ring", "0 0 #0000")}, ${shadowVar("shadow", "0 0 #0000")}${important ? " !important" : ""}`;
    for (const key of [...RING_PARTS, "__dot_shadowLayer"]) delete style[key];
  }

  const gradientParts: Record<string, string> = {
    __dot_gradientDirection: "direction",
    __dot_gradientFrom: "from",
    __dot_gradientFromPos: "from-pos",
    __dot_gradientVia: "via",
    __dot_gradientViaPos: "via-pos",
    __dot_gradientTo: "to",
    __dot_gradientToPos: "to-pos",
  };
  const gradient = Object.keys(gradientParts).filter(
    (key) => input[key] !== undefined,
  );
  if (gradient.length) {
    for (const key of gradient) {
      set(gradientParts[key], input[key]);
      delete style[key];
    }
    if (input.__dot_gradientVia !== undefined)
      set("via-stop", `${v("via")} ${v("via-pos")},`);
    const important = gradient.some((key) =>
      String(input[key]).endsWith(" !important"),
    );
    style.backgroundImage = `linear-gradient(${v("direction", "to bottom")}, ${v("from", "transparent")} ${v("from-pos")}, ${v("via-stop")} ${v("to", v("from", "transparent"))} ${v("to-pos")})${important ? " !important" : ""}`;
  }

  if (input.display !== undefined) {
    set("display", input.display);
    set("space-direction", "row");
  } else if (
    Object.keys(input).some(
      (key) =>
        key.startsWith("gridTemplate") ||
        key.startsWith("gridAuto") ||
        key === "gridGap",
    )
  ) {
    set("display", "grid");
  }
  if (input.__dot_spaceY !== undefined || input.__dot_spaceX !== undefined) {
    reset = true;
    fallback.display = v("display", "flex");
    if (input.__dot_spaceY !== undefined)
      fallback.flexDirection = v("space-direction", "column");
    delete style.__dot_spaceX;
    delete style.__dot_spaceY;
  }
  return {
    style,
    fallback,
    reset: reset
      ? [COMPOSITION_RESET, stateReset].filter(Boolean).join("; ")
      : "",
  };
}
