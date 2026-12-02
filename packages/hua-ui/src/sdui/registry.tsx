"use client";

/**
 * SDUI Component Registry
 *
 * 컴포넌트 타입 문자열 → 실제 React 컴포넌트 매핑
 * dot 기반 cross-platform 스타일링
 */

import React, { useCallback, useMemo, useState } from "react";
import { parse } from "@hua-labs/dot";
import type { SDUIComponentRegistry } from "./types";
import type { SDUIWebStyleHostResolver } from "./manifest";
import { resolveConstraints } from "./constraints";
import {
  canUseWebDotRules,
  hasLayerRollback,
  useDotStylesEnabled,
} from "../components/DotStyleContext";
import { resolveDot, mergeStyles } from "../hooks/useDotMap";
import { useInlineWebDotStyle } from "../components/useInlineWebDotStyle";
import { gapStyleForOwnership } from "../components/useResolvedGapStyle";

// hua-ui primitives (dot 지원)
import { Box as PrimitiveBox } from "../components/Box";
import { Text as PrimitiveText } from "../components/Text";

// 기본 컴포넌트들
import { Button } from "../components/Button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "../components/Card";
import { Badge, badgeVariantStyles } from "../components/Badge";
import { Avatar, AvatarImage, AvatarFallback } from "../components/Avatar";
import { Container } from "../components/Container";
import { Input } from "../components/Input";
import { Textarea } from "../components/Textarea";
import { Label } from "../components/Label";
import { Checkbox, type CheckboxProps } from "../components/Checkbox";
import { Switch, type SwitchProps } from "../components/Switch";
import { type InputProps } from "../components/Input";
import { type TextareaProps } from "../components/Textarea";
import { Skeleton } from "../components/Skeleton";
import { Progress } from "../components/Progress";
import {
  Alert,
  resolveAlertContainerStyle,
  type AlertProps,
} from "../components/Alert";
import { Icon } from "../components/Icon";
import { isIconRecipeSize } from "../components/Icon/Icon";
import type { IconName } from "../lib/icons";

// Advanced 컴포넌트들
import { HeroSection } from "../components/HeroSection";
import { ScrollProgress } from "../components/ScrollProgress";

// Batch A1 — Layout
import { Stack } from "../components/Stack";
import { Panel } from "../components/Panel";
import { SectionHeader } from "../components/SectionHeader";
import { ComponentLayout } from "../components/ComponentLayout";
import { Pressable } from "../components/Pressable";

// Batch A2 — Navigation
import { Breadcrumb } from "../components/Breadcrumb";
import { Pagination } from "../components/Pagination";
import { Navigation } from "../components/Navigation";
import { PageNavigation } from "../components/PageNavigation";
import { DotNav } from "../components/advanced/DotNav";
import type { DotNavItem } from "../components/advanced/DotNav";

// Batch A3 — Display
import { FeatureCard } from "../components/FeatureCard";
import { InfoCard } from "../components/InfoCard";
import { StatsPanel } from "../components/StatsPanel";
import type { StatsPanelItem } from "../components/StatsPanel";
import { LanguageToggle } from "../components/LanguageToggle";
import { ThemeToggle } from "../components/ThemeToggle";

// Batch A4 — Overlay
import { Modal } from "../components/Modal";
import { Tooltip } from "../components/Tooltip";
import { Popover } from "../components/Popover";
import { Drawer } from "../components/Drawer";
import { BottomSheet } from "../components/BottomSheet";

// Interactive 컴포넌트들
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "../components/Accordion";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "../components/Tabs";

// ── Helpers ──────────────────────────────────────────────

/** dot 토큰 조합 (falsy 자동 필터) */
function buildDot(...parts: (string | false | undefined | null)[]): string {
  return parts.filter(Boolean).join(" ");
}

const justifyDot: Record<string, string> = {
  start: "justify-start",
  center: "justify-center",
  end: "justify-end",
  between: "justify-between",
};
const alignDot: Record<string, string> = {
  start: "items-start",
  center: "items-center",
  end: "items-end",
  stretch: "items-stretch",
};
const textAlignDot = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
  inherit: "",
};

type TextAlign = keyof typeof textAlignDot;

/** 임의값 style props → CSSProperties */
function buildCustomStyle(
  base: React.CSSProperties | undefined,
  overrides: {
    backgroundColor?: string;
    padding?: string | number;
    margin?: string | number;
    borderRadius?: string | number;
    border?: string;
  },
): React.CSSProperties | undefined {
  const s: React.CSSProperties = {
    ...base,
    ...(overrides.backgroundColor && {
      backgroundColor: overrides.backgroundColor,
    }),
    ...(overrides.padding !== undefined && {
      padding:
        typeof overrides.padding === "number"
          ? `${overrides.padding}px`
          : overrides.padding,
    }),
    ...(overrides.margin !== undefined && {
      margin:
        typeof overrides.margin === "number"
          ? `${overrides.margin}px`
          : overrides.margin,
    }),
    ...(overrides.borderRadius !== undefined && {
      borderRadius:
        typeof overrides.borderRadius === "number"
          ? `${overrides.borderRadius}px`
          : overrides.borderRadius,
    }),
    ...(overrides.border && { border: overrides.border }),
  };
  return Object.keys(s).length > 0 ? s : undefined;
}

/** 타이포그래피 style props */
interface TypographyStyleProps {
  fontSize?: string;
  lineHeight?: string;
  fontWeight?: string;
  letterSpacing?: string;
}

function buildTypoStyle(
  base: React.CSSProperties | undefined,
  t: TypographyStyleProps,
): React.CSSProperties | undefined {
  const extra: React.CSSProperties = {};
  if (t.fontSize) extra.fontSize = t.fontSize;
  if (t.lineHeight) extra.lineHeight = t.lineHeight;
  if (t.fontWeight) extra.fontWeight = t.fontWeight;
  if (t.letterSpacing) extra.letterSpacing = t.letterSpacing;
  if (Object.keys(extra).length === 0) return base;
  return base ? { ...base, ...extra } : extra;
}

// ── Layout ──────────────────────────────────────────────

const Box: React.FC<{
  justify?: "start" | "center" | "end" | "between";
  align?: "start" | "center" | "end" | "stretch";
  backgroundColor?: string;
  padding?: string | number;
  margin?: string | number;
  borderRadius?: string | number;
  border?: string;
  dot?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}> = ({
  children,
  justify,
  align,
  style,
  backgroundColor,
  padding,
  margin,
  borderRadius,
  border,
  dot: dotProp,
  ...rest
}) => (
  <PrimitiveBox
    dot={buildDot(
      (justify || align) && "flex",
      justify && justifyDot[justify],
      align && alignDot[align],
      dotProp,
    )}
    style={buildCustomStyle(style, {
      backgroundColor,
      padding,
      margin,
      borderRadius,
      border,
    })}
    {...rest}
  >
    {children}
  </PrimitiveBox>
);

