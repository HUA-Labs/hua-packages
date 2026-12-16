import { resolveConfig } from "./config";
import { lookupColor } from "./resolvers/color";
import { resolveFlexbox } from "./resolvers/flexbox";
import { resolveLayout, resolveSizing } from "./resolvers/layout";
import { resolveTransition } from "./resolvers/transition";
import {
  MAX_WIDTH_KEYWORDS,
  SIZE_KEYWORDS,
  SIZE_PROP_MAP,
} from "./tokens/layout";
import { RING_OFFSETS } from "./tokens/rings";
import type {
  DotConfig,
  DotUserConfig,
  ResolvedTokens,
  StyleObject,
} from "./types";
export { parseDotProjectConfig } from "./project-config-data";

/** A bounded, project-specific projection of Dot's authoring tokens. */
export interface CompletionEntry {
  label: string;
  detail: string;
  documentation?: string;
  category?: string;
}

function spacingEntries({
  spacing: SPACING,
}: ResolvedTokens): CompletionEntry[] {
  const SPACING_PROP_MAP: Record<string, readonly string[]> = {
    p: ["padding"],
    px: ["paddingLeft", "paddingRight"],
    py: ["paddingTop", "paddingBottom"],
    pt: ["paddingTop"],
    pr: ["paddingRight"],
    pb: ["paddingBottom"],
    pl: ["paddingLeft"],
    m: ["margin"],
    mx: ["marginLeft", "marginRight"],
    my: ["marginTop", "marginBottom"],
    mt: ["marginTop"],
    mr: ["marginRight"],
    mb: ["marginBottom"],
    ml: ["marginLeft"],
    gap: ["gap"],
    "gap-x": ["columnGap"],
    "gap-y": ["rowGap"],
    "space-x": ["columnGap"],
    "space-y": ["rowGap"],
  };
  const entries: CompletionEntry[] = [];
  for (const [prefix, props] of Object.entries(SPACING_PROP_MAP)) {
    for (const [val, cssVal] of Object.entries(SPACING)) {
      entries.push({
        label: `${prefix}-${val}`,
        detail: props.map((p) => `${p}: ${cssVal}`).join("; "),
      });
    }
  }
  return entries;
}

function colorValues(tokens: ResolvedTokens) {
  const names = new Set(Object.keys(tokens.semanticColors));
  for (const [name, shades] of Object.entries(tokens.colors)) {
    names.add(name);
    if (typeof shades !== "string") {
      for (const shade of Object.keys(shades)) names.add(`${name}-${shade}`);
    }
  }
  return Array.from(names).flatMap((name) => {
    const value = lookupColor(name, tokens.colors, tokens.semanticColors);
    return value === undefined ? [] : [[name, value] as const];
  });
}

function colorEntries(tokens: ResolvedTokens): CompletionEntry[] {
  const properties = {
    bg: "backgroundColor",
    text: "color",
    border: "borderColor",
    outline: "outlineColor",
    ring: "boxShadow ring",
  };
  const entries: CompletionEntry[] = [];
  const colors = colorValues(tokens);
  for (const [prefix, property] of Object.entries(properties)) {
    for (const [name, color] of colors) {
      entries.push({
        label: `${prefix}-${name}`,
        detail: `${property}: ${color}`,
        documentation: color,
      });
    }
  }
  return entries;
}

function styleDetail(style: StyleObject): string {
  return Object.entries(style)
    .map(([property, value]) => `${property}: ${value}`)
    .join("; ");
}

function sizingEntries(config: DotConfig): CompletionEntry[] {
  const entries: CompletionEntry[] = [];
  for (const prefix of Object.keys(SIZE_PROP_MAP)) {
    const keys = new Set([
      ...Object.keys(config.tokens.spacing),
      ...Object.keys(SIZE_KEYWORDS),
      ...(prefix === "max-w" ? Object.keys(MAX_WIDTH_KEYWORDS) : []),
    ]);
    for (const key of keys) {
      const detail = styleDetail(resolveSizing(prefix, key, config));
      if (detail) entries.push({ label: `${prefix}-${key}`, detail });
    }
  }
  return entries;
}

