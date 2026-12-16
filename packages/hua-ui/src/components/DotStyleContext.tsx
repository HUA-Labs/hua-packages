"use client";

import { componentLayers } from "../lib/web-layers";
import {
  createContext,
  useContext,
  useMemo,
  type CSSProperties,
  type PropsWithChildren,
} from "react";
import { getDotConfigVersion } from "@hua-labs/dot";
import {
  compileDotWebStyles,
  wrapDotWebStyles,
  dotClass,
  type DotCompileOptions,
} from "@hua-labs/dot/class";
import { joinWebClassNames } from "../lib/web-classname";
import { scopedWebStyleId } from "../lib/scoped-web-style";

const DotStyleContext = createContext(false);

export const webDotLayerCss: typeof wrapDotWebStyles = (layer, css) =>
  componentLayers(wrapDotWebStyles(layer, css));

export function DotStylesProvider({ children }: PropsWithChildren) {
  return (
    <DotStyleContext.Provider value={true}>{children}</DotStyleContext.Provider>
  );
}

function compileWebDot(
  input: string,
  layer: "dot" | "dot-compat",
  variantMode?: DotCompileOptions["variantMode"],
  inlinePadding?: boolean,
  projectInlineGap?: boolean,
  projectInlineBorder?: boolean,
) {
  const { className, css, inlineGapRules, inlineBorderRules } =
    compileDotWebStyles(input, {
      layer,
      variantMode,
      inlinePadding,
      projectInlineGap,
      projectInlineBorder,
    });
  if (!css)
    return { className, inlineGapRules, inlineBorderRules, resource: null };
  // Each complete rule bundle is one React stylesheet resource. React owns
  // request and stream deduplication as well as client navigation insertion.
  const href = scopedWebStyleId("hua-dot", css);
  return {
    className,
    inlineGapRules,
    inlineBorderRules,
    resource: (
      <style href={href} precedence="hua-ui">
        {componentLayers(css)}
      </style>
    ),
  };
}

export function hasLayerRollback(style?: CSSProperties) {
  return Object.values(style ?? {}).some(
    (value) =>
      typeof value === "string" &&
      /^revert-layer(?:\s*!important)?$/i.test(value.trim()),
  );
}

function canUseWebRules(style?: CSSProperties) {
  return (
    style?.all == null &&
    !Object.values(style ?? {}).some((value) => value == null || value === "")
  );
}

export function useDotStylesEnabled() {
  return useContext(DotStyleContext);
}

export function canUseWebDotRules(
  dot: string | undefined,
  classDot: string | undefined,
  style: CSSProperties | undefined,
  childStyle?: CSSProperties,
) {
  return (
    canUseWebRules(style) &&
    canUseWebRules(childStyle) &&
    !dot?.includes("!") &&
    !classDot?.includes("!")
  );
}

export function useWebDotStyles(
  dot: string | undefined,
  classDot: string | undefined,
  style: CSSProperties | undefined,
  variantMode?: DotCompileOptions["variantMode"],
  childStyle?: CSSProperties,
  options?: Pick<
    DotCompileOptions,
    "inlinePadding" | "projectInlineGap" | "projectInlineBorder"
  >,
) {
  const inlinePadding = options?.inlinePadding;
  const projectInlineGap = options?.projectInlineGap;
  const projectInlineBorder = options?.projectInlineBorder;
  const enabled =
    useDotStylesEnabled() &&
    canUseWebDotRules(dot, classDot, style, childStyle);
  const configVersion = getDotConfigVersion();
  const rules = useMemo(
    () =>
      enabled && dot
        ? compileWebDot(
            dot,
            "dot",
            variantMode,
            inlinePadding,
            projectInlineGap,
            projectInlineBorder,
          )
        : null,
    [
      enabled,
      dot,
      variantMode,
      inlinePadding,
      projectInlineGap,
      projectInlineBorder,
      configVersion,
    ],
  );
  const compat = useMemo(
    () => (enabled && classDot ? compileWebDot(classDot, "dot-compat") : null),
    [enabled, classDot, configVersion],
  );
  const compatName = useMemo(
    () => compat?.className ?? (classDot ? dotClass(classDot) : undefined),
    [classDot, compat],
  );
  return {
    enabled,
    inlineGapRules: rules?.inlineGapRules,
    inlineBorderRules: rules?.inlineBorderRules,
    configVersion,
    hasDotRules: Boolean(rules?.resource),
    className: joinWebClassNames(compatName, rules?.className),
    resources: (
      <>
        {compat?.resource}
        {rules?.resource}
      </>
    ),
  };
}