const Spacer: React.FC<{ size?: number; dot?: string }> = ({
  size = 16,
  dot: dotProp,
}) => (
  <PrimitiveBox
    dot={buildDot("shrink-0", dotProp)}
    style={{ width: size, height: size }}
  />
);

const Flex: React.FC<{
  direction?: "row" | "column";
  gap?: number;
  justify?: "start" | "center" | "end" | "between";
  align?: "start" | "center" | "end" | "stretch" | "baseline";
  backgroundColor?: string;
  padding?: string | number;
  dot?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}> = ({
  children,
  direction = "row",
  gap = 0,
  justify = "start",
  align = "stretch",
  style,
  backgroundColor,
  padding,
  dot: dotProp,
  ...rest
}) => (
  <PrimitiveBox
    dot={buildDot(
      "flex",
      direction === "column" && "flex-col",
      gap > 0 && `gap-${gap}`,
      justifyDot[justify],
      align === "baseline" ? "items-baseline" : alignDot[align],
      dotProp,
    )}
    style={buildCustomStyle(style, { backgroundColor, padding })}
    {...rest}
  >
    {children}
  </PrimitiveBox>
);

const Grid: React.FC<{
  cols?: number;
  gap?: number;
  backgroundColor?: string;
  padding?: string | number;
  dot?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}> = ({
  children,
  cols = 1,
  gap = 4,
  style,
  backgroundColor,
  padding,
  dot: dotProp,
  ...rest
}) => (
  <PrimitiveBox
    dot={buildDot(
      "grid",
      `grid-cols-${cols}`,
      gap > 0 && `gap-${gap}`,
      dotProp,
    )}
    style={buildCustomStyle(style, { backgroundColor, padding })}
    {...rest}
  >
    {children}
  </PrimitiveBox>
);

const Section: React.FC<{
  dot?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}> = ({ children, dot: dotProp, ...rest }) => (
  <PrimitiveBox as="section" dot={buildDot("py-10", dotProp)} {...rest}>
    {children}
  </PrimitiveBox>
);

const Divider: React.FC<
  React.HTMLAttributes<HTMLHRElement> & {
    dot?: string;
  }
> = ({ dot: dotProp, style, className, ...rest }) => {
  const { resources, ...host } = useInlineWebDotStyle(
    resolveDot("border-border"),
    dotProp,
    className,
    style,
    undefined,
    { gapOwner: true },
  );
  return (
    <>
      {resources}
      <hr {...host} {...rest} />
    </>
  );
};

// ── Typography ──────────────────────────────────────────

const variantDotMap: Record<string, string> = {
  body: "text-foreground",
  muted: "text-muted-foreground text-sm",
  lead: "text-xl text-muted-foreground",
};

const Text: React.FC<
  {
    variant?: "body" | "muted" | "lead";
    align?: TextAlign;
    dot?: string;
    style?: React.CSSProperties;
    children?: React.ReactNode;
  } & TypographyStyleProps
> = ({
  children,
  variant = "body",
  align = "center",
  style,
  fontSize,
  lineHeight,
  fontWeight,
  letterSpacing,
  dot: dotProp,
  ...rest
}) => (
  <PrimitiveText
    as="p"
    dot={buildDot(variantDotMap[variant], textAlignDot[align], dotProp)}
    style={buildTypoStyle(style, {
      fontSize,
      lineHeight,
      fontWeight,
      letterSpacing,
    })}
    {...rest}
  >
    {children}
  </PrimitiveText>
);

type HeadingProps = {
  align?: TextAlign;
  dot?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
} & TypographyStyleProps;

const H1: React.FC<HeadingProps> = ({
  children,
  align = "center",
  style,
  fontSize,
  lineHeight,
  fontWeight,
  letterSpacing,
  dot: dotProp,
  ...rest
}) => (
  <PrimitiveText
    as="h1"
    dot={buildDot("text-4xl font-bold", textAlignDot[align], dotProp)}
    style={buildTypoStyle(style, {
      fontSize,
      lineHeight,
      fontWeight,
      letterSpacing,
    })}
    {...rest}
  >
    {children}
  </PrimitiveText>
);

// Badge binds only these string fallbacks (plus numeric opacity) to variables.
const badgeMappedSlots = new Set([
  "backgroundColor",
  "borderColor",
  "boxShadow",
  "color",
  "opacity",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
]);

// Identity, not the persisted name, selects the shared Card styling contract.
const cardWebStyleHosts = [
  [Card, "Card", "div"],
  [CardHeader, "CardHeader", "div"],
  [CardTitle, "CardTitle", "h3"],
  [CardDescription, "CardDescription", "p"],
  [CardContent, "CardContent", "div"],
  [CardFooter, "CardFooter", "div"],
] as const;

function resolveRegisteredInteractionHost(
  registry: SDUIComponentRegistry,
  node: Parameters<SDUIWebStyleHostResolver>[0],
) {
  const adapter = registry[node.type];
  const card = cardWebStyleHosts.some(([component]) => component === adapter);
  const shell = adapter === Header || adapter === Spacer;
  if (!card && !shell) return undefined;
  // Header's inner Box retains DOM ancestry; Spacer ignores its own inert prop.
  // Neither fact depends on whether the authored style can be resolved yet.
  const inert = adapter === Spacer ? undefined : node.props?.inert;
  return {
    family: card ? ("Card" as const) : ("Box" as const),
    inert:
      inert === true
        ? ("present" as const)
        : inert == null || inert === false
          ? ("absent" as const)
          : undefined,
  };
}