function typographyEntries(tokens: ResolvedTokens): CompletionEntry[] {
  const {
    fontSize: FONT_SIZES,
    fontWeight: FONT_WEIGHTS,
    lineHeight: LINE_HEIGHTS,
    letterSpacing: LETTER_SPACINGS,
  } = tokens;
  const entries: CompletionEntry[] = [];
  for (const [k, v] of Object.entries(FONT_SIZES))
    entries.push({ label: `text-${k}`, detail: `fontSize: ${v}` });
  for (const [k, v] of Object.entries(FONT_WEIGHTS))
    entries.push({ label: `font-${k}`, detail: `fontWeight: ${v}` });
  for (const [k, v] of Object.entries(tokens.fontFamily))
    entries.push({ label: `font-${k}`, detail: `fontFamily: ${v}` });
  for (const [k, v] of Object.entries(LINE_HEIGHTS))
    entries.push({ label: `leading-${k}`, detail: `lineHeight: ${v}` });
  for (const [k, v] of Object.entries(LETTER_SPACINGS))
    entries.push({ label: `tracking-${k}`, detail: `letterSpacing: ${v}` });
  entries.push({ label: "text-left", detail: "textAlign: left" });
  entries.push({ label: "text-center", detail: "textAlign: center" });
  entries.push({ label: "text-right", detail: "textAlign: right" });
  entries.push({ label: "text-justify", detail: "textAlign: justify" });
  entries.push({ label: "underline", detail: "textDecoration: underline" });
  entries.push({
    label: "line-through",
    detail: "textDecoration: line-through",
  });
  entries.push({ label: "no-underline", detail: "textDecoration: none" });
  entries.push({ label: "uppercase", detail: "textTransform: uppercase" });
  entries.push({ label: "lowercase", detail: "textTransform: lowercase" });
  entries.push({ label: "capitalize", detail: "textTransform: capitalize" });
  entries.push({ label: "normal-case", detail: "textTransform: none" });
  entries.push({ label: "italic", detail: "fontStyle: italic" });
  entries.push({ label: "not-italic", detail: "fontStyle: normal" });
  entries.push({
    label: "tabular-nums",
    detail: "Tabular figures (web CSS, Native Text, Flutter Text recipe)",
  });
  entries.push({
    label: "truncate",
    detail: "overflow: hidden; textOverflow: ellipsis; whiteSpace: nowrap",
  });
  entries.push({ label: "text-ellipsis", detail: "textOverflow: ellipsis" });
  entries.push({ label: "text-clip", detail: "textOverflow: clip" });
  entries.push({ label: "whitespace-normal", detail: "whiteSpace: normal" });
  entries.push({ label: "whitespace-nowrap", detail: "whiteSpace: nowrap" });
  entries.push({ label: "whitespace-pre", detail: "whiteSpace: pre" });
  entries.push({
    label: "whitespace-pre-wrap",
    detail: "whiteSpace: pre-wrap",
  });
  entries.push({
    label: "whitespace-pre-line",
    detail: "whiteSpace: pre-line",
  });
  entries.push({
    label: "break-normal",
    detail: "overflowWrap: normal; wordBreak: normal",
  });
  entries.push({ label: "break-words", detail: "overflowWrap: break-word" });
  entries.push({ label: "break-all", detail: "wordBreak: break-all" });
  entries.push({ label: "break-keep", detail: "wordBreak: keep-all" });
  return entries;
}

function layoutEntries({
  spacing: SPACING,
}: ResolvedTokens): CompletionEntry[] {
  const DISPLAY: Record<string, string> = {
    block: "block",
    "inline-block": "inline-block",
    inline: "inline",
    flex: "flex",
    "inline-flex": "inline-flex",
    grid: "grid",
    "inline-grid": "inline-grid",
    hidden: "none",
    table: "table",
    "table-row": "table-row",
    "table-cell": "table-cell",
  };
  const POSITION: Record<string, string> = {
    static: "static",
    relative: "relative",
    absolute: "absolute",
    fixed: "fixed",
    sticky: "sticky",
  };
  const INSET_PROP_MAP: Record<string, readonly string[]> = {
    top: ["top"],
    right: ["right"],
    bottom: ["bottom"],
    left: ["left"],
    inset: ["top", "right", "bottom", "left"],
    "inset-x": ["left", "right"],
    "inset-y": ["top", "bottom"],
  };
  const INSET_KEYWORDS: Record<string, string> = {
    auto: "auto",
    full: "100%",
    "1/2": "50%",
    "1/3": "33.333%",
    "2/3": "66.667%",
    "1/4": "25%",
    "3/4": "75%",
  };
  const entries: CompletionEntry[] = [];
  for (const [k, v] of Object.entries(DISPLAY))
    entries.push({ label: k, detail: `display: ${v}` });
  for (const [k, v] of Object.entries(POSITION))
    entries.push({ label: k, detail: `position: ${v}` });
  for (const [prefix, props] of Object.entries(INSET_PROP_MAP)) {
    for (const [val, cssVal] of Object.entries(SPACING)) {
      entries.push({
        label: `${prefix}-${val}`,
        detail: props.map((p) => `${p}: ${cssVal}`).join("; "),
      });
    }
    for (const [val, cssVal] of Object.entries(INSET_KEYWORDS)) {
      entries.push({
        label: `${prefix}-${val}`,
        detail: props.map((p) => `${p}: ${cssVal}`).join("; "),
      });
    }
  }
  for (const z of [0, 10, 20, 30, 40, 50])
    entries.push({ label: `z-${z}`, detail: `zIndex: ${z}` });
  entries.push({ label: "z-auto", detail: "zIndex: auto" });
  for (const op of [
    0, 5, 10, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90, 95, 100,
  ]) {
    entries.push({ label: `opacity-${op}`, detail: `opacity: ${op / 100}` });
  }
  entries.push({ label: "visible", detail: "visibility: visible" });
  entries.push({ label: "invisible", detail: "visibility: hidden" });
  entries.push({ label: "collapse", detail: "visibility: collapse" });
  for (const v of ["auto", "hidden", "clip", "visible", "scroll"]) {
    entries.push({ label: `overflow-${v}`, detail: `overflow: ${v}` });
    entries.push({ label: `overflow-x-${v}`, detail: `overflowX: ${v}` });
    entries.push({ label: `overflow-y-${v}`, detail: `overflowY: ${v}` });
  }
  entries.push({ label: "aspect-auto", detail: "aspectRatio: auto" });
  entries.push({ label: "aspect-square", detail: "aspectRatio: 1 / 1" });
  entries.push({ label: "aspect-video", detail: "aspectRatio: 16 / 9" });
  entries.push({ label: "float-left", detail: "float: left" });
  entries.push({ label: "float-right", detail: "float: right" });
  entries.push({ label: "float-none", detail: "float: none" });
  entries.push({ label: "clear-left", detail: "clear: left" });
  entries.push({ label: "clear-right", detail: "clear: right" });
  entries.push({ label: "clear-both", detail: "clear: both" });
  entries.push({ label: "clear-none", detail: "clear: none" });
  entries.push({ label: "isolate", detail: "isolation: isolate" });
  entries.push({ label: "isolation-auto", detail: "isolation: auto" });
  entries.push({ label: "box-border", detail: "boxSizing: border-box" });
  entries.push({ label: "box-content", detail: "boxSizing: content-box" });
  entries.push({
    label: "container",
    detail: styleDetail(resolveLayout("container")),
  });
  return entries;
}

