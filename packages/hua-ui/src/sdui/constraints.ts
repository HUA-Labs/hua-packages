import type React from "react";
import type { SDUIConstraints } from "./types";

/**
 * constraints → HTML 속성 매핑
 */
export function resolveConstraints(constraints: SDUIConstraints): {
  attrs: Record<string, unknown>;
  style: React.CSSProperties;
} {
  const attrs: Record<string, unknown> = {};
  const style: React.CSSProperties = {};

  if (constraints.role) attrs.role = constraints.role;
  if (constraints.label) attrs["aria-label"] = constraints.label;
  if (constraints.level !== undefined) attrs["aria-level"] = constraints.level;
  if (constraints.hidden !== undefined)
    attrs["aria-hidden"] = constraints.hidden;

  if (constraints.minTapTarget !== undefined) {
    style.minWidth = constraints.minTapTarget;
    style.minHeight = constraints.minTapTarget;
  }
  if (constraints.truncate !== undefined) {
    style.overflow = "hidden";
    style.display = "-webkit-box";
    style.WebkitLineClamp = constraints.truncate;
    style.WebkitBoxOrient = "vertical";
  }

  return { attrs, style };
}
