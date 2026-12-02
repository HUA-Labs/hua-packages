import { createDot, type DotUserConfig } from "@hua-labs/dot";
import {
  compileDotWebStyles,
  type DotWebVariantMode,
} from "@hua-labs/dot/class";

export interface DotWebStyleEntry {
  dot?: string;
  classDot?: string;
  variantMode?: DotWebVariantMode;
}

/** Compile explicit static roles with the same rules as WebStylesProvider. */
export function compileWebStyles(
  entries: Readonly<Record<string, DotWebStyleEntry>>,
  projectConfig?: DotUserConfig,
): { classes: Record<string, string>; css: string; runtimeEntries: string[] } {
  const engine = createDot(projectConfig);
  const rules = new Set<string>();
  const runtimeEntries: string[] = [];
  const classes = Object.fromEntries(
    Object.entries(entries).flatMap(([name, entry]) => {
      if (entry.dot?.includes("!") || entry.classDot?.includes("!")) {
        runtimeEntries.push(name);
        return [];
      }
      const compatibility = compileDotWebStyles(
        entry.classDot ?? "",
        { layer: "dot-compat" },
        engine.compileDotCSS,
      );
      const primary = compileDotWebStyles(
        entry.dot ?? "",
        { variantMode: entry.variantMode },
        engine.compileDotCSS,
      );
      if (compatibility.css) rules.add(compatibility.css);
      if (primary.css) rules.add(primary.css);
      return [
        [
          name,
          [compatibility.className, primary.className]
            .filter(Boolean)
            .join(" "),
        ],
      ] as const;
    }),
  );
  return { classes, css: [...rules].join("\n"), runtimeEntries };
}