function flexboxEntries(config: DotConfig): CompletionEntry[] {
  const { spacing: SPACING } = config.tokens;
  const entries: CompletionEntry[] = [];
  const FLEX_DIRECTION = {
    "flex-row": "row",
    "flex-row-reverse": "row-reverse",
    "flex-col": "column",
    "flex-col-reverse": "column-reverse",
  };
  const FLEX_WRAP = {
    "flex-wrap": "wrap",
    "flex-wrap-reverse": "wrap-reverse",
    "flex-nowrap": "nowrap",
  };
  const ALIGN_ITEMS = {
    "items-start": "flex-start",
    "items-end": "flex-end",
    "items-center": "center",
    "items-baseline": "baseline",
    "items-stretch": "stretch",
  };
  const ALIGN_SELF = {
    "self-auto": "auto",
    "self-start": "flex-start",
    "self-end": "flex-end",
    "self-center": "center",
    "self-stretch": "stretch",
  };
  const JUSTIFY_CONTENT = {
    "justify-start": "flex-start",
    "justify-end": "flex-end",
    "justify-center": "center",
    "justify-between": "space-between",
    "justify-around": "space-around",
    "justify-evenly": "space-evenly",
  };
  const ALIGN_CONTENT = {
    "content-start": "flex-start",
    "content-end": "flex-end",
    "content-center": "center",
    "content-between": "space-between",
    "content-around": "space-around",
    "content-evenly": "space-evenly",
    "content-stretch": "stretch",
  };
  const FLEX_VALUES = {
    "flex-1": "1 1 0%",
    "flex-auto": "1 1 auto",
    "flex-initial": "0 1 auto",
    "flex-none": "none",
  };
  const PLACE_CONTENT = {
    "place-content-start": "start",
    "place-content-end": "end",
    "place-content-center": "center",
    "place-content-between": "space-between",
    "place-content-around": "space-around",
    "place-content-evenly": "space-evenly",
    "place-content-stretch": "stretch",
  };
  const PLACE_ITEMS = {
    "place-items-start": "start",
    "place-items-end": "end",
    "place-items-center": "center",
    "place-items-baseline": "baseline",
    "place-items-stretch": "stretch",
  };
  const PLACE_SELF = {
    "place-self-auto": "auto",
    "place-self-start": "start",
    "place-self-end": "end",
    "place-self-center": "center",
    "place-self-stretch": "stretch",
  };

  for (const [k, v] of Object.entries(FLEX_DIRECTION))
    entries.push({ label: k, detail: `flexDirection: ${v}` });
  for (const [k, v] of Object.entries(FLEX_WRAP))
    entries.push({ label: k, detail: `flexWrap: ${v}` });
  for (const [k, v] of Object.entries(ALIGN_ITEMS))
    entries.push({ label: k, detail: `alignItems: ${v}` });
  for (const [k, v] of Object.entries(ALIGN_SELF))
    entries.push({ label: k, detail: `alignSelf: ${v}` });
  for (const [k, v] of Object.entries(JUSTIFY_CONTENT))
    entries.push({ label: k, detail: `justifyContent: ${v}` });
  for (const [k, v] of Object.entries(ALIGN_CONTENT))
    entries.push({ label: k, detail: `alignContent: ${v}` });
  for (const [k, v] of Object.entries(FLEX_VALUES))
    entries.push({ label: k, detail: `flex: ${v}` });
  for (const [k, v] of Object.entries(PLACE_CONTENT))
    entries.push({ label: k, detail: `placeContent: ${v}` });
  for (const [k, v] of Object.entries(PLACE_ITEMS))
    entries.push({ label: k, detail: `placeItems: ${v}` });
  for (const [k, v] of Object.entries(PLACE_SELF))
    entries.push({ label: k, detail: `placeSelf: ${v}` });
  for (const name of ["grow", "shrink"]) {
    const prefix = `flex-${name}`;
    for (const value of ["", "0", "2", "10", "[0.25]"]) {
      const suffix = value ? `-${value}` : "";
      const detail = styleDetail(resolveFlexbox(prefix, value, config));
      entries.push({ label: `${name}${suffix}`, detail });
      entries.push({ label: `${prefix}${suffix}`, detail });
    }
  }
  for (const [val, cssVal] of Object.entries(SPACING)) {
    entries.push({ label: `basis-${val}`, detail: `flexBasis: ${cssVal}` });
  }
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
    entries.push({ label: `order-${n}`, detail: `order: ${n}` });
  }
  entries.push({ label: "order-first", detail: "order: -9999" });
  entries.push({ label: "order-last", detail: "order: 9999" });
  entries.push({ label: "order-none", detail: "order: 0" });
  return entries;
}

