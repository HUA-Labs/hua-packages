/**
 * SDUI manifest and tree explain preview.
 *
 * This module is server-safe: it does not import the React renderer or execute
 * component code. It describes the current SDUI registry boundary and provides
 * authoring diagnostics for V1 trees.
 */

import {
  dot,
  dotMap,
  dotExplain,
  parse,
  type CapabilityLevel,
  type DotTarget,
} from "@hua-labs/dot";
import { compileDotWebStyles } from "@hua-labs/dot/class";
import { selectSDUIStyleIntentSource } from "./core";
import { mergeWebStyles } from "../lib/merge-web-styles";
import type { SDUINodeV1, SDUIPageSchemaV1 } from "./types";

export const SDUI_MANIFEST_PREVIEW_VERSION = "0.1.0" as const;

export const SDUI_MANIFEST_COMPONENT_NAMES = [
  "Box",
  "Spacer",
  "Flex",
  "Grid",
  "Section",
  "Container",
  "Divider",
  "Text",
  "H1",
  "H2",
  "H3",
  "H4",
  "Link",
  "Image",
  "Icon",
  "Button",
  "Badge",
  "Avatar",
  "AvatarImage",
  "AvatarFallback",
  "Input",
  "Textarea",
  "Label",
  "Checkbox",
  "Switch",
  "Skeleton",
  "Progress",
  "Card",
  "CardHeader",
  "CardTitle",
  "CardDescription",
  "CardContent",
  "CardFooter",
  "Alert",
  "Header",
  "HeroSection",
  "ScrollProgress",
  "Accordion",
  "Tabs",
  "Stack",
  "Panel",
  "SectionHeader",
  "ComponentLayout",
  "Pressable",
  "Breadcrumb",
  "Pagination",
  "Navigation",
  "PageNavigation",
  "DotNav",
  "FeatureCard",
  "InfoCard",
  "StatsPanel",
  "LanguageToggle",
  "ThemeToggle",
  "Modal",
  "Tooltip",
  "Popover",
  "Drawer",
  "BottomSheet",
] as const;

export type SDUIManifestComponentName =
  (typeof SDUI_MANIFEST_COMPONENT_NAMES)[number];

export type SDUIManifestComponentCategory =
  | "layout"
  | "typography"
  | "media"
  | "control"
  | "form"
  | "card"
  | "feedback"
  | "advanced"
  | "interactive"
  | "navigation"
  | "display"
  | "overlay";

export const SDUI_STYLE_INTENT_SLOTS = [
  "style.source",
  "style.tokens[].raw",
] as const;

export const SDUI_SCHEMA_EVENT_NAMES = [
  "click",
  "submit",
  "change",
  "focus",
  "blur",
  "hover",
  "load",
] as const;

export const SDUI_RENDERER_MAPPED_EVENT_NAMES = [
  "click",
  "submit",
  "change",
] as const;

export const SDUI_TREE_EXPLAIN_TARGETS = [
  "web",
  "native",
  "flutter",
] as const satisfies readonly DotTarget[];

const SDUI_CSS_ONLY_RESPONSIVE_PREFIXES = [
  "sm",
  "md",
  "lg",
  "xl",
  "2xl",
] as const;

const SDUI_CSS_ONLY_PSEUDO_PREFIXES = [
  "hover",
  "focus",
  "active",
  "focus-visible",
  "focus-within",
  "disabled",
  "before",
  "after",
  "first",
  "last",
  "odd",
  "even",
  "visited",
  "checked",
  "placeholder",
  "group-hover",
  "peer-hover",
] as const;

export type SDUIManifestStyleSlot = (typeof SDUI_STYLE_INTENT_SLOTS)[number];
export type SDUILegacyStyleSlot = "dot" | "props.className";
export type SDUISchemaEventName = (typeof SDUI_SCHEMA_EVENT_NAMES)[number];
export type SDUIRendererMappedEventName =
  (typeof SDUI_RENDERER_MAPPED_EVENT_NAMES)[number];

export interface SDUIManifestComponent {
  name: SDUIManifestComponentName;
  category: SDUIManifestComponentCategory;
  source: "defaultRegistry";
}

export interface SDUIManifestStylePolicy {
  acceptedSlots: readonly SDUIManifestStyleSlot[];
  resolutionOrder: readonly SDUIManifestStyleSlot[];
  capabilitySource: "@hua-labs/dot dotExplain()";
  legacyBlockedSlots: readonly SDUILegacyStyleSlot[];
}

export interface SDUIManifestEventPolicy {
  schemaEvents: readonly SDUISchemaEventName[];
  rendererMappedEvents: readonly SDUIRendererMappedEventName[];
  rendererUnmappedEvents: readonly Exclude<
    SDUISchemaEventName,
    SDUIRendererMappedEventName
  >[];
}

export interface SDUIManifestPreview {
  version: typeof SDUI_MANIFEST_PREVIEW_VERSION;
  registrySource: "@hua-labs/ui/sdui defaultRegistry";
  rendererBehavior: "unchanged";
  components: readonly SDUIManifestComponent[];
  stylePolicy: SDUIManifestStylePolicy;
  eventPolicy: SDUIManifestEventPolicy;
}

export type SDUITreeExplainSeverity = "error" | "warning" | "info";

export interface SDUITreeExplainIssue {
  severity: SDUITreeExplainSeverity;
  code:
    | "unknown-component"
    | "unknown-event"
    | "event-not-renderer-mapped"
    | "style-token-raw-missing"
    | "css-only-prefix-misuse"
    | "dot-web-host-supported"
    | "dot-web-host-conditional"
    | "dot-web-host-unsupported"
    | "dot-target-unsupported"
    | "dot-target-approximation"
    | "dot-target-caveat";
  path: string;
  message: string;
  component?: string;
  eventName?: string;
  target?: DotTarget;
  tokens?: readonly string[];
  properties?: readonly string[];
}

export interface SDUITreeDotExplainSummary {
  target: DotTarget;
  dropped: readonly string[];
  approximated: readonly string[];
  capabilities: Readonly<Record<string, CapabilityLevel>>;
  details: Readonly<Record<string, readonly string[]>>;
}

export interface SDUITreeExplainNode {
  path: string;
  id?: string;
  type?: string;
  componentKnown: boolean;
  styleSource?: string;
  dotExplain?: readonly SDUITreeDotExplainSummary[];
  issues: readonly SDUITreeExplainIssue[];
  children: readonly SDUITreeExplainNode[];
}

export interface SDUITreeExplainResult {
  manifest: SDUIManifestPreview;
  targets: readonly DotTarget[];
  issues: readonly SDUITreeExplainIssue[];
  root: SDUITreeExplainNode;
}

export interface SDUITreeExplainOptions {
  manifest?: SDUIManifestPreview;
  targets?: readonly DotTarget[];
  includeDotExplain?: boolean;
  /** Resolve only hosts whose selected registry adapter and Web setup are known. */
  resolveWebStyleHost?: SDUIWebStyleHostResolver;
}

