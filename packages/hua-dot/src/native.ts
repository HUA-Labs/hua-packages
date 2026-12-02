import type { DeepReadonly } from "./immutable";
/**
 * Native-target entry point for React Native consumers.
 *
 * Usage:
 *   import { dot, dotMap } from '@hua-labs/dot/native';
 *   // or auto-resolved via "react-native" condition:
 *   import { dot } from '@hua-labs/dot';
 *
 * All calls go through the native adapter automatically — no need to pass { target: 'native' }.
 */
import type { DotOptions, RNStyleObject, DotStyleMap } from "./types";
import { dot as dotCore, dotMap as dotMapCore } from "./index";
import { hasSingleLineEllipsis, stripImportant } from "./adapters/shared";
import { _createDotVariants } from "./variants";
import type {
  DotVariantsConfig,
  DotVariantsFn as CoreDotVariantsFn,
  VariantShape,
} from "./variants";

/** dot() pre-bound to native target */
export function dot(
  input: string,
  options?: Omit<DotOptions, "target">,
): DeepReadonly<RNStyleObject> {
  return dotCore(input, { ...options, target: "native" });
}

/** Resolve Dot for a React Native Text host, keeping Text props outside style. */
export function dotText(input: string, options?: Omit<DotOptions, "target">) {
  const { numberOfLines, ...style } = dot(input, options);
  const webStyle = dotCore(input, { ...options, target: "web" });
  const textStyle: typeof style & { fontVariant?: ["tabular-nums"] } = style;
  if (stripImportant(webStyle.fontVariantNumeric ?? "") === "tabular-nums") {
    textStyle.fontVariant = ["tabular-nums"];
  }
  const lineClamp =
    typeof numberOfLines === "number" ? numberOfLines : undefined;
  const truncate =
    lineClamp === undefined &&
    style.overflow === "hidden" &&
    hasSingleLineEllipsis(webStyle);
  return {
    style: textStyle,
    numberOfLines: lineClamp ?? (truncate ? 1 : undefined),
    ellipsizeMode: truncate ? ("tail" as const) : undefined,
  };
}

/** dotMap() pre-bound to native target */
export function dotMap(
  input: string,
  options?: Omit<DotOptions, "target">,
): DeepReadonly<DotStyleMap<RNStyleObject>> {
  return dotMapCore(input, { ...options, target: "native" });
}

/** Variant output follows this entry's native target, like dot() and dotMap(). */
export function dotVariants<V extends VariantShape>(
  config: DotVariantsConfig<V>,
): DotVariantsFn<V> {
  return _createDotVariants(config, (input) => dot(input));
}

export type DotVariantsFn<V extends VariantShape> = CoreDotVariantsFn<
  V,
  RNStyleObject
>;

// Re-export everything else unchanged
export {
  createDotConfig,
  clearDotCache,
  dotCx,
  semanticVars,
  adaptNative,
  adaptWeb,
  DOT_AX_CATALOG_SCHEMA_VERSION,
  DOT_AX_CATALOG_SOURCE_PACKAGE,
  DOT_AX_TARGETS,
  DOT_AX_SURFACES,
  dotAxCatalog,
  getDotAxCatalog,
  _resetNativeWarnings,
} from "./index";

// Re-export all types
export type {
  StyleObject,
  DotToken,
  DotUserConfig,
  DotConfig,
  DotOptions,
  DotTarget,
  DotState,
  DotStyleMap,
  ResolverFn,
  ResolvedTokens,
  RNStyleObject,
  RNStyleValue,
  RNTransformEntry,
  RNShadowOffset,
} from "./types";

export type {
  DotAxCatalog,
  DotAxCatalogEntry,
  DotAxCategory,
  DotAxComposition,
  DotAxCompositionKind,
  DotAxSurface,
  DotAxSurfaceSupport,
  DotAxSurfaceSupportLevel,
  DotAxTarget,
  DotAxTargetSupport,
  DotAxTargetSupportMap,
} from "./index";

export type {
  VariantProps,
  DotVariantsConfig,
  CompoundVariant,
  VariantShape,
} from "./variants";