function gridEntries(): CompletionEntry[] {
  const entries: CompletionEntry[] = [];
  for (let i = 1; i <= 12; i++) {
    entries.push({
      label: `grid-cols-${i}`,
      detail: `gridTemplateColumns: repeat(${i}, minmax(0, 1fr))`,
    });
    entries.push({
      label: `grid-rows-${i}`,
      detail: `gridTemplateRows: repeat(${i}, minmax(0, 1fr))`,
    });
    entries.push({
      label: `col-span-${i}`,
      detail: `gridColumn: span ${i} / span ${i}`,
    });
    entries.push({
      label: `row-span-${i}`,
      detail: `gridRow: span ${i} / span ${i}`,
    });
  }
  entries.push({
    label: "grid-cols-none",
    detail: "gridTemplateColumns: none",
  });
  entries.push({
    label: "grid-cols-subgrid",
    detail: "gridTemplateColumns: subgrid",
  });
  entries.push({ label: "grid-rows-none", detail: "gridTemplateRows: none" });
  entries.push({
    label: "grid-rows-subgrid",
    detail: "gridTemplateRows: subgrid",
  });
  entries.push({ label: "col-auto", detail: "gridColumn: auto" });
  entries.push({ label: "col-span-full", detail: "gridColumn: 1 / -1" });
  entries.push({ label: "row-auto", detail: "gridRow: auto" });
  entries.push({ label: "row-span-full", detail: "gridRow: 1 / -1" });
  // col-start / col-end (1–13) and row-start / row-end (1–7)
  for (let i = 1; i <= 13; i++) {
    entries.push({
      label: `col-start-${i}`,
      detail: `gridColumnStart: ${i}`,
    });
    entries.push({
      label: `col-end-${i}`,
      detail: `gridColumnEnd: ${i}`,
    });
  }
  entries.push({ label: "col-start-auto", detail: "gridColumnStart: auto" });
  entries.push({ label: "col-end-auto", detail: "gridColumnEnd: auto" });
  for (let i = 1; i <= 7; i++) {
    entries.push({
      label: `row-start-${i}`,
      detail: `gridRowStart: ${i}`,
    });
    entries.push({
      label: `row-end-${i}`,
      detail: `gridRowEnd: ${i}`,
    });
  }
  entries.push({ label: "row-start-auto", detail: "gridRowStart: auto" });
  entries.push({ label: "row-end-auto", detail: "gridRowEnd: auto" });
  for (const flow of ["row", "col", "dense", "row-dense", "col-dense"]) {
    entries.push({
      label: `grid-flow-${flow}`,
      detail: `gridAutoFlow: ${flow.replace("-", " ")}`,
    });
  }
  entries.push({ label: "auto-cols-auto", detail: "gridAutoColumns: auto" });
  entries.push({
    label: "auto-cols-min",
    detail: "gridAutoColumns: min-content",
  });
  entries.push({
    label: "auto-cols-max",
    detail: "gridAutoColumns: max-content",
  });
  entries.push({
    label: "auto-cols-fr",
    detail: "gridAutoColumns: minmax(0, 1fr)",
  });
  entries.push({ label: "auto-rows-auto", detail: "gridAutoRows: auto" });
  entries.push({ label: "auto-rows-min", detail: "gridAutoRows: min-content" });
  entries.push({ label: "auto-rows-max", detail: "gridAutoRows: max-content" });
  entries.push({
    label: "auto-rows-fr",
    detail: "gridAutoRows: minmax(0, 1fr)",
  });
  return entries;
}