interface SDUIMappedWebStyleHost {
  mode: "css" | "inline";
  mappedProperties?: readonly string[];
  overriddenProperties?: readonly string[];
  /** Forwarded data-dot-disabled presence; omitted until render data is known. */
  disabledAttribute?: "present" | "absent";
}

interface SDUISelectorWebStyleHost {
  /** Confirmed non-editable shell; empty adapters do not render authored children. */
  content?: "wrapped" | "empty";
  mode: "css" | "inline";
  tag?: string;
  /** Optional final caller-style owners for a verified forwarding adapter. */
  overriddenProperties?: readonly string[];
  /** Only verified forwarding paths supply these explicit axes. */
  writingMode?: string;
  direction?: string;
  /** Present only for adapters with observed native host-state ownership. */
  interaction?: { nativeDisabled?: boolean; inert?: "present" | "absent" };
}

export type SDUIWebStyleHostResolver = {
  (
    node: SDUINodeV1,
    source: string,
  ):
    | {
        host: "Text";
        mode: "css" | "inline";
        overriddenProperties?: readonly string[];
      }
    | {
        host: "Icon" | "Textarea" | "Input";
        mode: "css" | "inline";
        overriddenProperties?: readonly string[];
        /** Explicit element values only; inherited writing axes are unresolved. */
        writingMode?: string;
        direction?: string;
      }
    | { host: "Tabs" | "Accordion"; mode: "css" | "inline" }
    | { host: "Label"; mode: "css" | "inline" }
    | { host: "Button"; mode: "inline" }
    | { host: "Drawer"; mode: "inline" }
    | { host: "BottomSheet"; mode: "inline" }
    | ({ host: "Badge" } & SDUIMappedWebStyleHost)
    | ({
        host: "Alert" | "Modal" | "Divider";
        /** Divider forwards tabindex; bindings/contentEditable require render data. */
        focusable?: boolean;
        inert?: "present" | "absent";
        /** Actual final inline owners; absent properties can use CSS directly. */
        inlineProperties?: readonly string[];
      } & SDUIMappedWebStyleHost)
    | ({ host: "Box" } & SDUISelectorWebStyleHost)
    | ({ host: "Card" } & SDUISelectorWebStyleHost)
    | ({ host: "CardHeader" } & SDUISelectorWebStyleHost)
    | ({ host: "CardTitle" } & SDUISelectorWebStyleHost)
    | ({ host: "CardDescription" } & SDUISelectorWebStyleHost)
    | ({ host: "CardContent" } & SDUISelectorWebStyleHost)
    | ({ host: "CardFooter" } & SDUISelectorWebStyleHost)
    | undefined;
  /** Registry identity and literal DOM state, independent of style eligibility. */
  resolveInteractionHost?: (node: SDUINodeV1) =>
    | {
        family: "Card";
        inert: "present" | "absent" | undefined;
      }
    | {
        family: "Box";
        inert: "present" | "absent" | undefined;
      }
    | undefined;
};

const COMPONENT_CATEGORIES: Record<
  SDUIManifestComponentName,
  SDUIManifestComponentCategory
> = {
  Box: "layout",
  Spacer: "layout",
  Flex: "layout",
  Grid: "layout",
  Section: "layout",
  Container: "layout",
  Divider: "layout",
  Text: "typography",
  H1: "typography",
  H2: "typography",
  H3: "typography",
  H4: "typography",
  Link: "typography",
  Image: "media",
  Icon: "media",
  Button: "control",
  Badge: "feedback",
  Avatar: "display",
  AvatarImage: "display",
  AvatarFallback: "display",
  Input: "form",
  Textarea: "form",
  Label: "form",
  Checkbox: "form",
  Switch: "form",
  Skeleton: "feedback",
  Progress: "feedback",
  Card: "card",
  CardHeader: "card",
  CardTitle: "card",
  CardDescription: "card",
  CardContent: "card",
  CardFooter: "card",
  Alert: "feedback",
  Header: "advanced",
  HeroSection: "advanced",
  ScrollProgress: "advanced",
  Accordion: "interactive",
  Tabs: "interactive",
  Stack: "layout",
  Panel: "layout",
  SectionHeader: "layout",
  ComponentLayout: "layout",
  Pressable: "control",
  Breadcrumb: "navigation",
  Pagination: "navigation",
  Navigation: "navigation",
  PageNavigation: "navigation",
  DotNav: "navigation",
  FeatureCard: "display",
  InfoCard: "display",
  StatsPanel: "display",
  LanguageToggle: "control",
  ThemeToggle: "control",
  Modal: "overlay",
  Tooltip: "overlay",
  Popover: "overlay",
  Drawer: "overlay",
  BottomSheet: "overlay",
};

const schemaEventNames = new Set<string>(SDUI_SCHEMA_EVENT_NAMES);
const rendererMappedEventNames = new Set<string>(
  SDUI_RENDERER_MAPPED_EVENT_NAMES,
);
const responsivePrefixes = new Set<string>(SDUI_CSS_ONLY_RESPONSIVE_PREFIXES);
const disabledSelectorTags = new Set([
  "button",
  "fieldset",
  "input",
  "optgroup",
  "option",
  "select",
  "textarea",
]);
const cssOnlyPrefixes = new Set<string>([
  ...responsivePrefixes,
  ...SDUI_CSS_ONLY_PSEUDO_PREFIXES,
]);

export const SDUI_DEFAULT_MANIFEST = {
  version: SDUI_MANIFEST_PREVIEW_VERSION,
  registrySource: "@hua-labs/ui/sdui defaultRegistry",
  rendererBehavior: "unchanged",
  components: SDUI_MANIFEST_COMPONENT_NAMES.map((name) => ({
    name,
    category: COMPONENT_CATEGORIES[name],
    source: "defaultRegistry" as const,
  })),
  stylePolicy: {
    acceptedSlots: SDUI_STYLE_INTENT_SLOTS,
    resolutionOrder: ["style.source", "style.tokens[].raw"],
    capabilitySource: "@hua-labs/dot dotExplain()",
    legacyBlockedSlots: ["dot", "props.className"],
  },
  eventPolicy: {
    schemaEvents: SDUI_SCHEMA_EVENT_NAMES,
    rendererMappedEvents: SDUI_RENDERER_MAPPED_EVENT_NAMES,
    rendererUnmappedEvents: ["focus", "blur", "hover", "load"],
  },
} satisfies SDUIManifestPreview;

export function getDefaultSDUIManifest(): SDUIManifestPreview {
  return {
    ...SDUI_DEFAULT_MANIFEST,
    components: SDUI_DEFAULT_MANIFEST.components.map((component) => ({
      ...component,
    })),
    stylePolicy: {
      ...SDUI_DEFAULT_MANIFEST.stylePolicy,
      acceptedSlots: [...SDUI_DEFAULT_MANIFEST.stylePolicy.acceptedSlots],
      resolutionOrder: [...SDUI_DEFAULT_MANIFEST.stylePolicy.resolutionOrder],
      legacyBlockedSlots: [
        ...SDUI_DEFAULT_MANIFEST.stylePolicy.legacyBlockedSlots,
      ],
    },
    eventPolicy: {
      ...SDUI_DEFAULT_MANIFEST.eventPolicy,
      schemaEvents: [...SDUI_DEFAULT_MANIFEST.eventPolicy.schemaEvents],
      rendererMappedEvents: [
        ...SDUI_DEFAULT_MANIFEST.eventPolicy.rendererMappedEvents,
      ],
      rendererUnmappedEvents: [
        ...SDUI_DEFAULT_MANIFEST.eventPolicy.rendererUnmappedEvents,
      ],
    },
  };
}

