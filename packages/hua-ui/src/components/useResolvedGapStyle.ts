"use client";

import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefCallback,
} from "react";
import type { DotInlineRule } from "@hua-labs/dot/class";

// CSS aliases share one owner in SSR extraction, React exclusion and replay.
const gapProperties = {
  gap: "gap",
  gridGap: "gap",
  rowGap: "rowGap",
  gridRowGap: "rowGap",
  columnGap: "columnGap",
  gridColumnGap: "columnGap",
} as const;
const gapProperty = (key: string) =>
  Object.prototype.hasOwnProperty.call(gapProperties, key)
    ? gapProperties[key as keyof typeof gapProperties]
    : undefined;
const specified = (v: unknown) =>
  v != null && v !== "" && typeof v !== "boolean";
const cssName = (key: string) =>
  key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
// CSS border shorthands reset the image subproperties, but never radius.
export function isInlineBorderProperty(key: string) {
  const property = cssName(key);
  return (
    (property === "border" || property.startsWith("border-")) &&
    !property.endsWith("-radius") &&
    !["border-spacing", "border-collapse"].includes(property)
  );
}

function ownedProperty(key: string, gap: boolean, border: boolean) {
  const axis = gap && gapProperty(key);
  if (axis) return axis;
  if (border && isInlineBorderProperty(key)) return key;
}

function cssValue(name: string, v: unknown) {
  const unitless = [
    "border-image-outset",
    "border-image-slice",
    "border-image-width",
  ].includes(name);
  return typeof v === "number" && v !== 0 && !unitless ? `${v}px` : String(v);
}

/** Explicit ownership only; mode selection must retain the original style. */
export function gapStyleForOwnership(
  style?: CSSProperties,
): CSSProperties | undefined {
  if (!style) return style;
  const result: CSSProperties = {};
  for (const [key, v] of Object.entries(style)) {
    const property = gapProperty(key);
    if (property) {
      if (!specified(v)) continue;
      delete result[property];
      Object.assign(result, { [property]: v });
    } else Object.assign(result, { [key]: v });
  }
  return result;
}

function initialDeclarations(
  base: CSSProperties,
  explicit: CSSProperties | undefined,
  gap: boolean,
  border: boolean,
) {
  let result: CSSProperties = {};
  for (const source of [base, explicit])
    for (const [key, v] of Object.entries(source ?? {})) {
      if (!specified(v)) continue;
      if (source === explicit && key === "all") result = {};
      const property = ownedProperty(key, gap, border);
      if (!property) continue;
      if (property === "gap") {
        delete result.rowGap;
        delete result.columnGap;
      }
      delete result[property as keyof CSSProperties];
      Object.assign(result, { [property]: v });
    }
  return result;
}

/** One native inline declaration group. Compiler owns predicates and order;
 * the real element/browser owns matching, shorthand expansion and var(). */