function borderEntries({
  spacing: SPACING,
  borderRadius: BORDER_RADIUS,
}: ResolvedTokens): CompletionEntry[] {
  const BORDER_WIDTH_PROP_MAP: Record<string, readonly string[]> = {
    border: ["borderWidth"],
    "border-t": ["borderTopWidth"],
    "border-r": ["borderRightWidth"],
    "border-b": ["borderBottomWidth"],
    "border-l": ["borderLeftWidth"],
    "border-x": ["borderLeftWidth", "borderRightWidth"],
    "border-y": ["borderTopWidth", "borderBottomWidth"],
  };
  const BORDER_WIDTHS: Record<string, string> = {
    "": "1px",
    "0": "0px",
    "2": "2px",
    "4": "4px",
    "8": "8px",
  };
  const BORDER_RADIUS_PROP_MAP: Record<string, readonly string[]> = {
    rounded: ["borderRadius"],
    "rounded-t": ["borderTopLeftRadius", "borderTopRightRadius"],
    "rounded-r": ["borderTopRightRadius", "borderBottomRightRadius"],
    "rounded-b": ["borderBottomLeftRadius", "borderBottomRightRadius"],
    "rounded-l": ["borderTopLeftRadius", "borderBottomLeftRadius"],
    "rounded-tl": ["borderTopLeftRadius"],
    "rounded-tr": ["borderTopRightRadius"],
    "rounded-bl": ["borderBottomLeftRadius"],
    "rounded-br": ["borderBottomRightRadius"],
  };
  const BORDER_STYLES = {
    solid: "solid",
    dashed: "dashed",
    dotted: "dotted",
    double: "double",
    none: "none",
  };
  const entries: CompletionEntry[] = [];
  for (const [prefix, props] of Object.entries(BORDER_WIDTH_PROP_MAP)) {
    for (const [key, val] of Object.entries(BORDER_WIDTHS)) {
      const label = key === "" ? prefix : `${prefix}-${key}`;
      entries.push({
        label,
        detail: props.map((p) => `${p}: ${val}`).join("; "),
      });
    }
  }
  for (const [prefix, props] of Object.entries(BORDER_RADIUS_PROP_MAP)) {
    for (const [key, val] of Object.entries(BORDER_RADIUS)) {
      const label = key === "" ? prefix : `${prefix}-${key}`;
      entries.push({
        label,
        detail: props.map((p) => `${p}: ${val}`).join("; "),
      });
    }
  }
  for (const [k, v] of Object.entries(BORDER_STYLES)) {
    entries.push({ label: `border-${k}`, detail: `borderStyle: ${v}` });
  }
  entries.push({ label: "outline", detail: "outline: 1px solid" });
  entries.push({
    label: "outline-none",
    detail: "outline: 2px solid transparent; outlineOffset: 2px",
  });
  entries.push({ label: "outline-dashed", detail: "outlineStyle: dashed" });
  entries.push({ label: "outline-dotted", detail: "outlineStyle: dotted" });
  entries.push({ label: "outline-double", detail: "outlineStyle: double" });
  for (const w of [0, 1, 2, 4, 8]) {
    entries.push({ label: `outline-${w}`, detail: `outlineWidth: ${w}px` });
    entries.push({
      label: `outline-offset-${w}`,
      detail: `outlineOffset: ${w}px`,
    });
  }
  entries.push({
    label: "ring",
    detail: "boxShadow: 0 0 0 3px var(--ring-color)",
  });
  for (const w of [0, 1, 2, 4, 8]) {
    entries.push({
      label: `ring-${w}`,
      detail: `boxShadow: 0 0 0 ${w}px var(--ring-color)`,
    });
  }
  for (const [width, offset] of Object.entries(RING_OFFSETS))
    entries.push({
      label: `ring-offset-${width}`,
      detail: `outlineOffset: ${offset}`,
    });
  entries.push({
    label: "ring-inset",
    detail: "boxShadow: inset 0 0 0 3px var(--ring-color)",
  });
  for (const [val] of Object.entries(SPACING)) {
    entries.push({
      label: `divide-x-${val}`,
      detail: "border-left/right divide spacing",
    });
    entries.push({
      label: `divide-y-${val}`,
      detail: "border-top/bottom divide spacing",
    });
  }
  return entries;
}

function shadowEntries({
  shadows: SHADOWS,
}: ResolvedTokens): CompletionEntry[] {
  return Object.entries(SHADOWS).map(([key, v]) => ({
    label: key ? `shadow-${key}` : "shadow",
    detail: `boxShadow: ${v}`,
  }));
}

function backgroundEntries(tokens: ResolvedTokens): CompletionEntry[] {
  const entries: CompletionEntry[] = [];
  entries.push({ label: "bg-auto", detail: "backgroundSize: auto" });
  entries.push({ label: "bg-cover", detail: "backgroundSize: cover" });
  entries.push({ label: "bg-contain", detail: "backgroundSize: contain" });
  for (const pos of [
    "bottom",
    "center",
    "left",
    "left-bottom",
    "left-top",
    "right",
    "right-bottom",
    "right-top",
    "top",
  ]) {
    entries.push({
      label: `bg-${pos}`,
      detail: `backgroundPosition: ${pos.replace("-", " ")}`,
    });
  }
  entries.push({ label: "bg-repeat", detail: "backgroundRepeat: repeat" });
  entries.push({
    label: "bg-no-repeat",
    detail: "backgroundRepeat: no-repeat",
  });
  entries.push({ label: "bg-repeat-x", detail: "backgroundRepeat: repeat-x" });
  entries.push({ label: "bg-repeat-y", detail: "backgroundRepeat: repeat-y" });
  const GRADIENT_DIRS: Record<string, string> = {
    t: "to top",
    tr: "to top right",
    r: "to right",
    br: "to bottom right",
    b: "to bottom",
    bl: "to bottom left",
    l: "to left",
    tl: "to top left",
  };
  for (const [k, dir] of Object.entries(GRADIENT_DIRS)) {
    entries.push({
      label: `bg-gradient-to-${k}`,
      detail: `backgroundImage: linear-gradient(${dir}, ...)`,
    });
  }
  for (const [name, color] of colorValues(tokens)) {
    for (const prefix of ["from", "via", "to"]) {
      entries.push({
        label: `${prefix}-${name}`,
        detail: `gradient ${prefix}: ${color}`,
        documentation: color,
      });
    }
  }
  return entries;
}

function transitionEntries(config: DotConfig): CompletionEntry[] {
  const { transitionProperty, duration, timing } = config.tokens;
  const families = {
    transition: transitionProperty,
    duration,
    delay: duration,
    ease: timing,
  };
  return Object.entries(families).flatMap(([prefix, values]) =>
    Object.keys(values).map((value) => ({
      label: value ? `${prefix}-${value}` : prefix,
      detail: styleDetail(resolveTransition(prefix, value, config)),
    })),
  );
}