export function explainSDUITree(
  schema: SDUIPageSchemaV1 | SDUINodeV1,
  options: SDUITreeExplainOptions = {},
): SDUITreeExplainResult {
  const manifest = options.manifest ?? getDefaultSDUIManifest();
  const targets = options.targets ?? SDUI_TREE_EXPLAIN_TARGETS;
  const componentNames = new Set(manifest.components.map(({ name }) => name));
  const root = "root" in schema ? schema.root : schema;
  const rootExplain = explainNode(root, "root", {
    componentNames,
    includeDotExplain: options.includeDotExplain ?? true,
    resolveWebStyleHost: options.resolveWebStyleHost,
    targets,
  });

  return {
    manifest,
    targets,
    issues: collectIssues(rootExplain),
    root: rootExplain,
  };
}

type SelectedWebStyleHost = NonNullable<ReturnType<SDUIWebStyleHostResolver>>;
function isCardStyleHost(selected: SelectedWebStyleHost): selected is Extract<
  SelectedWebStyleHost,
  {
    host:
      | "Card"
      | "CardHeader"
      | "CardTitle"
      | "CardDescription"
      | "CardContent"
      | "CardFooter";
  }
> {
  return (
    selected.host === "Card" ||
    selected.host === "CardHeader" ||
    selected.host === "CardTitle" ||
    selected.host === "CardDescription" ||
    selected.host === "CardContent" ||
    selected.host === "CardFooter"
  );
}

// Generated pseudo boxes cannot own DOM children/siblings. Plain descendant
// rules and declarations on the pseudo itself retain their separate targets.
function cardSelectorApplies(suffix: string): boolean {
  return (
    !/::placeholder(?:[^\w-]|$)/.test(suffix.split(/[ >+~]/, 1)[0]) &&
    !/::(?:before|after)(?![\w-])[^{}]*[ >+~]/.test(suffix)
  );
}

interface ExplainContext {
  componentNames: Set<string>;
  includeDotExplain: boolean;
  targets: readonly DotTarget[];
  resolveWebStyleHost: SDUIWebStyleHostResolver | undefined;
  /** Only a continuous verified adapter chain proves DOM ancestry. */
  ancestorInert?: "present" | "unknown";
}

function explainNode(
  node: SDUINodeV1,
  path: string,
  context: ExplainContext,
): SDUITreeExplainNode {
  const issues: SDUITreeExplainIssue[] = [];
  const type = node.type;
  const componentKnown = context.componentNames.has(type);

  if (!componentKnown) {
    issues.push({
      severity: "error",
      code: "unknown-component",
      path,
      component: type,
      message: `${path}: component "${type}" is not in the default SDUI manifest`,
    });
  }

  issues.push(...explainStyleTokens(node, path));
  issues.push(...explainEvents(node, path));

  const styleSource = selectSDUIStyleIntentSource(node.style)?.trim();
  // Resolve even an unstyled parent: inert is independent of its Dot tokens.
  let host =
    context.targets.includes("web") &&
    (styleSource || node.props?.inert !== undefined || context.ancestorInert)
      ? context.resolveWebStyleHost?.(node, styleSource ?? "")
      : undefined;
  const resolveInteraction =
    context.resolveWebStyleHost?.resolveInteractionHost;
  const interactionHost = context.targets.includes("web")
    ? resolveInteraction
      ? resolveInteraction(node)
      : host && isCardStyleHost(host)
        ? { family: "Card" as const, inert: host.interaction?.inert }
        : undefined
    : undefined;
  let ancestorInert = context.ancestorInert;
  if (interactionHost) {
    const own = interactionHost.inert;
    const inert =
      ancestorInert === "present" || own === "present"
        ? "present"
        : ancestorInert === "unknown" || own === undefined
          ? undefined
          : "absent";
    if (host && (isCardStyleHost(host) || host.host === "Box"))
      host = { ...host, interaction: { ...host.interaction, inert } };
    ancestorInert =
      inert === "present"
        ? "present"
        : inert === undefined
          ? "unknown"
          : undefined;
  } else if (ancestorInert) {
    // Custom/other adapters may portal or replace children; do not assert their DOM.
    ancestorInert = "unknown";
  }
  if (styleSource) {
    if (host) {
      issues.push(...explainWebHostVariants(styleSource, path, host));
    } else {
      issues.push(...explainCSSOnlyPrefixes(styleSource, path));
      if (context.targets.includes("web")) {
        const darkTokens = parse(styleSource)
          .filter(({ variants }) => variants.includes("dark"))
          .map(({ raw }) => raw);
        if (darkTokens.length) {
          issues.push({
            severity: "info",
            code: "dot-web-host-conditional",
            path: `${path}.style`,
            target: "web",
            tokens: darkTokens,
            message:
              "Dark tokens need a selected host with Web provider and stylesheet support or an inline host that observes the root .dark class.",
          });
        }
      }
    }
  }
  const dotExplainSummary =
    styleSource && context.includeDotExplain
      ? explainDotSource(styleSource, path, issues, context.targets)
      : undefined;

  const children = Array.isArray(node.children)
    ? node.children.map((child, index) =>
        explainNode(child, `${path}.children[${index}]`, {
          ...context,
          ancestorInert,
        }),
      )
    : [];

  return {
    path,
    id: node.id,
    type,
    componentKnown,
    styleSource,
    dotExplain: dotExplainSummary,
    issues,
    children,
  };
}