/** Preview context for registered Web hosts, including the V1 inline panels. */
export function useSDUIWebStyleHost(
  registry: SDUIComponentRegistry,
  stylesheetAvailable?: boolean,
): SDUIWebStyleHostResolver {
  const providerEnabled = useDotStylesEnabled();
  const resolve = useCallback<SDUIWebStyleHostResolver>(
    (node, source) => {
      const adapter = registry[node.type];
      // These adapters send dot to their panel, but style/class/data props
      // stay on its display:contents wrapper. The panel evaluates dot with its
      // own useBreakpoint, even without a provider or stylesheet.
      if (adapter === SDUIDrawer || adapter === SDUIBottomSheet) {
        return source.includes("{{")
          ? undefined
          : {
              host: adapter === SDUIDrawer ? "Drawer" : "BottomSheet",
              mode: "inline",
            };
      }
      if (adapter === Button) {
        // Button sends variant-bearing caller Dot to resolveDot even with WebStylesProvider.
        if (
          !node.props?.asChild &&
          !node.props?.href &&
          !source.includes("{{") &&
          parse(source).some(({ variants }) => variants.length > 0)
        )
          return { host: "Button", mode: "inline" };
        return undefined;
      }
      const cardHost = cardWebStyleHosts.find(
        ([component]) => component === adapter,
      );
      if (cardHost) {
        const [, host, tag] = cardHost;
        // Parts use the same selector/inline contract, without Card's animation mode.
        const { style: rawStyle, classDot } = node.props ?? {};
        const animated = adapter === Card ? node.props?.animated : undefined;
        if (
          (rawStyle != null &&
            (typeof rawStyle !== "object" || Array.isArray(rawStyle))) ||
          [source, animated, classDot, ...Object.values(rawStyle ?? {})].some(
            (value) => typeof value === "string" && value.includes("{{"),
          )
        )
          return undefined;
        const style = {
          ...rawStyle,
          ...(node.constraints && resolveConstraints(node.constraints).style),
        };
        const inline =
          !providerEnabled ||
          !!animated ||
          !!classDot ||
          hasLayerRollback(style) ||
          !canUseWebDotRules(source, undefined, style);
        const interaction = {
          inert: resolveRegisteredInteractionHost(registry, node)?.inert,
        };
        if (inline) return { host, mode: "inline", tag, interaction };
        if (!stylesheetAvailable) return undefined;
        return {
          host,
          mode: "css",
          tag,
          overriddenProperties: Object.entries(mergeStyles(style))
            .filter(([, value]) =>
              typeof value === "string"
                ? !!value.trim()
                : Number.isFinite(value),
            )
            .map(([property]) => property),
          writingMode: style.writingMode,
          direction: style.direction,
          interaction,
        };
      }
      if (adapter === SDUITextarea || adapter === SDUIInput) {
        // Both adapters forward merged style and Dot to the native field.
        const host = adapter === SDUIInput ? "Input" : "Textarea";
        const rawStyle = node.props?.style;
        if (
          source.includes("{{") ||
          (rawStyle != null &&
            (typeof rawStyle !== "object" || Array.isArray(rawStyle))) ||
          Object.values(rawStyle ?? {}).some(
            (value) => typeof value === "string" && value.includes("{{"),
          )
        )
          return undefined;
        const style = {
          ...rawStyle,
          ...(node.constraints && resolveConstraints(node.constraints).style),
        };
        if (!providerEnabled || !canUseWebDotRules(source, undefined, style))
          return { host, mode: "inline" };
        if (!stylesheetAvailable || hasLayerRollback(style)) return undefined;
        return {
          host,
          mode: "css",
          // React clears boolean style values; numeric zero is a declaration.
          overriddenProperties: Object.entries(mergeStyles(style))
            .filter(([, value]) =>
              typeof value === "string"
                ? !!value.trim()
                : Number.isFinite(value),
            )
            .map(([property]) => property),
          writingMode: style.writingMode,
          direction: style.direction,
        };
      }
      if (adapter === SDUIIcon) {
        const { size = 24, className, style: rawStyle } = node.props ?? {};
        if (
          [
            source,
            size,
            className,
            rawStyle,
            ...Object.values(rawStyle ?? {}),
          ].some(
            (value) => typeof value === "string" && value.includes("{{"),
          ) ||
          (typeof size !== "number" && typeof size !== "string")
        )
          return undefined;
        const style = {
          ...iconWrapperStyle(rawStyle),
          ...(node.constraints && resolveConstraints(node.constraints).style),
        };
        if (
          !providerEnabled ||
          (typeof className === "string" && !!className) ||
          !isIconRecipeSize(size) ||
          hasLayerRollback(style) ||
          !canUseWebDotRules(source, undefined, style)
        )
          return { host: "Icon", mode: "inline" };
        return stylesheetAvailable
          ? {
              host: "Icon",
              mode: "css",
              overriddenProperties: Object.keys(mergeStyles(style)),
              writingMode: style.writingMode,
              direction: style.direction,
            }
          : undefined;
      }
      if (adapter === SDUITabs || adapter === SDUIAccordion) {
        // These data adapters forward only resolved Dot to the public root.
        if (source.includes("{{")) return undefined;
        const host = adapter === SDUITabs ? "Tabs" : "Accordion";
        if (
          !providerEnabled ||
          !canUseWebDotRules(source, undefined, undefined)
        )
          return { host, mode: "inline" };
        return stylesheetAvailable ? { host, mode: "css" } : undefined;
      }
      if (adapter === SDUIModal) {
        // Only dot reaches Modal's fullscreen root. style/class/data/slotProps
        // stay on the V1 wrapper, not the overlay or dialog. The root resolves
        // caller Dot once; unlike Drawer it does not observe breakpoints inline.
        // The root is a nonfocusable div; wrapper tabindex is not forwarded.
        if (source.includes("{{")) return undefined;
        if (
          !providerEnabled ||
          !canUseWebDotRules(source, undefined, undefined)
        )
          return { host: "Modal", mode: "inline" };
        if (!stylesheetAvailable) return undefined;
        const inline = mergeStyles(resolveDot(source));
        return {
          host: "Modal",
          mode: "css",
          disabledAttribute: "absent",
          // useModalHostStyle(root) binds string fallbacks, not numbers.
          // Root has no panel preset or forwarded caller style to override them.
          mappedProperties: Object.entries(inline)
            .filter(
              ([key, value]) =>
                typeof value === "string" && !key.startsWith("--"),
            )
            .map(([key]) => key),
          inlineProperties: Object.keys(inline),
        };
      }
      const usesText =
        adapter === Text ||
        adapter === H1 ||
        adapter === H2 ||
        adapter === H3 ||
        adapter === H4;
      const usesLayoutBox = adapter === Flex || adapter === Grid;
      const usesSection = adapter === Section;
      const usesHeader = adapter === Header;
      const usesSpacer = adapter === Spacer;
      const usesBoxShell = usesSection || usesHeader || usesSpacer;
      const usesNativeBox = usesLayoutBox || usesBoxShell;
      const host =
        adapter === Box || usesNativeBox
          ? "Box"
          : usesText
            ? "Text"
            : adapter === Label
              ? "Label"
              : adapter === Badge
                ? "Badge"
                : adapter === Alert
                  ? "Alert"
                  : adapter === Divider
                    ? "Divider"
                    : undefined;
      if (!host) return undefined;
      if (!providerEnabled && host !== "Text" && !usesBoxShell)
        return { host, mode: "inline" };

      // Spacer consumes only size and Dot. Authored style, constraints, classDot,
      // as and interaction attributes never reach its PrimitiveBox.
      const spacerSize = node.props?.size === undefined ? 16 : node.props.size;
      if (
        usesSpacer &&
        typeof spacerSize === "string" &&
        spacerSize.includes("{{")
      )
        return undefined;
      const hostProps: Record<string, unknown> = usesSpacer
        ? { style: { width: spacerSize, height: spacerSize } }
        : (node.props ?? {});
      const props = hostProps as HeadingProps &
        React.ComponentProps<typeof Box> &
        React.ComponentProps<typeof Badge> & { classDot?: string };
      // These hosts consume dot/style directly, not the adapters' classDot input.
      const mappedInline =
        host === "Label" ||
        host === "Badge" ||
        host === "Alert" ||
        host === "Divider";
      const classDot = mappedInline ? undefined : props.classDot;
      if (classDot != null && typeof classDot !== "string") {
        return undefined;
      }
      // Keep whole-style uncertainty before either adapter spreads its input.
      if ((usesNativeBox || host === "Text") && typeof props.style === "string")
        return undefined;
      // Renderer merges constraints before the adapter's convenience props.
      let layoutStyle = props.style;
      if (usesNativeBox && !usesSpacer && node.constraints) {
        const constraintStyle = resolveConstraints(node.constraints).style;
        if (Object.keys(constraintStyle).length)
          layoutStyle = { ...layoutStyle, ...constraintStyle };
      }
      // Flex/Grid consume only these two convenience style props.
      let style = usesBoxShell
        ? layoutStyle
        : usesLayoutBox
          ? buildCustomStyle(layoutStyle, {
              backgroundColor: props.backgroundColor,
              padding: props.padding,
            })
          : host === "Box"
            ? buildCustomStyle(props.style, props)
            : host === "Text"
              ? buildTypoStyle(props.style, props)
              : props.style;
      if (
        providerEnabled &&
        [source, classDot, style, ...Object.values(style ?? {})].some(
          (value) => typeof value === "string" && value.includes("{{"),
        )
      ) {
        return undefined;
      }
      if (host === "Divider" && node.constraints) {
        // Same final merge as SDUIRenderer, after binding resolution. Do not
        // hide an unresolved authored style by spreading it before the guard.
        const constraintStyle = resolveConstraints(node.constraints).style;
        if (Object.keys(constraintStyle).length)
          style = { ...style, ...constraintStyle };
      }
      const inline =
        !providerEnabled ||
        (mappedInline && hasLayerRollback(style)) ||
        !canUseWebDotRules(source, classDot, style);
      if (host === "Text") {
        if (!inline && !stylesheetAvailable) return undefined;
        const overriddenProperties = Object.entries(mergeStyles(style))
          .filter(
            ([, value]) =>
              typeof value === "number" ||
              (typeof value === "string" && value !== ""),
          )
          .map(([key]) => key);
        return { host, mode: inline ? "inline" : "css", overriddenProperties };
      }
      // Inline clears remove the Dot side too; retain null/empty/undefined keys.
      const sectionOwners = usesBoxShell
        ? Object.entries(mergeStyles(style))
            // React omits boolean CSS values, but inline merge clears the Dot
            // declaration with them. Keep original mode selection and clears.
            .filter(
              ([, value]) =>
                inline || !usesHeader || typeof value !== "boolean",
            )
            .map(([property]) => property)
        : undefined;
      const sectionAxes = usesBoxShell
        ? {
            writingMode:
              typeof style?.writingMode === "string"
                ? style.writingMode
                : undefined,
            direction:
              typeof style?.direction === "string"
                ? style.direction
                : undefined,
          }
        : undefined;
      if (inline)
        return {
          host,
          mode: "inline",
          ...(sectionOwners
            ? { overriddenProperties: sectionOwners, ...sectionAxes }
            : {}),
        };
      if (!stylesheetAvailable) return undefined;
      if (host === "Divider") {
        const inline = mergeStyles(
          resolveDot("border-border"),
          resolveDot(source),
        );
        // Gap has a compiler-ordered inline binding. Base declarations do not
        // block its conditional values; explicit caller style still does.
        delete inline.gap;
        delete inline.rowGap;
        delete inline.columnGap;
        const disabled = node.props?.["data-dot-disabled"];
        const tabindex = node.props?.tabIndex;
        const inert = node.props?.inert;
        const inertState =
          inert === true
            ? "present"
            : inert == null || inert === false
              ? "absent"
              : undefined;
        return {
          host,
          mode: "css",
          mappedProperties: Object.entries(inline)
            .filter(
              ([key, value]) =>
                !key.startsWith("--") &&
                ((typeof value === "string" &&
                  !/!important\s*$/i.test(value)) ||
                  (typeof value === "number" &&
                    (key === "opacity" || value === 0))),
            )
            .map(([key]) => key),
          inlineProperties: Object.entries(inline)
            .filter(([, value]) => value != null)
            .map(([key]) => key),
          overriddenProperties: Object.keys(
            mergeStyles(gapStyleForOwnership(style)),
          ),
          disabledAttribute:
            disabled == null
              ? "absent"
              : (typeof disabled === "string" && !disabled.includes("{{")) ||
                  typeof disabled === "boolean" ||
                  (typeof disabled === "number" && Number.isFinite(disabled))
                ? "present"
                : undefined,
          inert: inertState,
          focusable:
            inertState === "present"
              ? false
              : inertState === undefined
                ? undefined
                : tabindex === undefined &&
                    node.props?.contentEditable === undefined
                  ? false
                  : typeof tabindex === "number" && Number.isFinite(tabindex)
                    ? true
                    : undefined,
        };
      }
      if (host === "Badge" || host === "Alert") {
        if (
          [
            props.variant,
            props.rounded,
            ...(host === "Alert" ? [node.props?.shadow] : []),
          ].some(
            (value) =>
              value !== undefined &&
              (typeof value !== "string" || value.includes("{{")),
          )
        )
          return undefined;
        // Both hosts forward data attributes; neither derives this
        // selector from the native disabled prop. Bindings need render data.
        const disabledAttribute = node.props?.["data-dot-disabled"];
        const disabledAttributePresence =
          disabledAttribute == null
            ? "absent"
            : (typeof disabledAttribute === "string" &&
                  !disabledAttribute.includes("{{")) ||
                typeof disabledAttribute === "boolean" ||
                (typeof disabledAttribute === "number" &&
                  Number.isFinite(disabledAttribute))
              ? "present"
              : undefined;
        if (host === "Alert") {
          // Use the actual pure render calculation, not a parallel variant map.
          // The marker is only a variable namespace in returned data; no DOM,
          // stylesheet insertion, hook or caller callback runs here.
          const marker = "sdui-alert";
          const inline = resolveAlertContainerStyle(
            { ...(node.props as AlertProps), dot: source },
            marker,
          );
          const mappedProperties = new Set<string>();
          for (const value of Object.values(inline)) {
            if (typeof value !== "string") continue;
            const variables =
              value.match(/var\(--hua-inline-sdui-alert-[a-z-]+,/g) ?? [];
            for (const variable of variables) {
              const property = variable.slice(
                `var(--hua-inline-${marker}-`.length,
                -1,
              );
              mappedProperties.add(
                property.replace(/-([a-z])/g, (_, letter: string) =>
                  letter.toUpperCase(),
                ),
              );
            }
          }
          return {
            host,
            mode: "css",
            disabledAttribute: disabledAttributePresence,
            mappedProperties: [...mappedProperties],
            inlineProperties: Object.keys(inline),
            overriddenProperties: Object.keys(mergeStyles(style)),
          };
        }
        // Reuse Badge's actual static variant/Dot merge; hover/focus fallbacks
        // are not inferred here. Missing consumers remain conditional.
        const fallback = mergeStyles(
          badgeVariantStyles({
            variant: props.variant === undefined ? "default" : props.variant,
            rounded: props.rounded === undefined ? "full" : props.rounded,
          }),
          resolveDot(source),
        );
        return {
          host,
          mode: "css",
          disabledAttribute: disabledAttributePresence,
          mappedProperties: Object.entries(fallback)
            .filter(
              ([key, value]) =>
                badgeMappedSlots.has(key) &&
                (!key.startsWith("padding") || fallback.padding == null) &&
                (typeof value === "string" ||
                  (key === "opacity" && typeof value === "number")),
            )
            .map(([key]) => key),
          overriddenProperties: Object.keys(mergeStyles(style)),
        };
      }
      if (host !== "Box") return { host, mode: "css" };

      const tag =
        hostProps.as === undefined
          ? usesSection
            ? "section"
            : usesHeader
              ? "header"
              : "div"
          : hostProps.as;
      const knownTag =
        typeof tag === "string" && /^[a-z][a-z0-9-]*$/i.test(tag)
          ? tag.toLowerCase()
          : undefined;
      // Only confirmed layout adapters opt into state qualification. An inert
      // or unresolved host is not made focusable by a descendant or wrapper.
      const inert = hostProps.inert;
      const disabled = hostProps.disabled;
      const interaction = usesNativeBox
        ? {
            inert:
              inert === true
                ? ("present" as const)
                : inert == null || inert === false
                  ? ("absent" as const)
                  : undefined,
            // Positive focusability depends on rendered layout, ancestors and
            // native behavior; tabIndex alone is not a static guarantee.
            nativeDisabled:
              disabled === true &&
              knownTag !== undefined &&
              ["button", "input", "select", "textarea"].includes(knownTag),
          }
        : undefined;
      return {
        host,
        mode: "css",
        ...(knownTag ? { tag: knownTag } : {}),
        ...(interaction ? { interaction } : {}),
        ...(usesHeader || usesSpacer
          ? { content: usesSpacer ? ("empty" as const) : ("wrapped" as const) }
          : {}),
        ...(sectionOwners
          ? { overriddenProperties: sectionOwners, ...sectionAxes }
          : {}),
      };
    },
    [registry, providerEnabled, stylesheetAvailable],
  );
  return useMemo(
    () =>
      Object.assign(resolve, {
        resolveInteractionHost: (
          node: Parameters<SDUIWebStyleHostResolver>[0],
        ) => resolveRegisteredInteractionHost(registry, node),
      }),
    [resolve, registry],
  );
}

const H2: React.FC<HeadingProps> = ({
  children,
  align = "center",
  style,
  fontSize,
  lineHeight,
  fontWeight,
  letterSpacing,
  dot: dotProp,
  ...rest
}) => (
  <PrimitiveText
    as="h2"
    dot={buildDot("text-3xl font-bold", textAlignDot[align], dotProp)}
    style={buildTypoStyle(style, {
      fontSize,
      lineHeight,
      fontWeight,
      letterSpacing,
    })}
    {...rest}
  >
    {children}
  </PrimitiveText>
);

const H3: React.FC<HeadingProps> = ({
  children,
  align = "center",
  style,
  fontSize,
  lineHeight,
  fontWeight,
  letterSpacing,
  dot: dotProp,
  ...rest
}) => (
  <PrimitiveText
    as="h3"
    dot={buildDot("text-2xl font-semibold", textAlignDot[align], dotProp)}
    style={buildTypoStyle(style, {
      fontSize,
      lineHeight,
      fontWeight,
      letterSpacing,
    })}
    {...rest}
  >
    {children}
  </PrimitiveText>
);

const H4: React.FC<HeadingProps> = ({
  children,
  align = "center",
  style,
  fontSize,
  lineHeight,
  fontWeight,
  letterSpacing,
  dot: dotProp,
  ...rest
}) => (
  <PrimitiveText
    as="h4"
    dot={buildDot("text-xl font-semibold", textAlignDot[align], dotProp)}
    style={buildTypoStyle(style, {
      fontSize,
      lineHeight,
      fontWeight,
      letterSpacing,
    })}
    {...rest}
  >
    {children}
  </PrimitiveText>
);

const Link: React.FC<{
  href?: string;
  target?: string;
  rel?: string;
  dot?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}> = ({ children, href = "#", dot: dotProp, style, ...rest }) => {
  const isExternal = href.startsWith("http://") || href.startsWith("https://");
  return (
    <a
      href={href}
      style={mergeStyles(resolveDot(buildDot("text-primary", dotProp)), style)}
      {...(isExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      {...rest}
    >
      {children}
    </a>
  );
};

const Image: React.FC<{
  src?: string;
  alt?: string;
  width?: number | string;
  height?: number | string;
  dot?: string;
  style?: React.CSSProperties;
}> = ({ alt = "", dot: dotProp, style, ...rest }) => (
  <img
    alt={alt}
    style={mergeStyles(
      { maxWidth: "100%", height: "auto" },
      resolveDot(dotProp),
      style,
    )}
    {...rest}
  />
);

function iconWrapperStyle(value: unknown): React.CSSProperties | undefined {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as React.CSSProperties)
    : undefined;
}

const SDUIIcon: React.FC<{
  name?: string;
  size?: number | string;
  dot?: unknown;
  className?: unknown;
  style?: unknown;
}> = ({ name = "star", size = 24, dot, className, style }) => (
  <Icon
    name={name as IconName}
    size={size}
    dot={typeof dot === "string" ? dot : undefined}
    className={typeof className === "string" ? className : undefined}
    style={iconWrapperStyle(style)}
  />
);

// ── Advanced ────────────────────────────────────────────

const Header: React.FC<{
  sticky?: boolean;
  transparent?: boolean;
  blur?: boolean;
  overlay?: boolean;
  dot?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}> = ({
  children,
  sticky = true,
  transparent = false,
  blur = true,
  overlay = false,
  dot: dotProp,
  style,
  ...rest
}) => (
  <PrimitiveBox
    as="header"
    dot={buildDot(
      "w-full px-4 py-3 z-50",
      overlay
        ? "absolute top-0 left-0 right-0"
        : sticky
          ? "sticky top-0"
          : undefined,
      transparent ? "bg-transparent" : "bg-background/80",
      blur && !transparent && "backdrop-blur-md",
      !transparent && "border-b border-border",
      dotProp,
    )}
    style={style}
    {...rest}
  >
    <PrimitiveBox dot="max-w-7xl mx-auto">{children}</PrimitiveBox>
  </PrimitiveBox>
);

/**
 * SDUI form adapters preserve explicit value/checked ownership. Without those
 * props, local state keeps preview interaction compatible with legacy schemas.
 */

// Checkbox: explicit checked or locally editable defaultChecked.
const SDUICheckbox: React.FC<CheckboxProps> = ({
  checked: controlledChecked,
  defaultChecked = false,
  onChange,
  ...props
}) => {
  const [checked, setChecked] = useState(defaultChecked);
  return (
    <Checkbox
      {...props}
      checked={controlledChecked ?? checked}
      onChange={(e) => {
        if (controlledChecked === undefined) setChecked(e.target.checked);
        onChange?.(e);
      }}
    />
  );
};

// Switch: explicit checked or locally editable defaultChecked.
const SDUISwitch: React.FC<SwitchProps> = ({
  checked: controlledChecked,
  defaultChecked = false,
  onChange,
  ...props
}) => {
  const [checked, setChecked] = useState(defaultChecked);
  return (
    <Switch
      {...props}
      checked={controlledChecked ?? checked}
      onChange={(e) => {
        if (controlledChecked === undefined) setChecked(e.target.checked);
        onChange?.(e);
      }}
    />
  );
};

// Input: explicit value or locally editable defaultValue.
const SDUIInput: React.FC<InputProps> = ({
  value: controlledValue,
  defaultValue = "",
  onChange,
  ...props
}) => {
  const [value, setValue] = useState(defaultValue);
  return (
    <Input
      {...props}
      value={controlledValue ?? value}
      onChange={(e) => {
        if (controlledValue === undefined) setValue(e.target.value);
        onChange?.(e);
      }}
    />
  );
};

// Textarea: explicit value or locally editable defaultValue, plus resize.
const SDUITextarea: React.FC<TextareaProps> = ({
  value: controlledValue,
  defaultValue = "",
  onChange,
  resize = "vertical",
  ...props
}) => {
  const [value, setValue] = useState(defaultValue);
  return (
    <Textarea
      {...props}
      resize={resize}
      value={controlledValue ?? value}
      onChange={(e) => {
        if (controlledValue === undefined) setValue(e.target.value);
        onChange?.(e);
      }}
    />
  );
};

/**
 * SDUI용 간단한 Accordion - 데이터 기반
 */
interface SimpleAccordionItem {
  title: string;
  content: string;
  value?: string;
}

const SDUIAccordion: React.FC<{
  dot?: unknown;
  items?: SimpleAccordionItem[];
  type?: "single" | "multiple";
  collapsible?: boolean;
  defaultValue?: string;
}> = ({
  dot,
  items = [],
  type = "single",
  collapsible = true,
  defaultValue,
}) => {
  return (
    <Accordion
      dot={typeof dot === "string" ? dot : undefined}
      type={type}
      collapsible={collapsible}
      defaultValue={defaultValue}
    >
      {items.map((item, index) => {
        const value = item.value || `item-${index}`;
        return (
          <AccordionItem key={value} value={value}>
            <AccordionTrigger>{item.title}</AccordionTrigger>
            <AccordionContent>{item.content}</AccordionContent>
          </AccordionItem>
        );
      })}
    </Accordion>
  );
};

/**
 * SDUI용 간단한 Tabs - 데이터 기반
 */
interface SimpleTabItem {
  label: string;
  content: string;
  value?: string;
}

const SDUITabs: React.FC<{
  dot?: unknown;
  tabs?: SimpleTabItem[];
  defaultValue?: string;
  variant?: "default" | "pills" | "underline" | "cards";
}> = ({ dot, tabs = [], defaultValue, variant = "default" }) => {
  const firstValue = tabs[0]?.value || "tab-0";

  return (
    <Tabs
      dot={typeof dot === "string" ? dot : undefined}
      defaultValue={defaultValue || firstValue}
      variant={variant}
    >
      <TabsList>
        {tabs.map((tab, index) => {
          const value = tab.value || `tab-${index}`;
          return (
            <TabsTrigger key={value} value={value}>
              {tab.label}
            </TabsTrigger>
          );
        })}
      </TabsList>
      {tabs.map((tab, index) => {
        const value = tab.value || `tab-${index}`;
        return (
          <TabsContent key={value} value={value}>
            {tab.content}
          </TabsContent>
        );
      })}
    </Tabs>
  );
};

// ── Batch A1 — Layout SDUI wrappers ─────────────────────────────────────────

const SDUIStack: React.FC<{
  direction?: "vertical" | "horizontal";
  spacing?: "none" | "sm" | "md" | "lg" | "xl";
  align?: "start" | "center" | "end" | "stretch";
  justify?: "start" | "center" | "end" | "between" | "around" | "evenly";
  wrap?: boolean;
  dot?: string;
  children?: React.ReactNode;
  [key: string]: unknown;
}> = ({
  children,
  direction = "vertical",
  spacing = "md",
  align = "start",
  justify = "start",
  wrap = false,
  dot: dotProp,
  ...rest
}) => (
  <Stack
    direction={direction}
    spacing={spacing}
    align={align}
    justify={justify}
    wrap={wrap}
    dot={dotProp}
    {...(rest as React.HTMLAttributes<HTMLDivElement>)}
  >
    {children}
  </Stack>
);

const SDUIPanel: React.FC<{
  style?:
    | "default"
    | "solid"
    | "glass"
    | "outline"
    | "elevated"
    | "neon"
    | "holographic"
    | "cyberpunk"
    | "minimal"
    | "luxury";
  effect?: "none" | "glow" | "shadow" | "gradient" | "animated";
  padding?:
    | "none"
    | "small"
    | "sm"
    | "medium"
    | "md"
    | "large"
    | "lg"
    | "xl"
    | "custom";
  rounded?: "none" | "sm" | "md" | "lg" | "xl" | "full" | "custom";
  dot?: string;
  children?: React.ReactNode;
  [key: string]: unknown;
}> = ({
  children,
  style: panelStyle = "default",
  effect = "none",
  padding = "md",
  rounded = "lg",
  dot: dotProp,
  ...rest
}) => (
  <Panel
    style={panelStyle}
    effect={effect}
    padding={padding}
    rounded={rounded}
    dot={dotProp}
    {...(rest as Omit<React.HTMLAttributes<HTMLDivElement>, "style">)}
  >
    {children}
  </Panel>
);

const SDUISectionHeader: React.FC<{
  title?: string;
  description?: string;
  dot?: string;
  [key: string]: unknown;
}> = ({ title = "Section", description, dot: dotProp, ...rest }) => (
  <SectionHeader
    title={title}
    description={description}
    dot={dotProp}
    {...(rest as React.HTMLAttributes<HTMLDivElement>)}
  />
);

const SDUIComponentLayout: React.FC<{
  title?: string;
  description?: string;
  dot?: string;
  children?: React.ReactNode;
  [key: string]: unknown;
}> = ({
  children,
  title = "Component",
  description = "",
  dot: dotProp,
  ...rest
}) => (
  <ComponentLayout
    title={title}
    description={description}
    dot={dotProp}
    {...(rest as React.HTMLAttributes<HTMLDivElement>)}
  >
    {children}
  </ComponentLayout>
);

const SDUIPressable: React.FC<{
  dot?: string;
  disabled?: boolean;
  children?: React.ReactNode;
  [key: string]: unknown;
}> = ({ children, dot: dotProp, disabled, ...rest }) => (
  <Pressable
    dot={dotProp}
    disabled={disabled}
    {...(rest as React.ButtonHTMLAttributes<HTMLButtonElement>)}
  >
    {children}
  </Pressable>
);

// ── Batch A2 — Navigation SDUI wrappers ─────────────────────────────────────

const SDUIBreadcrumb: React.FC<{
  items?: Array<{ label: string; href?: string }>;
  showHomeIcon?: boolean;
  variant?: "default" | "subtle" | "transparent" | "glass";
  dot?: string;
  children?: React.ReactNode;
  [key: string]: unknown;
}> = ({
  items,
  showHomeIcon,
  variant = "default",
  dot: dotProp,
  children,
  ...rest
}) => (
  <Breadcrumb
    items={items}
    showHomeIcon={showHomeIcon}
    variant={variant}
    dot={dotProp}
    {...(rest as React.HTMLAttributes<HTMLDivElement>)}
  >
    {children}
  </Breadcrumb>
);

const SDUIPagination: React.FC<{
  totalPages?: number;
  variant?: "default" | "outlined" | "minimal";
  size?: "sm" | "md" | "lg";
  shape?: "square" | "circle";
  dot?: string;
  [key: string]: unknown;
}> = ({
  totalPages = 10,
  variant = "default",
  size = "md",
  shape = "square",
  dot: dotProp,
  ...rest
}) => {
  const [currentPage, setCurrentPage] = useState(1);
  return (
    <Pagination
      currentPage={currentPage}
      totalPages={totalPages}
      onPageChange={setCurrentPage}
      variant={variant}
      size={size}
      shape={shape}
      dot={dotProp}
      {...(rest as React.HTMLAttributes<HTMLDivElement>)}
    />
  );
};

const SDUINavigation: React.FC<{
  defaultValue?: string;
  variant?: "pills" | "underline" | "cards";
  scale?: "small" | "medium" | "large";
  dot?: string;
  children?: React.ReactNode;
  [key: string]: unknown;
}> = ({
  children,
  defaultValue,
  variant = "pills",
  scale = "medium",
  dot: dotProp,
  ...rest
}) => (
  <Navigation
    defaultValue={defaultValue}
    variant={variant}
    scale={scale}
    dot={dotProp}
    {...(rest as Omit<React.HTMLAttributes<HTMLDivElement>, "defaultValue">)}
  >
    {children}
  </Navigation>
);

const SDUIPageNavigation: React.FC<{
  prevPage?: { title: string; href: string };
  nextPage?: { title: string; href: string };
  showOnMobile?: boolean;
  dot?: string;
  [key: string]: unknown;
}> = ({ prevPage, nextPage, showOnMobile = true, dot: dotProp, ...rest }) => (
  <PageNavigation
    prevPage={prevPage}
    nextPage={nextPage}
    showOnMobile={showOnMobile}
    dot={dotProp}
    {...(rest as React.HTMLAttributes<HTMLDivElement>)}
  />
);

const SDUIDotNav: React.FC<{
  items?: DotNavItem[];
  position?: "left" | "right";
  dot?: string;
  [key: string]: unknown;
}> = ({ items = [], position = "right", dot: dotProp, ...rest }) => (
  <DotNav
    items={items}
    position={position}
    dot={dotProp}
    {...(rest as React.HTMLAttributes<HTMLElement>)}
  />
);

// ── Batch A3 — Display SDUI wrappers ────────────────────────────────────────

const SDUIFeatureCard: React.FC<{
  title?: string;
  description?: string;
  icon?: string;
  variant?: "default" | "gradient" | "glass" | "neon";
  size?: "sm" | "md" | "lg";
  hover?: "scale" | "glow" | "slide" | "none";
  gradient?: "blue" | "purple" | "green" | "orange" | "pink" | "custom";
  dot?: string;
  [key: string]: unknown;
}> = ({
  title = "Feature",
  description = "",
  icon,
  variant = "default",
  size = "md",
  hover = "scale",
  gradient = "blue",
  dot: dotProp,
  ...rest
}) => (
  <FeatureCard
    title={title}
    description={description}
    icon={icon as Parameters<typeof FeatureCard>[0]["icon"]}
    variant={variant}
    size={size}
    hover={hover}
    gradient={gradient}
    dot={dotProp}
    {...(rest as React.HTMLAttributes<HTMLDivElement>)}
  />
);

const SDUIInfoCard: React.FC<{
  title?: string;
  icon?: string;
  tone?: "blue" | "purple" | "green" | "orange";
  dot?: string;
  children?: React.ReactNode;
  [key: string]: unknown;
}> = ({
  children,
  title = "Info",
  icon = "info",
  tone = "blue",
  dot: dotProp,
  ...rest
}) => (
  <InfoCard
    title={title}
    icon={icon as Parameters<typeof InfoCard>[0]["icon"]}
    tone={tone}
    dot={dotProp}
    {...(rest as React.HTMLAttributes<HTMLDivElement>)}
  >
    {children}
  </InfoCard>
);

const SDUIStatsPanel: React.FC<{
  title?: string;
  items?: StatsPanelItem[];
  columns?: 1 | 2 | 3 | 4;
  loading?: boolean;
  dot?: string;
  [key: string]: unknown;
}> = ({
  title,
  items = [],
  columns = 4,
  loading = false,
  dot: dotProp,
  ...rest
}) => (
  <StatsPanel
    title={title}
    items={items}
    columns={columns}
    loading={loading}
    dot={dotProp}
    {...(rest as React.HTMLAttributes<HTMLDivElement>)}
  />
);

const SDUILanguageToggle: React.FC<{
  size?: "sm" | "md" | "lg";
  variant?: "button" | "icon" | "dropdown";
  showLabel?: boolean;
  currentLanguage?: string;
  dot?: string;
  [key: string]: unknown;
}> = ({
  size = "md",
  variant = "button",
  showLabel = false,
  currentLanguage = "ko",
  dot: dotProp,
  ...rest
}) => {
  const [lang, setLang] = useState(currentLanguage);
  return (
    <LanguageToggle
      size={size}
      variant={variant}
      showLabel={showLabel}
      currentLanguage={lang}
      onLanguageChange={setLang}
      dot={dotProp}
      {...(rest as React.HTMLAttributes<HTMLElement>)}
    />
  );
};

const SDUIThemeToggle: React.FC<{
  size?: "sm" | "md" | "lg";
  variant?: "button" | "icon" | "switch";
  showLabel?: boolean;
  dot?: string;
  [key: string]: unknown;
}> = ({
  size = "md",
  variant = "button",
  showLabel = false,
  dot: dotProp,
  ...rest
}) => (
  <ThemeToggle
    size={size}
    variant={variant}
    showLabel={showLabel}
    dot={dotProp}
    {...(rest as React.ButtonHTMLAttributes<HTMLButtonElement>)}
  />
);

// ── Batch A4 — Overlay SDUI wrappers ────────────────────────────────────────

const SDUIModal: React.FC<{
  title?: string;
  description?: string;
  size?: "sm" | "md" | "lg" | "xl" | "2xl" | "3xl";
  triggerLabel?: string;
  dot?: string;
  children?: React.ReactNode;
  [key: string]: unknown;
}> = ({
  children,
  title,
  description,
  size = "md",
  triggerLabel = "Open Modal",
  dot: dotProp,
  ...rest
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const { style: restStyle, ...restWithoutStyle } =
    rest as React.HTMLAttributes<HTMLDivElement>;
  return (
    <div {...restWithoutStyle} style={{ display: "contents", ...restStyle }}>
      <button
        onClick={() => setIsOpen(true)}
        style={mergeStyles(
          resolveDot(
            "inline-flex items-center justify-center px-4 py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium cursor-pointer border-none",
          ),
          {},
        )}
      >
        {triggerLabel}
      </button>
      <Modal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title={title}
        description={description}
        size={size}
        dot={dotProp}
      >
        {children}
      </Modal>
    </div>
  );
};

const SDUITooltip: React.FC<{
  content?: string;
  position?: "top" | "bottom" | "left" | "right";
  variant?: "default" | "light" | "dark";
  delay?: number;
  dot?: string;
  children?: string;
  [key: string]: unknown;
}> = ({
  children,
  content = "Tooltip",
  position = "top",
  variant = "default",
  delay = 300,
  dot: dotProp,
  ...rest
}) => {
  const triggerLabel = typeof children === "string" ? children.trim() : "";
  if (!triggerLabel) return null;

  return (
    <Tooltip
      content={content}
      position={position}
      variant={variant}
      delay={delay}
      dot={dotProp}
      {...(rest as React.HTMLAttributes<HTMLDivElement>)}
    >
      <button type="button">{triggerLabel}</button>
    </Tooltip>
  );
};

const SDUIPopover: React.FC<{
  triggerLabel?: string;
  position?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
  dot?: string;
  children?: React.ReactNode;
  [key: string]: unknown;
}> = ({
  children,
  triggerLabel = "Open",
  position = "bottom",
  align = "center",
  dot: dotProp,
  ...rest
}) => (
  <Popover
    trigger={
      <button
        style={mergeStyles(
          resolveDot(
            "inline-flex items-center justify-center px-3 py-2 rounded-md border border-border bg-background text-sm cursor-pointer",
          ),
          {},
        )}
      >
        {triggerLabel}
      </button>
    }
    position={position}
    align={align}
    dot={dotProp}
    {...(rest as React.HTMLAttributes<HTMLDivElement>)}
  >
    {children}
  </Popover>
);

const SDUIDrawer: React.FC<{
  side?: "left" | "right" | "top" | "bottom";
  size?: "sm" | "md" | "lg" | "xl" | "full";
  triggerLabel?: string;
  dot?: string;
  children?: React.ReactNode;
  [key: string]: unknown;
}> = ({
  children,
  side = "right",
  size = "md",
  triggerLabel = "Open Drawer",
  dot: dotProp,
  ...rest
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const { style: restStyle, ...restWithoutStyle } =
    rest as React.HTMLAttributes<HTMLDivElement>;
  return (
    <div {...restWithoutStyle} style={{ display: "contents", ...restStyle }}>
      <button
        onClick={() => setIsOpen(true)}
        style={mergeStyles(
          resolveDot(
            "inline-flex items-center justify-center px-4 py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium cursor-pointer border-none",
          ),
          {},
        )}
      >
        {triggerLabel}
      </button>
      <Drawer
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        side={side}
        size={size}
        dot={dotProp}
      >
        {children}
      </Drawer>
    </div>
  );
};

const SDUIBottomSheet: React.FC<{
  height?: "sm" | "md" | "lg" | "xl" | "full";
  triggerLabel?: string;
  showDragHandle?: boolean;
  dot?: string;
  children?: React.ReactNode;
  [key: string]: unknown;
}> = ({
  children,
  height = "md",
  triggerLabel = "Open Sheet",
  showDragHandle = true,
  dot: dotProp,
  ...rest
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const { style: restStyle, ...restWithoutStyle } =
    rest as React.HTMLAttributes<HTMLDivElement>;
  return (
    <div {...restWithoutStyle} style={{ display: "contents", ...restStyle }}>
      <button
        onClick={() => setIsOpen(true)}
        style={mergeStyles(
          resolveDot(
            "inline-flex items-center justify-center px-4 py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium cursor-pointer border-none",
          ),
          {},
        )}
      >
        {triggerLabel}
      </button>
      <BottomSheet
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        height={height}
        showDragHandle={showDragHandle}
        dot={dotProp}
      >
        {children}
      </BottomSheet>
    </div>
  );
};

/**
 * 기본 컴포넌트 레지스트리
 */
export const defaultRegistry: SDUIComponentRegistry = {
  // 레이아웃
  Box,
  Spacer,
  Flex,
  Grid,
  Section,
  Container,
  Divider,

  // 타이포그래피
  Text,
  H1,
  H2,
  H3,
  H4,
  Link,

  // 미디어
  Image,
  Icon: SDUIIcon,

  // 기본 UI
  Button,
  Badge,
  Avatar,
  AvatarImage,
  AvatarFallback,
  Input: SDUIInput,
  Textarea: SDUITextarea,
  Label,
  Checkbox: SDUICheckbox,
  Switch: SDUISwitch,
  Skeleton,
  Progress,

  // 카드
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,

  // 피드백
  Alert,

  // Advanced (Pro)
  Header,
  HeroSection,
  ScrollProgress,

  // Interactive (Pro)
  Accordion: SDUIAccordion,
  Tabs: SDUITabs,

  // Batch A1 — Layout
  Stack: SDUIStack,
  Panel: SDUIPanel,
  SectionHeader: SDUISectionHeader,
  ComponentLayout: SDUIComponentLayout,
  Pressable: SDUIPressable,

  // Batch A2 — Navigation
  Breadcrumb: SDUIBreadcrumb,
  Pagination: SDUIPagination,
  Navigation: SDUINavigation,
  PageNavigation: SDUIPageNavigation,
  DotNav: SDUIDotNav,

  // Batch A3 — Display
  FeatureCard: SDUIFeatureCard,
  InfoCard: SDUIInfoCard,
  StatsPanel: SDUIStatsPanel,
  LanguageToggle: SDUILanguageToggle,
  ThemeToggle: SDUIThemeToggle,

  // Batch A4 — Overlay
  Modal: SDUIModal,
  Tooltip: SDUITooltip,
  Popover: SDUIPopover,
  Drawer: SDUIDrawer,
  BottomSheet: SDUIBottomSheet,
};

/**
 * 레지스트리 확장 헬퍼
 */
export function extendRegistry(
  customComponents: SDUIComponentRegistry,
): SDUIComponentRegistry {
  return {
    ...defaultRegistry,
    ...customComponents,
  };
}

/**
 * 컴포넌트 존재 여부 확인
 */
export function hasComponent(
  registry: SDUIComponentRegistry,
  type: string,
): boolean {
  return Object.prototype.hasOwnProperty.call(registry, type);
}
