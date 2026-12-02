import type { DotUserConfig } from "@hua-labs/dot";

export const UI_THEME_FOUNDATION_PREVIEW_VERSION = "0.2.0" as const;
export const UI_THEME_FOUNDATION_STATUS = "preview" as const;
export const UI_THEME_FOUNDATION_CSS_VAR_PREFIX = "--color" as const;
export const UI_THEME_FOUNDATION_RESOLVED_CSS_VAR_PREFIX =
  "--hua-ui-semantic" as const;
export const UI_THEME_FOUNDATION_LAYER_NAMES = ["brand", "app"] as const;
export const UI_THEME_FOUNDATION_SYSTEM_DARK_QUERY =
  "(prefers-color-scheme: dark)" as const;
export const UI_THEME_FOUNDATION_MODE_SELECTORS = {
  system: {
    light: ":root",
    dark: ":root:not(.light):not(.dark)",
  },
  forced: {
    light: ".light",
    dark: ".dark",
  },
} as const;

export const UI_THEME_FOUNDATION_SEMANTIC_TOKEN_NAMES = [
  "background",
  "foreground",
  "card",
  "card-foreground",
  "popover",
  "popover-foreground",
  "primary",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "accent-foreground",
  "destructive",
  "destructive-foreground",
  "success",
  "success-foreground",
  "warning",
  "warning-foreground",
  "info",
  "info-foreground",
  "border",
  "input",
  "ring",
] as const;

export const UI_THEME_FOUNDATION_MODES = ["light", "dark"] as const;

export type UIThemeFoundationSemanticTokenName =
  (typeof UI_THEME_FOUNDATION_SEMANTIC_TOKEN_NAMES)[number];
export type UIThemeFoundationMode = (typeof UI_THEME_FOUNDATION_MODES)[number];
export type UIThemeFoundationLayerName =
  (typeof UI_THEME_FOUNDATION_LAYER_NAMES)[number];
export type UIThemeFoundationCssVarName =
  `${typeof UI_THEME_FOUNDATION_CSS_VAR_PREFIX}-${UIThemeFoundationSemanticTokenName}`;
export type UIThemeFoundationResolvedCssVarName =
  `${typeof UI_THEME_FOUNDATION_RESOLVED_CSS_VAR_PREFIX}-${UIThemeFoundationSemanticTokenName}`;
export type UIThemeFoundationLayerCssVarName =
  `--hua-ui-${UIThemeFoundationLayerName}-${UIThemeFoundationSemanticTokenName}`;
export type UIThemeFoundationTokenValues = Record<
  UIThemeFoundationSemanticTokenName,
  string
>;
export type UIThemeFoundationTokenOverrides =
  Partial<UIThemeFoundationTokenValues>;
export type UIThemeFoundationModeOverrides = Partial<
  Record<UIThemeFoundationMode, UIThemeFoundationTokenOverrides>
>;
export type UIThemeFoundationLayers = Partial<
  Record<UIThemeFoundationLayerName, UIThemeFoundationModeOverrides>
>;
export type UIThemeFoundationCssVarMap = Record<
  UIThemeFoundationCssVarName,
  string
>;
export type UIThemeFoundationResolvedCssVarMap = Record<
  UIThemeFoundationResolvedCssVarName,
  string
>;
export type UIThemeFoundationLayerCssVarMap = Partial<
  Record<UIThemeFoundationLayerCssVarName, string>
>;
export type UIThemeFoundationSemanticColorMap = Record<
  UIThemeFoundationSemanticTokenName,
  string
>;
export type UIThemeFoundationDotConfigSeed = Pick<DotUserConfig, "theme">;

export interface UIThemeFoundationProjection {
  mode: UIThemeFoundationMode;
  tokens: UIThemeFoundationTokenValues;
  cssVars: UIThemeFoundationCssVarMap;
  dotConfigSeed: UIThemeFoundationDotConfigSeed;
}

export interface UIThemeFoundationPreview {
  version: typeof UI_THEME_FOUNDATION_PREVIEW_VERSION;
  status: typeof UI_THEME_FOUNDATION_STATUS;
  cssVarPrefix: typeof UI_THEME_FOUNDATION_CSS_VAR_PREFIX;
  semanticTokenNames: readonly UIThemeFoundationSemanticTokenName[];
  modes: readonly UIThemeFoundationMode[];
  layerNames: readonly UIThemeFoundationLayerName[];
  modeSelectors: typeof UI_THEME_FOUNDATION_MODE_SELECTORS;
  systemDarkQuery: typeof UI_THEME_FOUNDATION_SYSTEM_DARK_QUERY;
  presets: Readonly<
    Record<UIThemeFoundationMode, UIThemeFoundationTokenValues>
  >;
  cssVars: Readonly<Record<UIThemeFoundationMode, UIThemeFoundationCssVarMap>>;
  dotConfigSeed: UIThemeFoundationDotConfigSeed;
}

