import type { StyleObject } from "./types";

// Internal parts, never returned by a public target adapter.
export const RING_PARTS = [
  "__dot_ringWidth",
  "__dot_ringColor",
  "__dot_ringDefaultColor",
] as const;

export function ringLayer(style: StyleObject): string | undefined {
  if (!RING_PARTS.some((key) => style[key] !== undefined)) return undefined;
  const values = [
    style.__dot_ringWidth ?? "3px",
    style.__dot_ringColor ?? style.__dot_ringDefaultColor,
  ].map(String);
  const important = values.some((value) => value.endsWith(" !important"));
  return `0 0 0 ${values.map((v) => v.replace(/ !important$/, "")).join(" ")}${important ? " !important" : ""}`;
}
