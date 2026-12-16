import { createDot, dot, getDotConfigVersion } from "@hua-labs/dot";
import type { CSSProperties } from "react";
import {
  ACTIVE_STYLES,
  BUTTON_LINK_AUTO_SIZE,
  BUTTON_LINK_STYLE,
  BUTTON_SIZE_RADIUS,
  DISABLED_STYLES,
  HOVER_STYLES,
  HOVER_TRANSITIONS,
  SR_ONLY,
  VARIANT_EXTRAS,
  VARIANT_HOVER,
  buttonVariantRecipe,
  getFocusRing,
  gradientPresets,
} from "./Button.variants";
import { LOADING_SPIN, LOADING_SPIN_KEYFRAMES } from "../lib/loading-motion";
import { ELEVATION_SHADOWS } from "../lib/styles/elevation";
import { scopedWebStyleId } from "../lib/scoped-web-style";

const unitless = new Set(["fontWeight", "lineHeight", "opacity"]);
const themeProperties = new Set([
  "fontSize",
  "lineHeight",
  "fontWeight",
  "borderRadius",
  "borderColor",
  "backgroundColor",
  "color",
  "height",
  "width",
  "minWidth",
  "padding",
  "paddingLeft",
  "paddingRight",
  "paddingTop",
  "paddingBottom",
  "marginLeft",
  "marginRight",
]);
const { base, variants, defaultVariants } = buttonVariantRecipe;
const defaultDot = createDot();

function cssProperty(property: string) {
  return property
    .replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
    .replace(/^ms-/, "-ms-");
}

function cssValue(property: string, value: string | number) {
  return typeof value === "number" && value !== 0 && !unitless.has(property)
    ? `${value}px`
    : String(value);
}

function rule(
  selector: string,
  style: CSSProperties | Record<string, string>,
): string {
  const declarations = Object.entries(style).map(([property, value]) => {
    const resolved = cssValue(property, value).replace(
      /var\(--color-([a-z0-9-]+)\)/g,
      (fallback, role: string) =>
        `var(--hua-project-color-${role}, ${fallback})`,
    );
    return `    ${property.startsWith("--") ? property : cssProperty(property)}: ${resolved};`;
  });
  return declarations.length
    ? `  :where(${selector}) {\n${declarations.join("\n")}\n  }`
    : "";
}

// The stylesheet and runtime token overrides derive from the same recipe.
const sources = {
  base,
  ...Object.fromEntries(
    Object.entries(variants.variant).map(([name, input]) => [
      `variant-${name}`,
      input,
    ]),
  ),
  ...Object.fromEntries(
    Object.entries(variants.size).map(([name, input]) => [
      `size-${name}`,
      input,
    ]),
  ),
  ...Object.fromEntries(
    Object.entries(variants.rounded).map(([name, input]) => [
      `radius-${name}`,
      input,
    ]),
  ),
  "full-width": variants.fullWidth.true,
  "icon-left": "mr-2",
  "icon-right": "ml-2",
};

const defaultRules = Object.fromEntries(
  Object.entries(sources).map(([name, input]) => [name, defaultDot.dot(input)]),
);

function variable(name: string, property: string) {
  return `--hua-button-${name}-${cssProperty(property)}`;
}

function resolve(name: string): CSSProperties {
  return Object.fromEntries(
    Object.entries(defaultRules[name]).map(([property, value]) => [
      property,
      themeProperties.has(property)
        ? `var(${variable(name, property)}, ${cssValue(property, value)})`
        : value,
    ]),
  );
}

function attr(key: string, value?: string): string {
  return value === undefined
    ? `[data-hua-button-${key}]`
    : `[data-hua-button-${key}="${value}"]`;
}

function button(...attributes: string[]): string {
  return `.hua-button${attributes.join("")}`;
}

