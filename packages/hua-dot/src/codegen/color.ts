/** CSS hex is RGB/RGBA, not the ARGB integer convention used by native code.
 * Keep this private to codegen; unresolved CSS colors still belong to callers. */
export function normalizeCodegenColor(
  value: string,
): { hex: string; opacity: number } | null {
  if (value === "transparent") return { hex: "#000000", opacity: 0 };
  const match = /^#([\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i.exec(value);
  if (!match) return null;
  let digits = match[1];
  if (digits.length <= 4)
    digits = [...digits].map((digit) => digit + digit).join("");
  return {
    hex: `#${digits.slice(0, 6)}`,
    opacity: digits.length === 8 ? parseInt(digits.slice(6), 16) / 255 : 1,
  };
}

/** Pure absolute-sRGB parser shared by emitters and raw shadow adapters.
 * Contextual/relative colors and the emitter's IR-opacity override remain caller-owned. */
export function normalizeCodegenRgb(
  value: string,
): { hex: string; opacity: number } | null {
  const match = /^rgba?\(([^()]*)\)$/i.exec(value.trim());
  if (!match) return null;
  const body = match[1].trim();
  let channels: string[];
  let alpha: string | undefined;
  if (body.includes(",")) {
    const parts = body.split(",").map((part) => part.trim());
    if (parts.length !== 3 && parts.length !== 4) return null;
    channels = parts.slice(0, 3);
    alpha = parts[3];
    // CSS legacy comma syntax requires three numbers or three percentages.
    const percentCount = channels.filter((part) => part.endsWith("%")).length;
    if (percentCount !== 0 && percentCount !== 3) return null;
  } else {
    const parts = body.split("/");
    if (parts.length > 2) return null;
    channels = parts[0].trim().split(/\s+/);
    if (channels.length !== 3) return null;
    alpha = parts[1]?.trim();
  }
  const scalar = (raw: string, maximum: number): number | null => {
    const token = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(%)?$/i.exec(raw);
    if (!token) return null;
    const n = Number(token[1]);
    if (!Number.isFinite(n)) return null;
    const scaled = token[2] ? (n / 100) * maximum : n;
    return Math.min(maximum, Math.max(0, scaled));
  };
  const rgb = channels.map((part) => scalar(part, 255));
  const opacity = alpha === undefined ? 1 : scalar(alpha, 1);
  if (rgb.some((n) => n === null) || opacity === null) return null;
  return {
    hex: `#${rgb.map((n) => Math.round(n!).toString(16).padStart(2, "0")).join("")}`,
    opacity,
  };
}
