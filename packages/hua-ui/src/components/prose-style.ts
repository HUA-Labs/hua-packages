import { dotMap, type DotOptions, type StyleObject } from "@hua-labs/dot";
import { mergeStyles } from "../hooks/useDotMap";
import { webRecipeStyle, type WebRecipeRule } from "./web-recipe-style";

// Prose already resolves viewport/theme values inline. Let CSS select only
// the interactive deltas, using Dot's complete values for composite properties.
export function resolveProseStateStyle(dot: string, env: DotOptions) {
  const map = dotMap(dot, env);
  const states = ["hover", "focus", "focus-visible", "disabled"] as const;
  const rules: WebRecipeRule[] = [];
  const reset: StyleObject = {};
  const variables: StyleObject = {};

  // When a state changes gap, bind its two axes independently so that caller
  // rowGap/columnGap can override and restore either one on the same element.
  const gapState = states.some((state) => {
    const delta = map[state];
    return (
      delta && ("gap" in delta || "rowGap" in delta || "columnGap" in delta)
    );
  });
  const axes = gapState
    ? { rowGap: undefined, columnGap: undefined }
    : undefined;
  const base = mergeStyles(axes, map.base);
  const inline = { ...base };

  for (const state of states) {
    const delta = map[state];
    if (!delta) continue;
    const declarations: StyleObject = {};
    for (const [key, value] of Object.entries(mergeStyles(axes, delta))) {
      if (value == null) continue;
      const property = key.replace(
        /[A-Z]/g,
        (letter) => "-" + letter.toLowerCase(),
      );
      const active = "--hua-prose-state-" + property;
      const source = "--hua-prose-" + state + "-" + property;
      variables[source] = value;
      const fallback = base[key as keyof typeof base];
      if (fallback != null) {
        reset[active] = "initial";
        declarations[active] = `var(${source})`;
        Object.assign(inline, { [key]: `var(${active}, ${fallback})` });
      } else {
        declarations[key] = `var(${source})`;
      }
    }
    const selector =
      state === "disabled"
        ? "[data-dot-disabled]"
        : `:${state}:not([data-dot-disabled])`;
    rules.push([selector, declarations]);
  }
  const sheet = rules.length
    ? webRecipeStyle("prose-state", reset, rules, "dot")
    : undefined;
  return { inline: mergeStyles(inline, variables), sheet };
}
