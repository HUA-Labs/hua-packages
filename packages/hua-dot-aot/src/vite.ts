/**
 * Vite plugin for @hua-labs/dot AOT extraction.
 *
 * Replaces static `dot('...')` calls with pre-computed style objects at build time.
 *
 * @example
 * ```ts
 * // vite.config.ts
 * import dotAot from '@hua-labs/dot-aot/vite';
 *
 * export default defineConfig({
 *   plugins: [dotAot()],
 * });
 * ```
 */

import type { Plugin } from "vite";
import { transformSource, type ExtractOptions } from "./extract";
import { compileWebStyles, type DotWebStyleEntry } from "./web";

const WEB_MODULE = "virtual:hua-dot/web";
const WEB_CSS = "virtual:hua-dot/web.css";
const RESOLVED_WEB_MODULE = `\0${WEB_MODULE}`;
const RESOLVED_WEB_CSS = `\0${WEB_CSS}`;

export interface DotAotViteOptions extends ExtractOptions {
  /** File extensions to process. Default: ['.ts', '.tsx', '.js', '.jsx'] */
  include?: string[];
  /** File patterns to exclude. Default: ['node_modules'] */
  exclude?: string[];
  /** Static web roles exposed by importing virtual:hua-dot/web. */
  webStyles?: Readonly<Record<string, DotWebStyleEntry>>;
}

export default function dotAotVite(options?: DotAotViteOptions): Plugin {
  const include = options?.include ?? [".ts", ".tsx", ".js", ".jsx"];
  const exclude = options?.exclude ?? ["node_modules"];
  const projectConfig = structuredClone(options?.projectConfig);
  const web =
    options?.webStyles && compileWebStyles(options.webStyles, projectConfig);

  let totalExtractions = 0;

  return {
    name: "dot-aot",
    enforce: "pre",

    resolveId(id) {
      if (!web) return;
      if (id === WEB_MODULE) return RESOLVED_WEB_MODULE;
      if (id === WEB_CSS) return RESOLVED_WEB_CSS;
    },

    load(id) {
      if (!web) return;
      if (id === RESOLVED_WEB_MODULE) {
        return `import ${JSON.stringify(WEB_CSS)};\nexport const classes = JSON.parse(${JSON.stringify(JSON.stringify(web.classes))});\nexport const runtimeEntries = ${JSON.stringify(web.runtimeEntries)};`;
      }
      if (id === RESOLVED_WEB_CSS) return web.css;
    },

    transform(code, id) {
      const queryIndex = id.search(/[?#]/u);
      const pathname = queryIndex === -1 ? id : id.slice(0, queryIndex);
      // Filter by extension
      if (!include.some((ext) => pathname.endsWith(ext))) return null;
      // Filter by exclude patterns
      if (exclude.some((pat) => pathname.includes(pat))) return null;

      const result = transformSource(code, {
        functionNames: options?.functionNames,
        target: options?.target,
        projectConfig,
      });

      if (!result) return null;

      totalExtractions += result.extractions;
      return { code: result.code, map: null };
    },

    buildEnd() {
      if (totalExtractions > 0) {
        console.log(
          `[dot-aot] Extracted ${totalExtractions} static dot() calls`,
        );
      }
    },
  };
}
