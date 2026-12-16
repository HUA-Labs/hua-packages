import { parse } from "./parser";
import { resolveLineClamp } from "./resolvers/line-clamp";
import type { DotConfig } from "./types";

/** Keep truncate's clipping, but let a multiline clamp own wrapping in its variant. */
export function parseStyleTokens(input: string, config: DotConfig) {
  const tokens = parse(input);
  if (!input.includes("truncate") || !input.includes("line-clamp-"))
    return tokens;

  const clamps = new Map<string, boolean>();
  for (const token of tokens) {
    if (token.prefix !== "line-clamp") continue;
    const value = resolveLineClamp(
      token.prefix,
      token.value,
      config,
    ).WebkitLineClamp;
    if (value !== undefined) {
      clamps.set(
        token.variants.join(":"),
        typeof value === "number" && value > 1,
      );
    }
  }
  return tokens.map((token) => {
    if (
      token.prefix ||
      token.value !== "truncate" ||
      token.important ||
      !clamps.get(token.variants.join(":"))
    )
      return token;
    return {
      ...token,
      value: "overflow-hidden",
      raw: token.raw.replace(/truncate$/, "overflow-hidden"),
    };
  });
}