export function useResolvedInlineStyle(
  gap: boolean,
  base: CSSProperties,
  explicit: CSSProperties | undefined,
  merged: CSSProperties,
  gapRules: readonly DotInlineRule[] | undefined,
  border: boolean,
  borderRules: readonly DotInlineRule[] | undefined,
): { ref?: RefCallback<HTMLElement>; style: CSSProperties } {
  const node = useRef<HTMLElement>(null);
  const ref = useCallback((el: HTMLElement | null) => {
    node.current = el;
  }, []);
  // React must not independently diff this shorthand/longhand group. SSR and
  // hydration share its initial base; the layout binding publishes later groups.
  const [initial] = useState(() => ({
    ...initialDeclarations(base, explicit, gap, false),
    ...initialDeclarations({}, merged, false, border),
  }));
  useLayoutEffect(() => {
    const el = node.current;
    if ((!gap && !border) || !el) return;
    const rules = [...(gapRules ?? []), ...(borderRules ?? [])];
    const win = el.ownerDocument.defaultView!;
    const queries = new Map<string, MediaQueryList>();
    for (const rule of rules)
      for (const query of rule.media) {
        if (!queries.has(query)) queries.set(query, win.matchMedia(query));
      }
    const clear = (clearGap: boolean, clearBorder: boolean) => {
      if (clearGap) {
        for (const property of new Set(Object.values(gapProperties)))
          el.style.removeProperty(cssName(property));
      }
      if (clearBorder) {
        // CSSOM enumerates the longhands actually set (including logical sides).
        for (const name of Array.from(el.style)) {
          if (isInlineBorderProperty(name)) el.style.removeProperty(name);
        }
      }
    };
    const applySource = (
      source: CSSProperties | undefined,
      ownGap: boolean,
      ownBorder: boolean,
      caller = false,
    ) => {
      for (const [key, v] of Object.entries(source ?? {})) {
        if (!specified(v)) continue;
        if (caller && key === "all") clear(ownGap, ownBorder);
        const property = ownedProperty(key, ownGap, ownBorder);
        if (property) {
          const name = cssName(property);
          el.style.setProperty(name, cssValue(name, v));
        }
      }
    };
    let previous: readonly DotInlineRule[] | undefined;
    const sync = () => {
      const active = rules.filter(
        (rule) =>
          rule.media.every((q) => queries.get(q)!.matches) &&
          el.matches(rule.selector),
      );
      if (
        previous?.length === active.length &&
        active.every((rule, i) => rule === previous![i])
      )
        return;
      previous = active;
      clear(gap, border);
      const projectBorder = Boolean(borderRules?.length);
      applySource(base, gap, projectBorder);
      for (const rule of active)
        for (const [property, v] of rule.declarations)
          el.style.setProperty(property, v);
      applySource(explicit, gap, projectBorder, true);
      // With no conditional border to project, preserve the existing merged
      // inline declarations, including explicit clears and layer rollback.
      if (border && !projectBorder) applySource(merged, false, true, true);
    };
    sync();
    for (const query of queries.values())
      query.addEventListener("change", sync);
    let frame = 0;
    const schedule = () => {
      // Native pseudo states may settle after the event's capture phase.
      if (frame) win.cancelAnimationFrame(frame);
      frame = win.requestAnimationFrame(() => {
        frame = 0;
        sync();
      });
    };
    const interactive = rules.some((rule) =>
      /:(?:hover|active|focus)/.test(rule.selector),
    );
    const events = interactive
      ? [
          "pointerover",
          "pointerout",
          "pointerdown",
          "pointerup",
          "pointercancel",
          "focusin",
          "focusout",
          "keydown",
          "keyup",
        ]
      : [];
    for (const event of events)
      el.ownerDocument.addEventListener(event, schedule, true);
    // Compiler selectors can depend on host attributes and ancestor dark class.
    // Observe only that chain and no style/layout mutations or app stylesheets.
    const observer = rules.length ? new win.MutationObserver(sync) : undefined;
    if (observer) {
      const attributes = ["class"];
      if (rules.some((r) => r.selector.includes("[data-dot-disabled]")))
        attributes.push("data-dot-disabled");
      if (interactive) attributes.push("inert", "tabindex");
      observer.observe(el, { attributes: true, attributeFilter: attributes });
      if (rules.some((r) => r.selector.includes(".dark"))) {
        for (
          let parent = el.parentElement;
          parent;
          parent = parent.parentElement
        ) {
          observer.observe(parent, {
            attributes: true,
            attributeFilter: ["class"],
          });
        }
      }
    }
    return () => {
      for (const query of queries.values())
        query.removeEventListener("change", sync);
      for (const event of events)
        el.ownerDocument.removeEventListener(event, schedule, true);
      observer?.disconnect();
      if (frame) win.cancelAnimationFrame(frame);
    };
  });
  if (!gap && !border) return { style: merged };
  const remaining = { ...merged };
  for (const key of Object.keys(remaining))
    if (ownedProperty(key, gap, border))
      delete remaining[key as keyof CSSProperties];
  return { ref, style: { ...remaining, ...initial } };
}
