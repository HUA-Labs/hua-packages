import {
  compileDotCSS,
  type DotCompileOptions,
  type DotInlineRule,
} from "./adapters/class";

export type DotWebLayer = "dot" | "dot-compat" | "dot-defaults";
export type DotWebVariantMode = NonNullable<DotCompileOptions["variantMode"]>;

export function wrapDotWebStyles(layer: DotWebLayer, css: string): string {
  return `@layer hua-ui.button, hua-ui.dot-touch, hua-ui.dot-compat, hua-ui.dot-defaults, hua-ui.dot;\n@layer hua-ui.${layer} {\n${css}\n}`;
}

/** Class identity, cascade and composite variables used by the web host. */
export function compileDotWebStyles(
  input: string,
  options: {
    layer?: "dot" | "dot-compat";
    variantMode?: DotWebVariantMode;
    inlinePadding?: boolean;
    projectInlineGap?: boolean;
    projectInlineBorder?: boolean;
  } = {},
  compile: typeof compileDotCSS = compileDotCSS,
) {
  const {
    layer = "dot",
    variantMode,
    inlinePadding,
    projectInlineGap,
    projectInlineBorder,
  } = options;
  const result = compile(input, {
    scope: layer,
    order: layer === "dot" ? "responsive" : "source",
    variantMode,
    inlinePadding,
    projectInlineGap,
    projectInlineBorder,
  });
  if (!result.css) return result;
  function scopeRules<P extends string>(rules: readonly DotInlineRule<P>[]) {
    return rules.map((rule) => ({
      ...rule,
      declarations: rule.declarations.map(
        ([property, value]) =>
          [property, value.replace(/--dot-c-/g, `--dot-c-${layer}-`)] as const,
      ),
    }));
  }
  return {
    ...result,
    ...(result.inlineGapRules
      ? { inlineGapRules: scopeRules(result.inlineGapRules) }
      : {}),
    ...(result.inlineBorderRules
      ? { inlineBorderRules: scopeRules(result.inlineBorderRules) }
      : {}),
    css: wrapDotWebStyles(
      layer,
      result.css.replace(/--dot-c-/g, `--dot-c-${layer}-`),
    ),
  };
}