function animationEntries(): CompletionEntry[] {
  const entries: CompletionEntry[] = [];
  entries.push({ label: "animate-none", detail: "animation: none" });
  entries.push({
    label: "animate-spin",
    detail: "animation: spin 1s linear infinite",
  });
  entries.push({
    label: "animate-ping",
    detail: "animation: ping 1s cubic-bezier(0, 0, 0.2, 1) infinite",
  });
  entries.push({
    label: "animate-pulse",
    detail: "animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite",
  });
  entries.push({
    label: "animate-bounce",
    detail: "animation: bounce 1s infinite",
  });
  return entries;
}

function transformEntries({
  spacing: SPACING,
}: ResolvedTokens): CompletionEntry[] {
  const entries: CompletionEntry[] = [];
  for (const v of [0, 50, 75, 90, 95, 100, 105, 110, 125, 150]) {
    entries.push({
      label: `scale-${v}`,
      detail: `transform: scale(${v / 100})`,
    });
  }
  for (const deg of [0, 1, 2, 3, 6, 12, 45, 90, 180]) {
    entries.push({
      label: `rotate-${deg}`,
      detail: `transform: rotate(${deg}deg)`,
    });
    if (deg !== 0)
      entries.push({
        label: `-rotate-${deg}`,
        detail: `transform: rotate(-${deg}deg)`,
      });
  }
  for (const [val, cssVal] of Object.entries(SPACING)) {
    entries.push({
      label: `translate-x-${val}`,
      detail: `transform: translateX(${cssVal})`,
    });
    entries.push({
      label: `translate-y-${val}`,
      detail: `transform: translateY(${cssVal})`,
    });
    entries.push({
      label: `-translate-x-${val}`,
      detail: `transform: translateX(-${cssVal})`,
    });
    entries.push({
      label: `-translate-y-${val}`,
      detail: `transform: translateY(-${cssVal})`,
    });
  }
  // scale-x / scale-y
  for (const v of [0, 50, 75, 90, 95, 100, 105, 110, 125, 150]) {
    entries.push({
      label: `scale-x-${v}`,
      detail: `transform: scaleX(${v / 100})`,
    });
    entries.push({
      label: `scale-y-${v}`,
      detail: `transform: scaleY(${v / 100})`,
    });
  }
  // skew
  for (const deg of [0, 1, 2, 3, 6, 12]) {
    entries.push({
      label: `skew-x-${deg}`,
      detail: `transform: skewX(${deg}deg)`,
    });
    entries.push({
      label: `skew-y-${deg}`,
      detail: `transform: skewY(${deg}deg)`,
    });
    if (deg !== 0) {
      entries.push({
        label: `-skew-x-${deg}`,
        detail: `transform: skewX(-${deg}deg)`,
      });
      entries.push({
        label: `-skew-y-${deg}`,
        detail: `transform: skewY(-${deg}deg)`,
      });
    }
  }
  // transform-origin
  const TRANSFORM_ORIGIN: Record<string, string> = {
    center: "center",
    top: "top",
    "top-right": "top right",
    right: "right",
    "bottom-right": "bottom right",
    bottom: "bottom",
    "bottom-left": "bottom left",
    left: "left",
    "top-left": "top left",
  };
  for (const [k, v] of Object.entries(TRANSFORM_ORIGIN)) {
    entries.push({
      label: `origin-${k}`,
      detail: `transformOrigin: ${v}`,
    });
  }
  return entries;
}

