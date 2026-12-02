"use client";

import { useCallback, useLayoutEffect, useRef } from "react";
import type { CSSProperties, RefCallback } from "react";
import type { StyleObject } from "@hua-labs/dot";

type Family = "padding" | "margin";
type Side = "Top" | "Right" | "Bottom" | "Left";
type SideProperty = `${Family}${Side}`;
type Attachment = { node: HTMLElement };

// Ref composition attaches an outer ref before the host's own style ref.
// Only that final attachment may restore the family's final merged values.
// This arbitrates bindings on one host; it does not own other DOM styles.
const attachments = new WeakMap<HTMLElement, Set<Attachment>>();

function detach(attachment: Attachment) {
  const attached = attachments.get(attachment.node);
  attached?.delete(attachment);
  if (attached?.size === 0) attachments.delete(attachment.node);
}

function restoreSpacing(
  node: HTMLElement,
  style: CSSProperties | StyleObject | undefined,
) {
  if (!style) return;
  for (const family of ["padding", "margin"] as const) {
    const whole = style[family];
    // Finite families are already normalized by mergeStyles. Preserve opaque
    // declarations as a whole; CSS, not this binding, expands var()/calc().
    if (typeof whole !== "string" || whole === "") continue;
    node.style[family] = whole;
    for (const side of ["Top", "Right", "Bottom", "Left"] as const) {
      const key: SideProperty = `${family}${side}`;
      if (!Object.prototype.hasOwnProperty.call(style, key)) continue;
      const value = style[key];
      node.style[key] =
        value == null || value === ""
          ? ""
          : typeof value === "number"
            ? value === 0
              ? "0"
              : `${value}px`
            : value;
    }
  }
}

/**
 * Explicit Web host attachment for final merged padding/margin styles.
 *
 * Reapplies an opaque shorthand and its final side winners after React commits.
 * It does not parse CSS, read layout, set !important priority or mutate inputs.
 * Compose a caller ref before this ref; the final host attachment owns spacing.
 * Cleanup releases attachment ownership without clearing the element's styles.
 * Existing bare style-object consumers need to attach this ref to opt in.
 *
 * @example
 * const { style, handlers } = useDotMap('p-[var(--spacing)] hover:pl-0');
 * const ref = useWebStyleRef<HTMLDivElement>(style);
 * return <div ref={ref} style={style} {...handlers} />;
 */
export function useWebStyleRef<T extends HTMLElement = HTMLElement>(
  style: CSSProperties | StyleObject | undefined,
): RefCallback<T> {
  const current = useRef<Attachment | undefined>(undefined);
  const ref = useCallback<RefCallback<T>>((node) => {
    if (current.current) detach(current.current);
    current.current = undefined;
    if (!node) return;

    const attachment = { node };
    current.current = attachment;
    let attached = attachments.get(node);
    if (!attached) attachments.set(node, (attached = new Set()));
    attached.add(attachment);

    return () => {
      detach(attachment);
      if (current.current === attachment) current.current = undefined;
    };
  }, []);

  useLayoutEffect(() => {
    const attachment = current.current;
    if (!attachment) return;
    let owner: Attachment | undefined;
    for (const entry of attachments.get(attachment.node) ?? []) owner = entry;
    if (owner === attachment) restoreSpacing(attachment.node, style);
  });

  return ref;
}
