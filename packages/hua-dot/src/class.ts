/**
 * dot Class Mode — CSS ruleset generation from utility strings.
 *
 * @example
 * import { dotClass, dotCSS, dotFlush } from '@hua-labs/dot/class';
 *
 * const cls = dotClass('p-4 hover:bg-red-500 group-hover:text-white');
 * // → 'dot-a3f2b1'
 *
 * const { className, css } = dotCSS('p-4 hover:bg-red-500');
 * // css → '.dot-a3f2b1 { padding: 1rem }\n.dot-a3f2b1:hover { ...'
 *
 * const allCSS = dotFlush(); // SSR: collect all generated CSS
 */
export {
  compileDotCSS,
  dotClass,
  dotCSS,
  dotFlush,
  dotRunInScope,
  dotRunInScopeAsync,
  dotReset,
  syncClassConfig,
} from "./adapters/class";
export type {
  DotClassOptions,
  DotClassResult,
  DotInlineGapRule,
  DotInlineRule,
  DotCompileOptions,
} from "./adapters/class";
export { compileDotWebStyles, wrapDotWebStyles } from "./web-styles";
export type { DotWebVariantMode } from "./web-styles";