export function generateButtonCss() {
  const enabled = `:not(${attr("disabled")})`;
  const gradient = button(attr("variant", "gradient"));
  const link = button(attr("variant", "link"));
  const autoSizeLink = link + attr("auto-size");
  const spinner = ".hua-button__spinner";
  const transitionDefault = HOVER_TRANSITIONS.none;
  const hoverEffects = ["springy", "scale", "glow", "slide"] as const;

  const rules = [
    rule(button(), {
      ...resolve("base"),
      ...resolve(`radius-${defaultVariants.rounded}`),
      transition: transitionDefault,
    }),
    ...Object.keys(variants.variant).map((variant) =>
      rule(button(attr("variant", variant)), {
        ...resolve(`variant-${variant}`),
        ...VARIANT_EXTRAS[variant],
        boxShadow: ELEVATION_SHADOWS.none,
      }),
    ),
    ...Object.keys(variants.size).map((size) =>
      rule(button(attr("size", size)), {
        ...resolve(`size-${size}`),
        borderRadius:
          BUTTON_SIZE_RADIUS[size as keyof typeof BUTTON_SIZE_RADIUS],
      }),
    ),
    rule(button(attr("full-width")), resolve("full-width")),
    rule(link, { ...BUTTON_LINK_STYLE, borderRadius: 0 }),
    rule(autoSizeLink, BUTTON_LINK_AUTO_SIZE),
    rule(`${autoSizeLink}:not(${attr("full-width")})`, { display: "inline" }),
    ...Object.keys(variants.rounded).map((rounded) =>
      rule(button(attr("rounded", rounded)), resolve(`radius-${rounded}`)),
    ),
    ...Object.entries(variants.shadow).map(([shadow]) =>
      rule(button(attr("shadow", shadow)), {
        boxShadow: ELEVATION_SHADOWS[shadow as keyof typeof variants.shadow],
      }),
    ),
    rule(gradient, { backgroundImage: gradientPresets.blue }),
    ...Object.entries(gradientPresets)
      .filter(([preset]) => preset !== "blue")
      .map(([preset, backgroundImage]) =>
        rule(gradient + attr("gradient", preset), { backgroundImage }),
      ),
    ...Object.entries(variants.variant).map(([variant]) =>
      rule(
        button(
          attr("variant", variant),
          enabled,
          ":focus-visible:not([data-hua-button-pointer])",
        ),
        getFocusRing(variant),
      ),
    ),
    rule(button(attr("pointer"), enabled, ":focus"), { outline: "none" }),
    ...Object.entries(VARIANT_HOVER).map(([variant, styles]) =>
      rule(button(attr("variant", variant), enabled, ":hover"), styles),
    ),
    rule(button(attr("disabled")), DISABLED_STYLES),
    rule(spinner, { display: "inline-flex" }),
    rule(`${spinner}:not([data-hua-icon-only])`, {
      marginLeft: "-4px",
      ...resolve("icon-left"),
    }),
    rule(`${spinner} > svg`, {
      animation: LOADING_SPIN,
      height: "16px",
      width: "16px",
    }),
    rule(`${spinner} > .hua-button__sr-only`, SR_ONLY),
    rule(".hua-button__icon-only", { display: "inline-flex" }),
    rule(".hua-button__icon-left", resolve("icon-left")),
    rule(".hua-button__icon-right", resolve("icon-right")),
  ];

  const motion = hoverEffects.flatMap((effect) => {
    const selector = button(attr("hover", effect));
    return [
      rule(selector, {
        transition: HOVER_TRANSITIONS[effect],
        ...(effect === "glow" ? {} : { willChange: "transform" }),
      }),
      rule(
        selector +
          enabled +
          ":hover" +
          (effect === "glow" ? ":not(:active)" : ""),
        HOVER_STYLES[effect],
      ),
      rule(selector + enabled + ":hover:active", ACTIVE_STYLES[effect]),
    ];
  });

  return [
    "@layer hua-ui.button {",
    ...rules.filter(Boolean),
    "  @media (prefers-reduced-motion: no-preference) {",
    ...motion.filter(Boolean).map((block) => block.replace(/^/gm, "  ")),
    "  }",
    "  @media (prefers-reduced-motion: reduce) {",
    `    :where(${spinner} > svg) { --hua-ui-loading-spin: none; }`,
    "  }",
    `  ${LOADING_SPIN_KEYFRAMES}`,
    "}",
  ].join("\n");
}

let cachedTheme: { version: number; id?: string; css?: string } | undefined;

/** Only configured tokens that differ from the package CSS reach the document. */
export function getButtonTheme() {
  const version = getDotConfigVersion();
  if (cachedTheme?.version === version) return cachedTheme;
  const overrides: Record<string, string> = {};
  for (const [name, source] of Object.entries(sources)) {
    const current = dot(source, { target: "web" });
    for (const [property, original] of Object.entries(defaultRules[name])) {
      const value = current[property];
      if (
        themeProperties.has(property) &&
        value !== undefined &&
        value !== original
      )
        overrides[variable(name, property)] = cssValue(property, value);
    }
  }
  if (Object.keys(overrides).length === 0) return (cachedTheme = { version });
  const css = rule('[data-hua-button-theme="scope"]', overrides);
  const id = scopedWebStyleId("hua-ui-button", css);
  return (cachedTheme = {
    version,
    id,
    css: `@layer hua-ui.button {\n${css.replace('"scope"', `"${id}"`)}\n}`,
  });
}