function filterEntries(): CompletionEntry[] {
  const entries: CompletionEntry[] = [];
  const BLUR: Record<string, string> = {
    none: "0",
    sm: "4px",
    "": "8px",
    md: "12px",
    lg: "16px",
    xl: "24px",
    "2xl": "40px",
    "3xl": "64px",
  };
  for (const [k, v] of Object.entries(BLUR)) {
    const label = k === "" ? "blur" : `blur-${k}`;
    entries.push({ label, detail: `filter: blur(${v})` });
    const bdLabel = k === "" ? "backdrop-blur" : `backdrop-blur-${k}`;
    entries.push({ label: bdLabel, detail: `backdropFilter: blur(${v})` });
  }
  for (const v of [0, 50, 75, 90, 95, 100, 105, 110, 125, 150, 200]) {
    entries.push({
      label: `brightness-${v}`,
      detail: `filter: brightness(${v / 100})`,
    });
    entries.push({
      label: `contrast-${v}`,
      detail: `filter: contrast(${v / 100})`,
    });
    entries.push({
      label: `saturate-${v}`,
      detail: `filter: saturate(${v / 100})`,
    });
  }
  entries.push({ label: "grayscale", detail: "filter: grayscale(100%)" });
  entries.push({ label: "grayscale-0", detail: "filter: grayscale(0)" });
  entries.push({ label: "invert", detail: "filter: invert(100%)" });
  entries.push({ label: "invert-0", detail: "filter: invert(0)" });
  entries.push({ label: "sepia", detail: "filter: sepia(100%)" });
  entries.push({ label: "sepia-0", detail: "filter: sepia(0)" });

  // hue-rotate
  for (const deg of [0, 15, 30, 60, 90, 180]) {
    entries.push({
      label: `hue-rotate-${deg}`,
      detail: `filter: hue-rotate(${deg}deg)`,
    });
  }

  // drop-shadow presets
  entries.push({
    label: "drop-shadow-sm",
    detail: "filter: drop-shadow(0 1px 1px rgb(0 0 0 / 0.05))",
  });
  entries.push({
    label: "drop-shadow",
    detail:
      "filter: drop-shadow(0 1px 2px rgb(0 0 0 / 0.1)) drop-shadow(0 1px 1px rgb(0 0 0 / 0.06))",
  });
  entries.push({
    label: "drop-shadow-md",
    detail:
      "filter: drop-shadow(0 4px 3px rgb(0 0 0 / 0.07)) drop-shadow(0 2px 2px rgb(0 0 0 / 0.06))",
  });
  entries.push({
    label: "drop-shadow-lg",
    detail:
      "filter: drop-shadow(0 10px 8px rgb(0 0 0 / 0.04)) drop-shadow(0 4px 3px rgb(0 0 0 / 0.1))",
  });
  entries.push({
    label: "drop-shadow-xl",
    detail:
      "filter: drop-shadow(0 20px 13px rgb(0 0 0 / 0.03)) drop-shadow(0 8px 5px rgb(0 0 0 / 0.08))",
  });
  entries.push({
    label: "drop-shadow-2xl",
    detail: "filter: drop-shadow(0 25px 25px rgb(0 0 0 / 0.15))",
  });
  entries.push({
    label: "drop-shadow-none",
    detail: "filter: drop-shadow(0 0 0 transparent)",
  });

  // mix-blend-mode
  for (const mode of [
    "normal",
    "multiply",
    "screen",
    "overlay",
    "darken",
    "lighten",
    "color-dodge",
    "color-burn",
    "hard-light",
    "soft-light",
    "difference",
    "exclusion",
    "hue",
    "saturation",
    "color",
    "luminosity",
    "plus-lighter",
  ]) {
    entries.push({
      label: `mix-blend-${mode}`,
      detail: `mixBlendMode: ${mode}`,
    });
  }

  // backdrop filter variants (non-blur) — each matches its own token table
  for (const v of [0, 50, 75, 90, 95, 100, 105, 110, 125, 150, 200]) {
    entries.push({
      label: `backdrop-brightness-${v}`,
      detail: `backdropFilter: brightness(${v / 100})`,
    });
  }
  for (const v of [0, 50, 75, 100, 125, 150, 200]) {
    entries.push({
      label: `backdrop-contrast-${v}`,
      detail: `backdropFilter: contrast(${v / 100})`,
    });
  }
  for (const v of [0, 50, 100, 150, 200]) {
    entries.push({
      label: `backdrop-saturate-${v}`,
      detail: `backdropFilter: saturate(${v / 100})`,
    });
  }
  entries.push({
    label: "backdrop-grayscale",
    detail: "backdropFilter: grayscale(100%)",
  });
  entries.push({
    label: "backdrop-grayscale-0",
    detail: "backdropFilter: grayscale(0)",
  });
  entries.push({
    label: "backdrop-invert",
    detail: "backdropFilter: invert(100%)",
  });
  entries.push({
    label: "backdrop-invert-0",
    detail: "backdropFilter: invert(0)",
  });
  entries.push({
    label: "backdrop-sepia",
    detail: "backdropFilter: sepia(100%)",
  });
  entries.push({
    label: "backdrop-sepia-0",
    detail: "backdropFilter: sepia(0)",
  });
  for (const deg of [0, 15, 30, 60, 90, 180]) {
    entries.push({
      label: `backdrop-hue-rotate-${deg}`,
      detail: `backdropFilter: hue-rotate(${deg}deg)`,
    });
  }
  for (const v of [0, 5, 10, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90, 95, 100]) {
    entries.push({
      label: `backdrop-opacity-${v}`,
      detail: `backdropFilter: opacity(${v / 100})`,
    });
  }

  return entries;
}