export interface StringifyThemeFoundationCssVarsOptions {
  selector?: string;
}

export const UI_THEME_FOUNDATION_LIGHT_VALUES = {
  background: "#eaf1f3",
  foreground: "#0a161a",
  card: "#f8f8f8",
  "card-foreground": "#0a161a",
  popover: "#ffffff",
  "popover-foreground": "#0a161a",
  primary: "#2b6cd6",
  "primary-foreground": "#ffffff",
  secondary: "#dae2e5",
  "secondary-foreground": "#0a161a",
  muted: "#dae2e5",
  "muted-foreground": "#62757b",
  accent: "#e7f0ff",
  "accent-foreground": "#1e54a8",
  destructive: "#ca2c22",
  "destructive-foreground": "#ffffff",
  success: "#00874c",
  "success-foreground": "#ffffff",
  warning: "#be7b00",
  "warning-foreground": "#ffffff",
  info: "#0079b1",
  "info-foreground": "#ffffff",
  border: "#bac6ca",
  input: "#bac6ca",
  ring: "#2b6cd6",
} as const satisfies UIThemeFoundationTokenValues;

export const UI_THEME_FOUNDATION_DARK_VALUES = {
  background: "#080a0e",
  foreground: "#eaf1f3",
  card: "#1c1c1e",
  "card-foreground": "#eaf1f3",
  popover: "#121418",
  "popover-foreground": "#eaf1f3",
  primary: "#4988f4",
  "primary-foreground": "#ffffff",
  secondary: "#1e2b30",
  "secondary-foreground": "#eaf1f3",
  muted: "#1e2b30",
  "muted-foreground": "#7c9096",
  accent: "#010a1c",
  "accent-foreground": "#d1e1ff",
  destructive: "#c9362d",
  "destructive-foreground": "#ffffff",
  success: "#0fa65f",
  "success-foreground": "#ffffff",
  warning: "#da9838",
  "warning-foreground": "#0a161a",
  info: "#0095d9",
  "info-foreground": "#ffffff",
  border: "#334247",
  input: "#334247",
  ring: "#4988f4",
} as const satisfies UIThemeFoundationTokenValues;

export function getThemeFoundationCssVars(
  mode: UIThemeFoundationMode,
  layers: Readonly<UIThemeFoundationLayers> = {},
): UIThemeFoundationCssVarMap {
  return toCssVarMap(resolveThemeFoundationTokenValues(mode, layers));
}

export function resolveThemeFoundationTokenValues(
  mode: UIThemeFoundationMode,
  layers: Readonly<UIThemeFoundationLayers> = {},
): UIThemeFoundationTokenValues {
  const values = copyTokenValues(
    mode === "dark"
      ? UI_THEME_FOUNDATION_DARK_VALUES
      : UI_THEME_FOUNDATION_LIGHT_VALUES,
  );

  for (const layerName of UI_THEME_FOUNDATION_LAYER_NAMES) {
    applyTokenOverrides(values, layers[layerName]?.[mode], layerName);
  }

  return values;
}

export function getThemeFoundationLayerCssVars(
  layer: UIThemeFoundationLayerName,
  overrides: Readonly<UIThemeFoundationTokenOverrides>,
): UIThemeFoundationLayerCssVarMap {
  assertKnownTokenOverrides(overrides, layer);

  const entries = UI_THEME_FOUNDATION_SEMANTIC_TOKEN_NAMES.flatMap((name) => {
    const value = overrides[name];
    return value === undefined
      ? []
      : ([[toLayerCssVarName(layer, name), value]] as const);
  });

  return Object.fromEntries(entries) as UIThemeFoundationLayerCssVarMap;
}

export function getThemeFoundationResolvedCssVars(
  mode: UIThemeFoundationMode,
): UIThemeFoundationResolvedCssVarMap {
  const baseValues =
    mode === "dark"
      ? UI_THEME_FOUNDATION_DARK_VALUES
      : UI_THEME_FOUNDATION_LIGHT_VALUES;
  const entries = UI_THEME_FOUNDATION_SEMANTIC_TOKEN_NAMES.map((name) => [
    toResolvedCssVarName(name),
    `var(${toLayerCssVarName("app", name)}, var(${toLayerCssVarName("brand", name)}, ${baseValues[name]}))`,
  ]);

  return Object.fromEntries(entries) as UIThemeFoundationResolvedCssVarMap;
}

export function getThemeFoundationProjection(
  mode: UIThemeFoundationMode,
  layers: Readonly<UIThemeFoundationLayers> = {},
): UIThemeFoundationProjection {
  const tokens = resolveThemeFoundationTokenValues(mode, layers);

  return {
    mode,
    tokens,
    cssVars: toCssVarMap(tokens),
    dotConfigSeed: getThemeFoundationDotConfigSeed(),
  };
}