function explainWebHostVariants(
  source: string,
  path: string,
  selected: NonNullable<ReturnType<SDUIWebStyleHostResolver>>,
): SDUITreeExplainIssue[] {
  if (selected.host === "Drawer" || selected.host === "BottomSheet")
    return explainInlinePanelVariants(source, path, selected.host);
  const { host, mode } = selected;
  const nativeField = host === "Textarea" || host === "Input";
  const cardHost = isCardStyleHost(selected);
  const selectorHost = host === "Box" || cardHost;
  const styleRuleHost = host === "Icon" || nativeField;
  const staticInline =
    host === "Tabs" ||
    host === "Accordion" ||
    styleRuleHost ||
    host === "Button" ||
    cardHost;
  const mappedRoot =
    host === "Label" ||
    host === "Badge" ||
    host === "Alert" ||
    host === "Modal" ||
    host === "Divider";
  const variantMode = mappedRoot
    ? "style-map-inline"
    : selectorHost
      ? "selector"
      : !staticInline && source.includes("group-hover:")
        ? "style-group-hover"
        : "style";
  return parse(source).flatMap(
    ({ raw, variants, important }): SDUITreeExplainIssue[] => {
      if (!variants.length) return [];

      let code: SDUITreeExplainIssue["code"];
      let message: string;
      const disabledTag =
        selectorHost && mode === "css" && variants.includes("disabled")
          ? (selected.tag ?? "")
          : undefined;
      if (raw.includes("{{")) {
        code = "dot-web-host-conditional";
        message = `${host} (${mode}): ${raw} depends on render data.`;
      } else if (disabledTag === "" || disabledTag?.includes("-")) {
        code = "dot-web-host-conditional";
        message = `${host} (css): ${raw} requires a rendered element that can match :disabled.`;
      } else {
        const canMatchDisabled =
          disabledTag === undefined || disabledSelectorTags.has(disabledTag);
        const compiled =
          mode === "css" && canMatchDisabled
            ? compileDotWebStyles(raw, { variantMode })
            : undefined;
        const css = compiled?.css ?? "";
        const contributions =
          (selected.host === "Box" &&
            selected.overriddenProperties !== undefined) ||
          (cardHost && mode === "css")
            ? webStyleContributions(
                source,
                raw,
                mode,
                "selector",
                cardHost || (selected.host === "Box" && selected.content)
                  ? (suffix) =>
                      cardSelectorApplies(suffix) &&
                      !(selected.content === "empty" && /[ >+~]/.test(suffix))
                  : undefined,
              )
            : nativeField && mode === "css"
              ? webStyleContributions(source, raw, mode, "style").filter(
                  (entry) => entry.target !== "descendant",
                )
              : undefined;
        const supported = contributions
          ? canMatchDisabled &&
            (mode === "css" || !important) &&
            contributions.length > 0
          : mode === "css"
            ? Boolean(css)
            : !important &&
              (staticInline || mappedRoot
                ? Object.keys(dot(raw)).length > 0
                : supportsInlineVariant(raw));
        let shadowed: string[] = [];
        if (
          supported &&
          (selected.host === "Text" || selected.host === "Icon")
        ) {
          const owners = selected.overriddenProperties ?? [];
          if (owners.length && selected.host === "Icon" && compiled) {
            shadowed = shadowedIconDeclarations(compiled, owners, selected);
          } else if (owners.length && selected.host === "Text") {
            shadowed = Object.keys(
              mergeWebStyles(dot(raw.slice(variants.join(":").length + 1))),
            ).filter((key) => textStyleOverrides(key, owners));
          }
        }
        if (supported && contributions && (selectorHost || nativeField)) {
          shadowed = shadowedProperties(
            contributions
              .filter((entry) => entry.target === "host")
              .map((entry) => entry.property),
            selected.overriddenProperties ?? [],
            selected,
          );
        }
        const interactionCondition =
          supported && selectorHost && selected.interaction && compiled
            ? boxInteractionCondition(
                compiled.css,
                compiled.className,
                selected.interaction,
              )
            : undefined;
        const condition =
          interactionCondition ??
          (supported &&
          selectorHost &&
          selected.content === "wrapped" &&
          contributions?.some((entry) => entry.target === "descendant")
            ? {
                code: "dot-web-host-conditional" as const,
                message:
                  "depends on the adapter's inner wrapper and rendered descendants, not direct authored children.",
              }
            : undefined) ??
          (shadowed.length
            ? {
                code: "dot-web-host-conditional" as const,
                message: `is subject to explicit style on ${shadowed.join(", ")}.`,
              }
            : (selected.host === "Badge" ||
                  selected.host === "Alert" ||
                  selected.host === "Modal" ||
                  selected.host === "Divider") &&
                mode === "css" &&
                supported
              ? mappedInlineCssCondition(raw, variants, selected, css)
              : undefined);
        code =
          condition?.code ??
          (supported ? "dot-web-host-supported" : "dot-web-host-unsupported");
        const conditions =
          (staticInline || mappedRoot) && mode === "inline"
            ? ""
            : variants.some((variant) => responsivePrefixes.has(variant))
              ? mode === "inline"
                ? " at the eligible browser viewport after hydration"
                : " at the eligible CSS media-query width"
              : mode === "inline" && variants.includes("dark")
                ? " after hydration through the root .dark class"
                : "";
        message = condition
          ? `${host} (${mode}): ${raw} ${condition.message}`
          : supported
            ? `${host} (${mode}): ${raw} is supported${conditions}.`
            : !canMatchDisabled
              ? `${host} (css): ${raw} cannot match :disabled on <${disabledTag}>. Base styles remain in effect.`
              : `${host} (${mode}): ${raw} is outside the host capability. Base styles remain in effect.`;
      }
      if (host === "Divider") {
        message +=
          " Registered Divider styles the hr separator, not the direct UI Divider div.";
      }
      if (host === "Modal") {
        message +=
          " Dot targets the portaled fullscreen overlay, not the dialog panel or its internal slots. props.style, className and data attributes stay on the separate display:contents wrapper.";
      }
      return [
        {
          severity: code === "dot-web-host-unsupported" ? "warning" : "info",
          code,
          path: `${path}.style`,
          target: "web",
          tokens: [raw],
          message,
        },
      ];
    },
  );
}

type WebStyleContribution = {
  property: string;
  /** Preserve generated selector ownership before testing root inline overlap. */
  target: "host" | "pseudo" | "descendant";
};

/** Compare the complete source using the selected host’s compiler mode.
 * Removing a token identifies composition contributions without counting a
 * different token's output. These are compiler strings, not application CSSOM. */
function webStyleContributions(
  source: string,
  raw: string,
  mode: "css" | "inline",
  variantMode: "selector" | "style",
  acceptsSelector?: (hostSuffix: string) => boolean,
): WebStyleContribution[] {
  const without = parse(source)
    .filter((token) => token.raw !== raw)
    .map((token) => token.raw)
    .join(" ");
  if (mode === "css") {
    const read = (input: string) => {
      const rule = compileDotWebStyles(input, { variantMode });
      const entries = new Map<
        string,
        WebStyleContribution & { value: string }
      >();
      for (const line of rule.css.split("\n")) {
        const hostClass = rule.className
          .split(/\s+/)
          .find((name) => name.startsWith("dot-"));
        if (!hostClass) continue;
        const marker = "." + hostClass;
        const start = line.indexOf(marker);
        if (start < 0 || line.slice(0, start).endsWith(":where(")) continue;
        const open = line.indexOf(" { ", start);
        if (open < 0) continue;
        const suffix = line.slice(start + marker.length, open);
        // Applicability precedes target classification: a rule rooted in an
        // unavailable host pseudo cannot become valid through a child combinator.
        if (acceptsSelector && !acceptsSelector(suffix)) continue;
        // These declarations still establish capability; only root-owned
        // declarations can be overridden by style on the host itself.
        const target: WebStyleContribution["target"] = /[ >+~]/.test(suffix)
          ? "descendant"
          : suffix.includes("::")
            ? "pseudo"
            : "host";
        const context = line.slice(0, start) + ".HOST" + suffix;
        const end = line.indexOf(" }", open);
        for (const declaration of line.slice(open + 3, end).split("; ")) {
          const colon = declaration.indexOf(": ");
          if (colon < 0) continue;
          const name = declaration.slice(0, colon);
          const property = name.startsWith("--")
            ? name
            : name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
          entries.set(context + "|" + property, {
            property,
            target,
            value: declaration.slice(colon + 2),
          });
        }
      }
      return entries;
    };
    const previous = read(without);
    return [...read(source)]
      .filter(([key, entry]) => previous.get(key)?.value !== entry.value)
      .map(([, { property, target }]) => ({ property, target }));
  }
  const css = (
    input: string,
    breakpoint: (typeof SDUI_CSS_ONLY_RESPONSIVE_PREFIXES)[number] | undefined,
    dark: boolean,
  ) =>
    Object.fromEntries(
      Object.entries(dot(input, { breakpoint, dark })).filter(
        ([key]) => !key.startsWith("__dot_"),
      ),
    );
  const properties = new Set<string>();
  for (const breakpoint of [undefined, ...SDUI_CSS_ONLY_RESPONSIVE_PREFIXES])
    for (const dark of [false, true]) {
      const previous = css(without, breakpoint, dark);
      for (const [key, value] of Object.entries(css(source, breakpoint, dark)))
        if (!Object.is(value, previous[key])) properties.add(key);
    }
  return [...properties].map((property) => ({ property, target: "host" }));
}

