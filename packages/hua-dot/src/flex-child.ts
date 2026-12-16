import type { StyleObject } from "./types";
import { stripImportant, transformNumber } from "./adapters/shared";

import type { IRFlexChild } from "./codegen/ir";

type FlexMembers = Pick<IRFlexChild, "flexGrow" | "flexShrink" | "flexBasis">;

const members = ["flexGrow", "flexShrink", "flexBasis"] as const;
export function isFlexKey(key: string) {
  return (
    key === "flex" ||
    key === "flexGrow" ||
    key === "flexShrink" ||
    key === "flexBasis"
  );
}

function important(value: unknown) {
  return typeof value === "string" && value.endsWith("!important");
}

// Apply at each merge boundary, before duplicate keys lose their token order.
export function mergeFlex(
  target: StyleObject,
  key: string,
  value: string | number,
) {
  if (!important(value) && (important(target[key]) || important(target.flex)))
    return;
  if (key === "flex") {
    for (const member of members) {
      if (important(value) || !important(target[member])) delete target[member];
    }
  }
  target[key] = value;
}

function factor(text: string) {
  return /^[+]?(?:\d*\.\d+|\d+)(?:e[+-]?\d+)?$/i.test(text) &&
    Number.isFinite(Number(text))
    ? Number(text)
    : undefined;
}

function basis(text: string, remBase: number): FlexMembers["flexBasis"] {
  if (text.toLowerCase() === "auto") return "auto";
  if (text.endsWith("%") && factor(text.slice(0, -1)) !== undefined)
    return text as `${number}%`;
  const length = transformNumber(text, "length", remBase);
  return length !== undefined && length >= 0 ? length : undefined;
}

// Direct adapters also accept hand-written, ordered style objects.
export function resolveFlex(
  style: StyleObject,
  remBase: number,
  drop?: (key: string) => void,
  native = false,
) {
  if (
    style.flex === undefined &&
    members.every((key) => style[key] === undefined)
  )
    return {
      fields: {} as FlexMembers,
      numeric: undefined,
      explicitGrow: false,
    };
  const ordered: StyleObject = {};
  for (const key of Object.keys(style)) {
    if (isFlexKey(key)) mergeFlex(ordered, key, style[key]);
  }
  const result: FlexMembers = {};
  let numeric: number | undefined;
  if (ordered.flex !== undefined) {
    const raw = String(stripImportant(ordered.flex)).trim();
    const keyword = raw.toLowerCase();
    const parts =
      keyword === "none"
        ? ["0", "0", "auto"]
        : keyword === "auto"
          ? ["1", "1", "auto"]
          : keyword === "initial"
            ? ["0", "1", "auto"]
            : raw.split(/\s+/);
    if (parts.length === 1) {
      const grow = factor(raw);
      if (native) {
        // RN numeric flex is a separate API, including negative values.
        numeric = Number.isFinite(Number(raw)) ? Number(raw) : 0;
      } else if (grow !== undefined) {
        Object.assign(result, {
          flexGrow: grow,
          flexShrink: 1,
          flexBasis: "0%",
        });
      } else drop?.("flex");
    } else {
      const grow = factor(parts[0]);
      const shrink = factor(parts[1]);
      const size = basis(parts[2] ?? "", remBase);
      if (
        parts.length === 3 &&
        grow !== undefined &&
        shrink !== undefined &&
        size !== undefined
      )
        Object.assign(result, {
          flexGrow: grow,
          flexShrink: shrink,
          flexBasis: size,
        });
      else drop?.("flex");
    }
  }
  for (const key of members) {
    if (ordered[key] === undefined) continue;
    const text = String(stripImportant(ordered[key])).trim();
    const value = key === "flexBasis" ? basis(text, remBase) : factor(text);
    if (value === undefined) {
      delete result[key];
      drop?.(key);
    } else Object.assign(result, { [key]: value });
  }
  return {
    fields: result,
    numeric,
    explicitGrow: ordered.flexGrow !== undefined,
  };
}