export function stringifyThemeFoundationCssVars(
  cssVars: Readonly<Record<string, string>>,
  options: StringifyThemeFoundationCssVarsOptions = {},
): string {
  const selector = options.selector ?? ":root";
  const declarations = orderedCssVarNames(cssVars).map(
    (name) => `  ${name}: ${cssVars[name]};`,
  );

  return `${selector} {\n${declarations.join("\n")}\n}\n`;
}

export function getThemeFoundationDotConfigSeed(): UIThemeFoundationDotConfigSeed {
  return {
    theme: {
      semanticColors: toSemanticColorMap(),
    },
  };
}

export function getDefaultThemeFoundationPreview(): UIThemeFoundationPreview {
  return {
    version: UI_THEME_FOUNDATION_PREVIEW_VERSION,
    status: UI_THEME_FOUNDATION_STATUS,
    cssVarPrefix: UI_THEME_FOUNDATION_CSS_VAR_PREFIX,
    semanticTokenNames: [...UI_THEME_FOUNDATION_SEMANTIC_TOKEN_NAMES],
    modes: [...UI_THEME_FOUNDATION_MODES],
    layerNames: [...UI_THEME_FOUNDATION_LAYER_NAMES],
    modeSelectors: {
      system: { ...UI_THEME_FOUNDATION_MODE_SELECTORS.system },
      forced: { ...UI_THEME_FOUNDATION_MODE_SELECTORS.forced },
    },
    systemDarkQuery: UI_THEME_FOUNDATION_SYSTEM_DARK_QUERY,
    presets: {
      light: copyTokenValues(UI_THEME_FOUNDATION_LIGHT_VALUES),
      dark: copyTokenValues(UI_THEME_FOUNDATION_DARK_VALUES),
    },
    cssVars: {
      light: getThemeFoundationCssVars("light"),
      dark: getThemeFoundationCssVars("dark"),
    },
    dotConfigSeed: getThemeFoundationDotConfigSeed(),
  };
}

function applyTokenOverrides(
  target: UIThemeFoundationTokenValues,
  overrides: Readonly<UIThemeFoundationTokenOverrides> | undefined,
  layer: UIThemeFoundationLayerName,
): void {
  if (overrides === undefined) {
    return;
  }

  assertKnownTokenOverrides(overrides, layer);
  for (const name of UI_THEME_FOUNDATION_SEMANTIC_TOKEN_NAMES) {
    const value = overrides[name];
    if (value !== undefined) {
      target[name] = value;
    }
  }
}

function assertKnownTokenOverrides(
  overrides: Readonly<UIThemeFoundationTokenOverrides>,
  layer: UIThemeFoundationLayerName,
): void {
  const knownNames = new Set<string>(UI_THEME_FOUNDATION_SEMANTIC_TOKEN_NAMES);
  const unknownName = Object.keys(overrides).find(
    (name) => !knownNames.has(name),
  );
  if (unknownName !== undefined) {
    throw new TypeError(
      `Unknown UI theme foundation token in ${layer} layer: ${unknownName}`,
    );
  }
}

function copyTokenValues(
  values: Readonly<UIThemeFoundationTokenValues>,
): UIThemeFoundationTokenValues {
  return { ...values };
}

function toCssVarName(
  name: UIThemeFoundationSemanticTokenName,
): UIThemeFoundationCssVarName {
  return `${UI_THEME_FOUNDATION_CSS_VAR_PREFIX}-${name}`;
}

function toResolvedCssVarName(
  name: UIThemeFoundationSemanticTokenName,
): UIThemeFoundationResolvedCssVarName {
  return `${UI_THEME_FOUNDATION_RESOLVED_CSS_VAR_PREFIX}-${name}`;
}

function toLayerCssVarName(
  layer: UIThemeFoundationLayerName,
  name: UIThemeFoundationSemanticTokenName,
): UIThemeFoundationLayerCssVarName {
  return `--hua-ui-${layer}-${name}`;
}

function toCssVarMap(
  values: Readonly<UIThemeFoundationTokenValues>,
): UIThemeFoundationCssVarMap {
  const entries = UI_THEME_FOUNDATION_SEMANTIC_TOKEN_NAMES.map((name) => [
    toCssVarName(name),
    values[name],
  ]);

  return Object.fromEntries(entries) as UIThemeFoundationCssVarMap;
}

function toSemanticColorMap(): UIThemeFoundationSemanticColorMap {
  const entries = UI_THEME_FOUNDATION_SEMANTIC_TOKEN_NAMES.map((name) => [
    name,
    `var(${toCssVarName(name)})`,
  ]);

  return Object.fromEntries(entries) as UIThemeFoundationSemanticColorMap;
}

function orderedCssVarNames(
  cssVars: Readonly<Record<string, string>>,
): string[] {
  const preferred = UI_THEME_FOUNDATION_SEMANTIC_TOKEN_NAMES.map(toCssVarName);
  const known = preferred.filter((name) => name in cssVars);
  const extras = Object.keys(cssVars)
    .filter((name) => !preferred.includes(name as UIThemeFoundationCssVarName))
    .sort();

  return [...known, ...extras];
}