function shadowedProperties(
  properties: readonly string[],
  owners: readonly string[],
  context: { writingMode?: string; direction?: string },
): string[] {
  const projections = iconWritingAxes(context).map((axes) => ({
    axes,
    owned: new Set(owners.flatMap((key) => physicalIconLonghands(key, axes))),
  }));
  return properties.filter((key) =>
    projections.some(({ axes, owned }) =>
      physicalIconLonghands(key, axes).some(
        (longhand) =>
          owned.has(longhand) || textStyleOverrides(longhand, owners),
      ),
    ),
  );
}

function explainInlinePanelVariants(
  source: string,
  path: string,
  host: "Drawer" | "BottomSheet",
): SDUITreeExplainIssue[] {
  const tokens = parse(source);
  // Dot may leave uncombined __dot_* parts (e.g. a lone gradient end stop).
  // They are composition data, not CSS declarations consumed by the panel.
  // Apply the same projection to standalone, full and subtraction outputs;
  // real CSS custom properties (--*) are deliberately retained.
  const panelCSS = (
    input: string,
    breakpoint?: (typeof SDUI_CSS_ONLY_RESPONSIVE_PREFIXES)[number],
  ) =>
    Object.fromEntries(
      Object.entries(dot(input, { breakpoint })).filter(
        ([key]) => !key.startsWith("__dot_"),
      ),
    );
  const contexts = [undefined, ...SDUI_CSS_ONLY_RESPONSIVE_PREFIXES].map(
    (breakpoint) => ({ breakpoint, full: panelCSS(source, breakpoint) }),
  );
  return tokens.flatMap(({ raw, variants, important }) => {
    if (!variants.length) return [];
    // Match Drawer/BottomSheet: dot(dotProp, { breakpoint }), not Box's CSS rules or
    // a dark/interaction observer. Its panel is mounted by the V1 trigger.
    // Composed tokens (e.g. gradient direction + stops) can have no standalone
    // declaration. Count only output changed by this token, not unrelated
    // declarations from the rest of the source. Remove identical occurrences
    // together so duplicate spelling does not conceal the same contribution.
    const withoutSource = tokens
      .filter((token) => token.raw !== raw)
      .map((token) => token.raw)
      .join(" ");
    const declarations = contexts.map(({ breakpoint, full }) => {
      const standalone = panelCSS(raw, breakpoint);
      if (Object.keys(standalone).length) return standalone;
      const without = panelCSS(withoutSource, breakpoint);
      return Object.fromEntries(
        Object.entries(full).filter(
          ([key, value]) => !Object.is(value, without[key]),
        ),
      );
    });
    const supported =
      !important && declarations.some((style) => Object.keys(style).length > 0);
    const duration =
      supported && declarations.some((style) => "transitionDuration" in style);
    const code: SDUITreeExplainIssue["code"] = duration
      ? "dot-web-host-conditional"
      : supported
        ? "dot-web-host-supported"
        : "dot-web-host-unsupported";
    return [
      {
        severity: code === "dot-web-host-unsupported" ? "warning" : "info",
        code,
        path: `${path}.style`,
        target: "web",
        tokens: [raw],
        message: `${host} panel (inline): ${raw} ${
          duration
            ? "is subject to the panel's reduced-motion transition-duration override"
            : supported
              ? "is supported at the eligible browser viewport after hydration while open"
              : "is outside the panel's breakpoint-only Dot capability; base styles remain in effect"
        }. Dot targets the ${host === "Drawer" ? "portaled" : "nested non-modal"} panel; props.style belongs to the separate display:contents wrapper, not the panel.${host === "BottomSheet" ? " Inherited CSS from that wrapper can still reach descendants." : ""}`,
      },
    ];
  });
}

