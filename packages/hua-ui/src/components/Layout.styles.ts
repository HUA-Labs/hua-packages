import { createDot, dot, getDotConfigVersion } from "@hua-labs/dot";
import { scopedWebStyleId } from "../lib/scoped-web-style";
import { GRID_LAYOUT_POLICY } from "./grid-layout-policy";
import {
  GRID_POLICY_ATTR,
  GRID_CSS_RESPONSIVE_ATTR,
  gridResponsiveCss,
} from "./grid-responsive-css";
import {
  containerRecipe,
  gridAxisGaps,
  gridRecipe,
  stackRecipe,
  stackSpacing,
  stackDefaultSpacing,
} from "./layout-recipes";

export const LAYOUT_LAYER = "hua-ui.layout";
export const LAYOUT_THEME_ATTR = "data-hua-layout-theme";

const defaultDot = createDot();

function cssProperty(property: string) {
  return property.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

function cssValue(value: string | number) {
  return typeof value === "number" && value !== 0
    ? `${value}px`
    : String(value);
}

function rule(selector: string, style: Record<string, string | number>) {
  const declarations = Object.entries(style).map(
    ([property, value]) => `    ${property}: ${cssValue(value)};`,
  );
  return `  ${selector} {\n${declarations.join("\n")}\n  }`;
}

const themedRules = [
  [".hua-container", "container-base", containerRecipe.base],
  ...Object.entries(containerRecipe.variants.size).map(([name, source]) => [
    variantSelector(
      "container",
      "size",
      name,
      containerRecipe.defaultVariants.size,
    ),
    `container-size-${name}`,
    source,
  ]),
  ...Object.entries(containerRecipe.variants.padding)
    .filter(([, source]) => source)
    .map(([name, source]) => [
      variantSelector(
        "container",
        "padding",
        name,
        containerRecipe.defaultVariants.padding,
      ),
      `container-padding-${name}`,
      source,
    ]),
  ...Object.entries(gridRecipe.variants.gap).map(([name, source]) => [
    variantSelector("grid", "gap", name, gridRecipe.defaultVariants.gap),
    `grid-gap-${name}`,
    source,
  ]),
].map(([selector, name, source]) => ({
  selector,
  name,
  source,
  defaults: defaultDot.dot(source),
}));

function defaultRule(selector: string, style: Record<string, string | number>) {
  return rule(`:where(${selector})`, style);
}

function variantSelector(
  component: string,
  axis: string,
  selected: string,
  defaultValue: string,
) {
  const attribute = `data-hua-${component}-${axis}`;
  return selected === defaultValue
    ? `.hua-${component}:not([${attribute}])`
    : `.hua-${component}[${attribute}="${selected}"]`;
}

function variable(name: string, property: string) {
  return `--hua-layout-${name}-${cssProperty(property)}`;
}

export function generateLayoutCss() {
  const responsive = `.hua-grid[${GRID_CSS_RESPONSIVE_ATTR}]`;
  const fixed = `:not([${GRID_CSS_RESPONSIVE_ATTR}]):not([${GRID_POLICY_ATTR}])`;
  const rules = [
    ...Object.entries(stackRecipe.defaultVariants).flatMap(
      ([key, defaultValue]) => {
        const axis = key as keyof typeof stackRecipe.variants;
        return Object.entries(stackRecipe.variants[axis]).map(
          ([name, source]) =>
            defaultRule(
              variantSelector("stack", axis, name, defaultValue),
              Object.fromEntries(
                Object.entries(defaultDot.dot(source)).map(
                  ([property, value]) => [cssProperty(property), value],
                ),
              ),
            ),
        );
      },
    ),
    ...Object.entries(stackSpacing).map(([name, gap]) =>
      defaultRule(
        variantSelector("stack", "spacing", name, stackDefaultSpacing),
        {
          gap:
            name === "none" ? gap : `var(--hua-ui-stack-gap-${name}, ${gap})`,
        },
      ),
    ),
    defaultRule(".hua-stack[data-hua-stack-wrap]", { "flex-wrap": "wrap" }),
    defaultRule(".hua-container:not([data-hua-container-uncentered])", {
      "margin-left": "auto",
      "margin-right": "auto",
    }),
    defaultRule(".hua-grid", { display: "grid" }),
    ...themedRules.map(({ selector, name, defaults }) =>
      defaultRule(
        selector,
        Object.fromEntries(
          Object.entries(defaults).flatMap(([property, value]) => {
            const token = variable(name, property);
            return [
              [token, "initial"],
              [cssProperty(property), `var(${token}, ${cssValue(value)})`],
            ];
          }),
        ),
      ),
    ),
    ...Object.entries(gridAxisGaps).flatMap(([name, gap]) => [
      defaultRule(`.hua-grid[data-hua-grid-gap-x="${name}"]`, {
        "column-gap": gap,
      }),
      defaultRule(`.hua-grid[data-hua-grid-gap-y="${name}"]`, {
        "row-gap": gap,
      }),
    ]),
    ...Array.from({ length: GRID_LAYOUT_POLICY.maxColumns }, (_, index) => {
      const columns = index + 1;
      const selector =
        columns === 1
          ? ".hua-grid:not([data-hua-grid-cols])"
          : `.hua-grid[data-hua-grid-cols="${columns}"]`;
      return [
        defaultRule(selector, {
          "--hua-ui-grid-columns": String(columns),
          "--hua-ui-grid-medium-columns": String(
            Math.min(columns, GRID_LAYOUT_POLICY.mediumMaxColumns),
          ),
        }),
        defaultRule(selector + fixed, {
          "grid-template-columns": `repeat(${columns}, minmax(0, 1fr))`,
        }),
      ].join("\n");
    }),
    gridResponsiveCss(`:where(${responsive})`).replace(/^/gm, "  "),
  ];

  return [`@layer ${LAYOUT_LAYER} {`, ...rules, "}"].join("\n");
}

let cachedTheme: { version: number; id?: string; css?: string } | undefined;

export function getLayoutTheme() {
  const version = getDotConfigVersion();
  if (cachedTheme?.version === version) return cachedTheme;
  const overrides: Record<string, string> = {};
  for (const { name, source, defaults } of themedRules) {
    const styles = dot(source);
    for (const [property, original] of Object.entries(defaults)) {
      const value = styles[property];
      if (value !== undefined && value !== original) {
        overrides[variable(name, property)] = cssValue(value);
      }
    }
  }
  if (Object.keys(overrides).length === 0) return (cachedTheme = { version });
  const css = rule(`[${LAYOUT_THEME_ATTR}="scope"]`, overrides);
  const id = scopedWebStyleId("hua-ui-layout", css);
  return (cachedTheme = {
    version,
    id,
    css: `@layer ${LAYOUT_LAYER} {\n${css.replace('"scope"', `"${id}"`)}\n}`,
  });
}
