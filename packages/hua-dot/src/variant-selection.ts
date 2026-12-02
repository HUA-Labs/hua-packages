/** Supported state variants for dotMap() */
const STATE_VARIANT_SET = new Set<string>([
  "hover",
  "focus",
  "active",
  "focus-visible",
  "focus-within",
  "disabled",
]);

/** Categorize a token's variants into dark, breakpoint, state, and unsupported */
export function categorizeVariants(
  variants: string[],
  breakpointSet: Set<string>,
): {
  dark: boolean;
  breakpoint: string | null;
  state: string | null;
  unsupported: boolean;
} {
  let dark = false;
  let breakpoint: string | null = null;
  let state: string | null = null;
  let unsupported = false;
  for (const v of variants) {
    if (v === "dark") dark = true;
    else if (breakpointSet.has(v)) breakpoint = v;
    else if (STATE_VARIANT_SET.has(v)) state = v;
    else unsupported = true;
  }
  return { dark, breakpoint, state, unsupported };
}