function mappedInlineCssCondition(
  raw: string,
  variants: readonly string[],
  host: Extract<
    NonNullable<ReturnType<SDUIWebStyleHostResolver>>,
    { host: "Badge" | "Alert" | "Modal" | "Divider" }
  >,
  css: string,
):
  | {
      code: "dot-web-host-conditional" | "dot-web-host-unsupported";
      message: string;
    }
  | undefined {
  // Read the compiler's projected selectors, not the authored variant list.
  // The selected interaction may require presence OR absence of the attribute.
  const selectors = css.match(/[^{}]+\{/g)?.join("\n") ?? "";
  // SDUIModal's overlay is a div without tabindex/contentEditable. Focus on
  // its dialog/descendants (or a tabindex on the V1 wrapper) is not :focus on
  // that root. Inspect the selected state, including composed variant order.
  if (
    host.host === "Modal" &&
    /:focus(?:-visible)?(?=[^\w-]|$)/.test(selectors)
  )
    return {
      code: "dot-web-host-unsupported",
      message:
        "cannot match self focus on the nonfocusable overlay; dialog or wrapper focus is a different host.",
    };
  if (
    host.host === "Divider" &&
    /:(?:hover|active|focus(?:-visible)?)(?=[^\w-]|$)/.test(selectors) &&
    host.inert !== "absent"
  )
    return {
      code:
        host.inert === "present"
          ? "dot-web-host-unsupported"
          : "dot-web-host-conditional",
      message: "requires a non-inert hr; unresolved inert needs render data.",
    };
  if (
    host.host === "Divider" &&
    /:focus(?:-visible)?(?=[^\w-]|$)/.test(selectors) &&
    host.focusable !== true
  )
    return {
      code:
        host.focusable === false
          ? "dot-web-host-unsupported"
          : "dot-web-host-conditional",
      message:
        "needs a focusable hr; unresolved tabindex/contentEditable requires render data.",
    };
  const requiredAttribute = selectors.includes(":not([data-dot-disabled])")
    ? "absent"
    : selectors.includes("[data-dot-disabled]")
      ? "present"
      : undefined;
  if (requiredAttribute && host.disabledAttribute !== requiredAttribute) {
    return host.disabledAttribute === undefined
      ? {
          code: "dot-web-host-conditional",
          message: `needs confirmed data-dot-disabled ${requiredAttribute === "present" ? "presence" : "absence"} for the generated selector.`,
        }
      : {
          code: "dot-web-host-unsupported",
          message: `cannot match the generated selector requiring data-dot-disabled ${requiredAttribute === "present" ? "presence" : "absence"}. Base styles remain in effect.`,
        };
  }
  const declarations = mergeWebStyles(
    host.host === "Divider"
      ? { rowGap: undefined, columnGap: undefined }
      : undefined,
    ...Object.values(
      dotMap(raw, {
        target: "web",
        dark: true,
        breakpoint: variants.find((variant) => responsivePrefixes.has(variant)),
      }),
    ),
  );
  const entries = Object.entries(declarations).filter(
    ([, value]) => value !== undefined,
  );
  if (
    !entries.length ||
    entries.some(
      ([, value]) =>
        typeof value === "string" &&
        (/^(inherit|initial|unset|revert(?:-layer)?)$/i.test(value.trim()) ||
          /\b(?:var|env|calc)\(/.test(value)),
    )
  )
    return {
      code: "dot-web-host-conditional",
      message:
        "needs a concrete value before mapped inline support can be confirmed.",
    };
  const overrides = host.overriddenProperties ?? [];
  if (
    host.host === "Divider"
      ? entries.some(([key]) => inlineAxisPropertyOverlap(key, overrides))
      : host.host === "Alert" || host.host === "Modal"
        ? entries.some(([key]) => alertPropertyOverlap(key, overrides))
        : entries.some(
            ([key]) =>
              overrides.includes(key) ||
              (key.startsWith("padding") &&
                overrides.some((name) =>
                  /^(padding|paddingInline(?:Start|End)?|paddingBlock(?:Start|End)?)$/.test(
                    name,
                  ),
                )) ||
              (key === "backgroundColor" && overrides.includes("background")) ||
              (key === "borderColor" &&
                overrides.some((name) =>
                  /^border(?:(?:Top|Right|Bottom|Left)|(?:(?:Inline|Block)(?:Start|End)?))?(?:Color)?$/.test(
                    name,
                  ),
                )),
          )
  ) {
    return {
      code: "dot-web-host-conditional",
      message: "is subject to the caller's explicit style priority.",
    };
  }
  if (
    entries.some(
      ([key]) =>
        !host.mappedProperties?.includes(key) &&
        (host.host === "Badge" ||
          host.inlineProperties === undefined ||
          (host.host === "Modal" || host.host === "Divider"
            ? inlineAxisPropertyOverlap(key, host.inlineProperties ?? [])
            : alertPropertyOverlap(key, host.inlineProperties ?? []))),
    )
  ) {
    return {
      code: "dot-web-host-conditional",
      message:
        "needs a confirmed mapped inline fallback or runtime state for these properties.",
    };
  }
  return undefined;
}

/** Qualify states on the actual host class, not ancestor group states.
 * Self focus and subtree focus require different native conditions. */
function boxInteractionCondition(
  css: string,
  className: string,
  state: { nativeDisabled?: boolean; inert?: "present" | "absent" },
):
  | {
      code: "dot-web-host-conditional" | "dot-web-host-unsupported";
      message: string;
    }
  | undefined {
  const selfSelectors = (css.match(/[^{}]+\{/g) ?? [])
    .flatMap((selector) => selector.split("." + className).slice(1))
    .join("\n");
  const focus = /:focus(?:-visible)?(?=[^\w-]|$)/.test(selfSelectors);
  const focusWithin = /:focus-within(?=[^\w-]|$)/.test(selfSelectors);
  const interactive =
    focus || focusWithin || /:(?:hover|active)(?=[^\w-]|$)/.test(selfSelectors);
  if (interactive && state.inert !== "absent")
    return {
      code:
        state.inert === "present"
          ? "dot-web-host-unsupported"
          : "dot-web-host-conditional",
      message: "requires a non-inert host; unresolved inert needs render data.",
    };
  if (focus)
    return {
      code: state.nativeDisabled
        ? "dot-web-host-unsupported"
        : "dot-web-host-conditional",
      message: state.nativeDisabled
        ? "requires self focus, which this natively disabled host cannot receive."
        : "requires actual host focus; rendered layout, native state and browser behavior must be checked, not tabIndex alone.",
    };
  if (focusWithin)
    return {
      code: "dot-web-host-conditional",
      message:
        "requires focus on this host or a descendant; rendered subtree and browser behavior must be checked separately from self focus.",
    };
  return undefined;
}

/** Mapped inline hosts keep shorthand variables; a Y rule cannot update a whole
 * overflow variable. Physical spacing sides expanded by mergeWebStyles are
 * independent, however. Keep other existing conservative overlap behavior. */
function inlineAxisPropertyOverlap(
  property: string,
  owners: readonly string[],
) {
  const axes = (key: string): readonly string[] | undefined => {
    if (key === "overflow") return ["overflowX", "overflowY"];
    if (key === "overflowX" || key === "overflowY") return [key];
    for (const family of ["padding", "margin"]) {
      if (key === family)
        return ["Top", "Right", "Bottom", "Left"].map((side) => family + side);
      if (new RegExp(`^${family}(Top|Right|Bottom|Left)$`).test(key))
        return [key];
    }
    return undefined;
  };
  const requested = axes(property);
  return owners.some((owner) => {
    if (owner === "all") return true;
    const owned = axes(owner);
    return requested && owned
      ? requested.some((axis) => owned.includes(axis))
      : alertPropertyOverlap(property, [owner]);
  });
}

/** Conservative overlap for Alert's actual inline owners and explicit styles. */
function alertPropertyOverlap(property: string, owners: readonly string[]) {
  return owners.some((owner) => {
    if (owner === property || owner === "all") return true;
    // mergeWebStyles preserves standalone gap, but it still owns both axes.
    // Distinct row/column longhands do not shadow each other.
    const gapProperties = ["gap", "rowGap", "columnGap"];
    if (gapProperties.includes(property) && gapProperties.includes(owner))
      return property === "gap" || owner === "gap";
    for (const family of ["padding", "margin", "background", "font"]) {
      if (property.startsWith(family) && owner.startsWith(family)) return true;
    }
    if (!property.startsWith("border") || !owner.startsWith("border"))
      return false;
    // A shorthand owns every border part; logical/physical sides can overlap.
    const part = (key: string) => key.match(/(Color|Width|Style|Radius)$/)?.[1];
    const requested = part(property);
    const provided = part(owner);
    if (requested === "Radius" || provided === "Radius")
      return requested === provided;
    return !requested || !provided || requested === provided;
  });
}

// CSS font resets these longhands as well as the font-variant group.
// Properties such as letterSpacing and fontSynthesis remain independent.
const fontLonghands = new Set([
  "fontStyle",
  "fontWeight",
  "fontStretch",
  "fontSize",
  "lineHeight",
  "fontFamily",
  "fontSizeAdjust",
  "fontLanguageOverride",
  "fontKerning",
  "fontOpticalSizing",
  "fontFeatureSettings",
  "fontVariationSettings",
]);

function textStyleOverrides(
  property: string,
  owners: readonly string[],
): boolean {
  if (owners.includes(property)) return true;
  if (
    owners.includes("all") &&
    property !== "direction" &&
    property !== "unicodeBidi" &&
    !property.startsWith("--")
  )
    return true;
  if (property.startsWith("fontVariant"))
    return owners.includes("font") || owners.includes("fontVariant");
  return owners.includes("font") && fontLonghands.has(property);
}

// Compare the properties emitted on the host element. Composite Dot tokens can
// emit a different property from their intermediate inline representation.
function shadowedIconDeclarations(
  rule: ReturnType<typeof compileDotWebStyles>,
  owners: readonly string[],
  context: { writingMode?: string; direction?: string },
): string[] {
  // Project both sides through the same possible writing axes. Comparing all
  // possible sides independently would make even block and inline overlap.
  const projections = iconWritingAxes(context).map((axes) => ({
    axes,
    owned: new Set(owners.flatMap((key) => physicalIconLonghands(key, axes))),
  }));
  const shadowed = new Set<string>();
  // style-mode emits the host's rules on .className (also under .dark or
  // @media). :where(.className) resets and sibling/child rules are separate.
  for (const block of rule.css.split(`.${rule.className} { `).slice(1)) {
    const declarations = block.slice(0, block.indexOf(" }"));
    for (const declaration of declarations.split("; ")) {
      const colon = declaration.indexOf(": ");
      if (colon < 0) continue;
      const cssName = declaration.slice(0, colon);
      const key = cssName.startsWith("--")
        ? cssName
        : cssName.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
      const overlap = projections.some(({ axes, owned }) =>
        physicalIconLonghands(key, axes).some(
          (longhand) =>
            owned.has(longhand) || textStyleOverrides(longhand, owners),
        ),
      );
      if (overlap) shadowed.add(key);
    }
  }
  return [...shadowed];
}

// Physical start sides for (block, inline) in each CSS writing mode at LTR.
const iconModes = [
  ["horizontal-tb", "Top", "Left"],
  ["vertical-rl", "Right", "Top"],
  ["vertical-lr", "Left", "Top"],
  ["sideways-rl", "Right", "Top"],
  ["sideways-lr", "Left", "Bottom"],
] as const;
const oppositeSide = {
  Top: "Bottom",
  Right: "Left",
  Bottom: "Top",
  Left: "Right",
} as const;

function iconWritingAxes({
  writingMode,
  direction,
}: {
  writingMode?: string;
  direction?: string;
}) {
  const selected = iconModes.find(([mode]) => mode === writingMode);
  const directions =
    direction === "ltr" || direction === "rtl" ? [direction] : ["ltr", "rtl"];
  return (selected ? [selected] : iconModes).flatMap(([, block, inline]) =>
    directions.map((dir) => ({
      BlockStart: block,
      BlockEnd: oppositeSide[block],
      InlineStart: dir === "ltr" ? inline : oppositeSide[inline],
      InlineEnd: dir === "ltr" ? oppositeSide[inline] : inline,
    })),
  );
}

type IconWritingAxes = ReturnType<typeof iconWritingAxes>[number];

function physicalIconLonghands(
  key: string,
  axes: IconWritingAxes,
): readonly string[] {
  if (key.startsWith("--")) return [key];
  // The grid-prefixed gap aliases refer to the very same gap declarations.
  if (key === "gridGap") return iconLonghands("gap");
  if (key === "gridColumnGap") return ["columnGap"];
  if (key === "gridRowGap") return ["rowGap"];

  const edge =
    /^(padding|margin|scrollPadding|scrollMargin|inset|border)(Block|Inline)(Start|End)?(Color|Style|Width)?$/.exec(
      key,
    );
  if (edge) {
    const [, family, axis, edgeName, part = ""] = edge;
    return (edgeName ? [edgeName] : ["Start", "End"]).flatMap((end) => {
      const side = axes[(axis + end) as keyof IconWritingAxes];
      return iconLonghands(
        family === "inset" ? side.toLowerCase() : family + side + part,
      );
    });
  }
  const corner = /^border(Start|End)(Start|End)Radius$/.exec(key);
  if (corner) {
    const block = axes[("Block" + corner[1]) as keyof IconWritingAxes];
    const inline = axes[("Inline" + corner[2]) as keyof IconWritingAxes];
    const position =
      axes.BlockStart === "Top" ? block + inline : inline + block;
    return ["border" + position + "Radius"];
  }
  const size = /^(min|max)?(block|inline)Size$/i.exec(key);
  if (size) {
    const height =
      (size[2].toLowerCase() === "block") === (axes.BlockStart === "Top");
    const dimension = height ? "Height" : "Width";
    return [size[1] ? size[1] + dimension : dimension.toLowerCase()];
  }
  const axisProperty = /^(overflow|overscrollBehavior)(Block|Inline)$/.exec(
    key,
  );
  if (axisProperty) {
    const vertical =
      (axisProperty[2] === "Block") === (axes.BlockStart === "Top");
    return [axisProperty[1] + (vertical ? "Y" : "X")];
  }
  return iconLonghands(key);
}

const sides = ["Top", "Right", "Bottom", "Left"];
const edgeParts = ["Width", "Style", "Color"];
const borderImageParts = ["Source", "Slice", "Width", "Outset", "Repeat"].map(
  (part) => "borderImage" + part,
);
const iconShorthands: Record<string, readonly string[]> = {
  animation: [
    "animationName",
    "animationDuration",
    "animationTimingFunction",
    "animationDelay",
    "animationIterationCount",
    "animationDirection",
    "animationFillMode",
    "animationPlayState",
    "animationTimeline",
    "animationRangeStart",
    "animationRangeEnd",
  ],
  textDecoration: [
    "textDecorationLine",
    "textDecorationStyle",
    "textDecorationColor",
    "textDecorationThickness",
  ],
  placeContent: ["alignContent", "justifyContent"],
  placeItems: ["alignItems", "justifyItems"],
  placeSelf: ["alignSelf", "justifySelf"],
  gridArea: ["gridRowStart", "gridColumnStart", "gridRowEnd", "gridColumnEnd"],
  gridRow: ["gridRowStart", "gridRowEnd"],
  gridColumn: ["gridColumnStart", "gridColumnEnd"],
  gridTemplate: [
    "gridTemplateRows",
    "gridTemplateColumns",
    "gridTemplateAreas",
  ],
  grid: [
    "gridTemplateRows",
    "gridTemplateColumns",
    "gridTemplateAreas",
    "gridAutoFlow",
    "gridAutoRows",
    "gridAutoColumns",
  ],
  outline: ["outlineWidth", "outlineStyle", "outlineColor"],
  transition: [
    "transitionProperty",
    "transitionDuration",
    "transitionTimingFunction",
    "transitionDelay",
    "transitionBehavior",
  ],
  background: [
    "backgroundImage",
    "backgroundColor",
    "backgroundPositionX",
    "backgroundPositionY",
    "backgroundSize",
    "backgroundRepeat",
    "backgroundAttachment",
    "backgroundOrigin",
    "backgroundClip",
  ],
  backgroundPosition: ["backgroundPositionX", "backgroundPositionY"],
  gap: ["rowGap", "columnGap"],
  overscrollBehavior: ["overscrollBehaviorX", "overscrollBehaviorY"],
  overflow: ["overflowX", "overflowY"],
  margin: sides.map((side) => "margin" + side),
  padding: sides.map((side) => "padding" + side),
  inset: ["top", "right", "bottom", "left"],
  scrollMargin: sides.map((side) => "scrollMargin" + side),
  scrollPadding: sides.map((side) => "scrollPadding" + side),
  flex: ["flexGrow", "flexShrink", "flexBasis"],
  flexFlow: ["flexDirection", "flexWrap"],
  borderImage: borderImageParts,
  borderRadius: [
    "borderTopLeftRadius",
    "borderTopRightRadius",
    "borderBottomLeftRadius",
    "borderBottomRightRadius",
  ],
  border: [
    ...sides.flatMap((side) => edgeParts.map((part) => "border" + side + part)),
    ...borderImageParts,
  ],
  ...Object.fromEntries(
    sides.map((side) => [
      "border" + side,
      edgeParts.map((part) => "border" + side + part),
    ]),
  ),
  ...Object.fromEntries(
    edgeParts.map((part) => [
      "border" + part,
      sides.map((side) => "border" + side + part),
    ]),
  ),
};

function iconLonghands(property: string): readonly string[] {
  return Object.prototype.hasOwnProperty.call(iconShorthands, property)
    ? iconShorthands[property]
    : [property];
}

function supportsInlineVariant(raw: string): boolean {
  const options = { target: "web", dark: true } as const;
  return (
    Object.keys(dot(raw, options)).length > 0 ||
    SDUI_CSS_ONLY_RESPONSIVE_PREFIXES.some(
      (breakpoint) =>
        Object.keys(dot(raw, { ...options, breakpoint })).length > 0,
    )
  );
}

function explainCSSOnlyPrefixes(
  source: string,
  path: string,
): SDUITreeExplainIssue[] {
  const affectedTokens = parse(source)
    .filter((token) =>
      token.variants.some((variant) => cssOnlyPrefixes.has(variant)),
    )
    .map((token) => token.raw);

  if (affectedTokens.length === 0) return [];

  return [
    {
      severity: "warning",
      code: "css-only-prefix-misuse",
      path: `${path}.style`,
      tokens: affectedTokens,
      message: `${path}.style: these responsive or pseudo prefixes depend on the selected Web host (${affectedTokens.join(", ")})`,
    },
  ];
}

function explainStyleTokens(
  node: SDUINodeV1,
  path: string,
): SDUITreeExplainIssue[] {
  if (!node.style?.tokens) return [];

  return node.style.tokens.flatMap((token, index) => {
    if (typeof token.raw === "string" && token.raw.length > 0) return [];
    return [
      {
        severity: "warning",
        code: "style-token-raw-missing",
        path: `${path}.style.tokens[${index}]`,
        message: `${path}.style.tokens[${index}]: token raw value is required for renderer fallback`,
      } satisfies SDUITreeExplainIssue,
    ];
  });
}

function explainEvents(node: SDUINodeV1, path: string): SDUITreeExplainIssue[] {
  if (!node.events) return [];

  const issues: SDUITreeExplainIssue[] = [];

  for (const eventName of Object.keys(node.events)) {
    if (!schemaEventNames.has(eventName)) {
      issues.push({
        severity: "error",
        code: "unknown-event",
        path: `${path}.events.${eventName}`,
        eventName,
        message: `${path}.events.${eventName}: event is not in the SDUI V1 schema allowlist`,
      });
      continue;
    }

    if (!rendererMappedEventNames.has(eventName)) {
      issues.push({
        severity: "warning",
        code: "event-not-renderer-mapped",
        path: `${path}.events.${eventName}`,
        eventName,
        message: `${path}.events.${eventName}: event is schema-valid but not mapped by the current renderer`,
      });
    }
  }

  return issues;
}

function explainDotSource(
  source: string,
  path: string,
  issues: SDUITreeExplainIssue[],
  targets: readonly DotTarget[],
): SDUITreeDotExplainSummary[] {
  return targets.map((target) => {
    const { report } = dotExplain(source, { target });
    const summary = summarizeDotReport(target, report);

    const unsupportedProperties = uniqueSorted([
      ...summary.dropped,
      ...Object.entries(summary.capabilities).flatMap(([property, level]) =>
        level === "unsupported" ? [property] : [],
      ),
    ]);
    if (unsupportedProperties.length > 0) {
      issues.push({
        severity: "warning",
        code: "dot-target-unsupported",
        path: `${path}.style`,
        target,
        properties: unsupportedProperties,
        message: `${path}.style: ${target} drops unsupported style output (${unsupportedProperties.join(", ")})`,
      });
    }

    const approximatedProperties = uniqueSorted([
      ...summary.approximated,
      ...Object.entries(summary.capabilities).flatMap(([property, level]) =>
        level === "approximate" ? [property] : [],
      ),
    ]);
    if (approximatedProperties.length > 0) {
      issues.push({
        severity: "info",
        code: "dot-target-approximation",
        path: `${path}.style`,
        target,
        properties: approximatedProperties,
        message: `${path}.style: ${target} approximates style output (${approximatedProperties.join(", ")})`,
      });
    }

    if (hasDotCaveat(summary)) {
      issues.push({
        severity: "info",
        code: "dot-target-caveat",
        path: `${path}.style`,
        target,
        message: `${path}.style: dotExplain reported target caveats for ${target}`,
      });
    }

    return summary;
  });
}

function uniqueSorted(values: readonly string[]): string[] {
  return [...new Set(values)].sort();
}

function summarizeDotReport(
  target: DotTarget,
  report: ReturnType<typeof dotExplain>["report"],
): SDUITreeDotExplainSummary {
  return {
    target,
    dropped: [...(report._dropped ?? [])],
    approximated: [...(report._approximated ?? [])],
    capabilities: { ...(report._capabilities ?? {}) },
    details: Object.fromEntries(
      Object.entries(
        (report._details ?? {}) as Record<string, readonly string[]>,
      ).map(([property, details]) => [property, [...details]]),
    ),
  };
}

function hasDotCaveat(summary: SDUITreeDotExplainSummary): boolean {
  return (
    summary.dropped.length > 0 ||
    summary.approximated.length > 0 ||
    Object.keys(summary.details).length > 0
  );
}

function collectIssues(node: SDUITreeExplainNode): SDUITreeExplainIssue[] {
  return [
    ...node.issues,
    ...node.children.flatMap((child) => collectIssues(child)),
  ];
}