function interactivityEntries(): CompletionEntry[] {
  const entries: CompletionEntry[] = [];
  const CURSOR = [
    "cursor-auto",
    "cursor-default",
    "cursor-pointer",
    "cursor-wait",
    "cursor-text",
    "cursor-move",
    "cursor-not-allowed",
    "cursor-none",
    "cursor-grab",
    "cursor-grabbing",
    "cursor-crosshair",
    "cursor-help",
    "cursor-progress",
  ];
  for (const c of CURSOR)
    entries.push({ label: c, detail: `cursor: ${c.replace("cursor-", "")}` });
  entries.push({ label: "select-none", detail: "userSelect: none" });
  entries.push({ label: "select-text", detail: "userSelect: text" });
  entries.push({ label: "select-all", detail: "userSelect: all" });
  entries.push({ label: "select-auto", detail: "userSelect: auto" });
  entries.push({ label: "pointer-events-none", detail: "pointerEvents: none" });
  entries.push({ label: "pointer-events-auto", detail: "pointerEvents: auto" });
  entries.push({ label: "resize-none", detail: "resize: none" });
  entries.push({ label: "resize", detail: "resize: both" });
  entries.push({ label: "resize-y", detail: "resize: vertical" });
  entries.push({ label: "resize-x", detail: "resize: horizontal" });
  entries.push({ label: "appearance-none", detail: "appearance: none" });
  entries.push({ label: "appearance-auto", detail: "appearance: auto" });
  entries.push({ label: "touch-none", detail: "touchAction: none" });
  entries.push({ label: "touch-auto", detail: "touchAction: auto" });
  entries.push({ label: "touch-pan-x", detail: "touchAction: pan-x" });
  entries.push({ label: "touch-pan-y", detail: "touchAction: pan-y" });
  entries.push({
    label: "touch-manipulation",
    detail: "touchAction: manipulation",
  });
  entries.push({ label: "will-change-auto", detail: "willChange: auto" });
  entries.push({
    label: "will-change-scroll",
    detail: "willChange: scroll-position",
  });
  entries.push({
    label: "will-change-contents",
    detail: "willChange: contents",
  });
  entries.push({
    label: "will-change-transform",
    detail: "willChange: transform",
  });
  entries.push({
    label: "sr-only",
    detail: "position: absolute; width: 1px; height: 1px; clip: rect(0,0,0,0)",
  });
  entries.push({
    label: "not-sr-only",
    detail: "position: static; width: auto; height: auto",
  });
  entries.push({ label: "object-contain", detail: "objectFit: contain" });
  entries.push({ label: "object-cover", detail: "objectFit: cover" });
  entries.push({ label: "object-fill", detail: "objectFit: fill" });
  entries.push({ label: "object-none", detail: "objectFit: none" });
  entries.push({ label: "object-scale-down", detail: "objectFit: scale-down" });
  entries.push({ label: "list-none", detail: "listStyleType: none" });
  entries.push({ label: "list-disc", detail: "listStyleType: disc" });
  entries.push({ label: "list-decimal", detail: "listStyleType: decimal" });
  entries.push({ label: "list-inside", detail: "listStylePosition: inside" });
  entries.push({ label: "list-outside", detail: "listStylePosition: outside" });
  entries.push({ label: "table-auto", detail: "tableLayout: auto" });
  entries.push({ label: "table-fixed", detail: "tableLayout: fixed" });
  entries.push({
    label: "border-collapse",
    detail: "borderCollapse: collapse",
  });
  entries.push({
    label: "border-separate",
    detail: "borderCollapse: separate",
  });
  return entries;
}

const CSS_VARIANTS = [
  "hover",
  "focus",
  "active",
  "focus-visible",
  "focus-within",
  "disabled",
  "dark",
];

/** Keep one immutable-settings catalog per editor or MCP invocation. */
export function createDotAuthoring(projectConfig?: DotUserConfig) {
  const config = resolveConfig(projectConfig);
  let baseByLabel: Map<string, CompletionEntry> | undefined;
  let allEntries: CompletionEntry[] | undefined;
  const variants = new Set([...CSS_VARIANTS, ...config.breakpointOrder]);

  function getBase() {
    if (!baseByLabel) {
      const tokens = config.tokens;
      const groups = {
        spacing: spacingEntries(tokens),
        color: colorEntries(tokens),
        sizing: sizingEntries(config),
        typography: typographyEntries(tokens),
        layout: layoutEntries(tokens),
        flexbox: flexboxEntries(config),
        grid: gridEntries(),
        borders: borderEntries(tokens),
        shadow: shadowEntries(tokens),
        background: backgroundEntries(tokens),
        transition: transitionEntries(config),
        transform: transformEntries(tokens),
        filter: filterEntries(),
        animation: animationEntries(),
        interactivity: interactivityEntries(),
      };
      baseByLabel = new Map();
      for (const [category, entries] of Object.entries(groups)) {
        for (const entry of entries) {
          if (!baseByLabel.has(entry.label))
            baseByLabel.set(entry.label, { ...entry, category });
        }
      }
    }
    return baseByLabel;
  }

  function prefixed(entry: CompletionEntry, variant: string): CompletionEntry {
    return {
      ...entry,
      label: `${variant}:${entry.label}`,
      detail: `[${variant}] ${entry.detail}`,
    };
  }

  function getAllCompletions(): CompletionEntry[] {
    return (allEntries ??= [
      ...getBase().values(),
      ...Array.from(variants).flatMap((variant) =>
        Array.from(getBase().values(), (entry) => prefixed(entry, variant)),
      ),
    ]);
  }

  return {
    getAllCompletions,
    getCompletionsForPrefix(prefix: string): CompletionEntry[] {
      if (!prefix) return getAllCompletions();
      const lower = prefix.toLowerCase();
      const colon = lower.indexOf(":");
      if (colon >= 0) {
        const variant = lower.slice(0, colon);
        const utility = lower.slice(colon + 1);
        return variants.has(variant)
          ? Array.from(getBase().values())
              .filter((entry) => entry.label.startsWith(utility))
              .map((entry) => prefixed(entry, variant))
          : [];
      }
      return getAllCompletions().filter((entry) =>
        entry.label.startsWith(lower),
      );
    },
    getCompletionByLabel(label: string): CompletionEntry | undefined {
      const index = label.indexOf(":");
      if (index === -1) return getBase().get(label);
      const variant = label.slice(0, index);
      const entry = getBase().get(label.slice(index + 1));
      return entry && variants.has(variant)
        ? prefixed(entry, variant)
        : undefined;
    },
    getBaseCompletions(): CompletionEntry[] {
      return [...getBase().values()];
    },
  };
}
