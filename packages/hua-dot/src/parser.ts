import type { DotToken } from './types';
import {
  DISPLAY,
  POSITION,
  FLEX_DIRECTION,
  FLEX_WRAP,
  ALIGN_ITEMS,
  ALIGN_SELF,
  JUSTIFY_CONTENT,
  ALIGN_CONTENT,
  FLEX_GROW,
  FLEX_SHRINK,
  GRID_FLOW,
  CURSOR,
  USER_SELECT,
  RESIZE,
  POINTER_EVENTS,
  APPEARANCE,
  WHITESPACE,
  WORD_BREAK,
  TOUCH_ACTION,
  WILL_CHANGE,
  FLOAT,
  CLEAR,
  ISOLATION,
  OBJECT_FIT,
  OBJECT_POSITION,
  PLACE_CONTENT,
  PLACE_ITEMS,
  PLACE_SELF,
} from './tokens';

/**
 * Set of standalone tokens that have no prefix-value structure.
 * These map directly to style objects without splitting.
 */
const STANDALONE_TOKENS = new Set<string>([
  // display
  ...Object.keys(DISPLAY),
  // position
  ...Object.keys(POSITION),
  // flexbox standalone
  ...Object.keys(FLEX_DIRECTION),
  ...Object.keys(FLEX_WRAP),
  ...Object.keys(ALIGN_ITEMS),
  ...Object.keys(ALIGN_SELF),
  ...Object.keys(JUSTIFY_CONTENT),
  ...Object.keys(ALIGN_CONTENT),
  ...Object.keys(FLEX_GROW),
  ...Object.keys(FLEX_SHRINK),
  // text transform
  'uppercase',
  'lowercase',
  'capitalize',
  'normal-case',
  // overflow
  'box-border',
  'box-content',
  'overflow-hidden',
  'overflow-auto',
  'overflow-scroll',
  'overflow-visible',
  'truncate',
  // visibility
  'visible',
  'invisible',
  // accessibility
  'sr-only',
  'not-sr-only',
  // grid flow
  ...Object.keys(GRID_FLOW),
  // interactivity
  ...Object.keys(CURSOR),
  ...Object.keys(USER_SELECT),
  ...Object.keys(RESIZE),
  ...Object.keys(POINTER_EVENTS),
  ...Object.keys(APPEARANCE),
  ...Object.keys(WHITESPACE),
  ...Object.keys(WORD_BREAK),
  ...Object.keys(TOUCH_ACTION),
  ...Object.keys(WILL_CHANGE),
  // layout: float / clear / isolation
  ...Object.keys(FLOAT),
  ...Object.keys(CLEAR),
  ...Object.keys(ISOLATION),
  // object-fit / object-position
  ...Object.keys(OBJECT_FIT),
  ...Object.keys(OBJECT_POSITION),
  // place utilities
  ...Object.keys(PLACE_CONTENT),
  ...Object.keys(PLACE_ITEMS),
  ...Object.keys(PLACE_SELF),
  // font style
  'italic',
  'not-italic',
  'tabular-nums',
  // text decoration line
  'underline',
  'overline',
  'line-through',
  'no-underline',
  // overflow directional
  'overflow-x-auto',
  'overflow-x-hidden',
  'overflow-x-scroll',
  'overflow-x-visible',
  'overflow-y-auto',
  'overflow-y-hidden',
  'overflow-y-scroll',
  'overflow-y-visible',
  // background clip
  'bg-clip-text',
  'bg-clip-border',
  'bg-clip-padding',
  'bg-clip-content',
  // font smoothing
  'antialiased',
  'subpixel-antialiased',
  // transform enable (GPU layer)
  'transform',
  // container
  'container',
  // class-mode marker tokens (group/peer — pass through as className, no style output)
  'group',
  'peer',
  // typography plugin passthrough (prose bare form — prose-* variants handled via prefix)
  'prose',
]);

/**
 * Multi-segment prefixes that contain hyphens.
 * Sorted longest-first for correct matching.
 */
const MULTI_SEGMENT_PREFIXES = [
  // gradient (longest first — must be before backdrop)
  'bg-gradient-to',
  // backdrop (longest first)
  'backdrop-hue-rotate',
  'backdrop-brightness',
  'backdrop-grayscale',
  'backdrop-contrast',
  'backdrop-saturate',
  'backdrop-opacity',
  'backdrop-invert',
  'backdrop-sepia',
  'backdrop-blur',
  // border radius directional
  'rounded-tl',
  'rounded-tr',
  'rounded-bl',
  'rounded-br',
  'rounded-t',
  'rounded-r',
  'rounded-b',
  'rounded-l',
  // border width directional
  'border-t',
  'border-r',
  'border-b',
  'border-l',
  'border-x',
  'border-y',
  // sizing
  'min-w',
  'min-h',
  'max-w',
  'max-h',
  // gap / space
  'gap-x',
  'gap-y',
  'space-x',
  'space-y',
  // Phase 4: line-clamp
  'line-clamp',
  // flex-shrink / flex-grow aliases (must come before single-segment 'flex')
  'flex-shrink',
  'flex-grow',
  // transform
  'translate-x',
  'translate-y',
  'scale-x',
  'scale-y',
  'skew-x',
  'skew-y',
  // Phase 3a: positioning
  'inset-x',
  'inset-y',
  // outline-offset (before outline to avoid prefix shadowing)
  'outline-offset',
  // Phase 4: ring
  'ring-offset',
  // Phase 5: filter
  'hue-rotate',
  'drop-shadow',
  'mix-blend',
  // typography extended
  'underline-offset',
  // scroll margin/padding (longer variants first to avoid prefix shadowing)
  'scroll-mx',
  'scroll-my',
  'scroll-mt',
  'scroll-mr',
  'scroll-mb',
  'scroll-ml',
  'scroll-px',
  'scroll-py',
  'scroll-pt',
  'scroll-pr',
  'scroll-pb',
  'scroll-pl',
  'scroll-m',
  'scroll-p',
  // Phase 3a: grid (longest first)
  'grid-cols',
  'grid-rows',
  'col-span',
  'col-start',
  'col-end',
  'row-span',
  'row-start',
  'row-end',
  'auto-cols',
  'auto-rows',
  // divide (before plain 'divide' to avoid prefix shadowing)
  'divide-x',
  'divide-y',
  // tailwindcss-animate: slide-in-from-{direction} (longest first to avoid shadowing)
  'slide-in-from-bottom',
  'slide-in-from-right',
  'slide-in-from-left',
  'slide-in-from-top',
  // tailwindcss-animate: slide-out-to-{direction}
  'slide-out-to-bottom',
  'slide-out-to-right',
  'slide-out-to-left',
  'slide-out-to-top',
] as const;

/**
 * Parse a utility string into an array of DotTokens.
 *
 * @example
 * parse('p-4 flex bg-primary-500')
 * // → [
 * //   { variants: [], prefix: 'p', value: '4', raw: 'p-4' },
 * //   { variants: [], prefix: '', value: 'flex', raw: 'flex' },
 * //   { variants: [], prefix: 'bg', value: 'primary-500', raw: 'bg-primary-500' },
 * // ]
 */
export function parse(input: string): DotToken[] {
  if (!input || !input.trim()) return [];
  return input.trim().split(/\s+/).map(parseToken);
}

function parseToken(raw: string): DotToken {
  // Split variant prefixes (dark:, md:, hover:, etc.)
  const parts = raw.split(':');
  let utility = parts.pop()!;
  const variants = parts;

  // Detect !important modifier: !p-4, hover:!bg-red-500
  const important = utility.length > 1 && utility[0] === '!';
  if (important) {
    utility = utility.slice(1);
  }

  // Detect negative prefix: -m-4, -top-2, -translate-x-4
  // Must start with '-' followed by a letter (not '--' or '-' alone)
  const negative = utility.length > 1 && utility[0] === '-' && /[a-z]/i.test(utility[1]);
  if (negative) {
    utility = utility.slice(1);
  }

  // Retain invalid factor spellings for the usual unknown-token diagnostics.
  if ((negative || utility.endsWith('-')) && /^(?:flex-)?(?:grow|shrink)(?:-|$)/.test(utility)) {
    return { variants, prefix: '', value: negative ? '-' + utility : utility, raw, negative, important };
  }

  // Check standalone tokens first (standalone tokens cannot be negative)
  if (STANDALONE_TOKENS.has(utility)) {
    return { variants, prefix: '', value: utility, raw, negative: false, important };
  }

  // Split into prefix and value
  const { prefix, value } = splitUtility(utility);
  return { variants, prefix, value, raw, negative, important };
}

/**
 * Split a utility string into prefix and value.
 * Handles multi-segment prefixes like 'gap-x', 'rounded-tl', 'min-w', etc.
 *
 * Examples:
 *   'p-4'             → { prefix: 'p', value: '4' }
 *   'bg-primary-500'  → { prefix: 'bg', value: 'primary-500' }
 *   'gap-x-4'         → { prefix: 'gap-x', value: '4' }
 *   'rounded-tl-lg'   → { prefix: 'rounded-tl', value: 'lg' }
 *   'border'          → { prefix: 'border', value: '' }  (bare prefix)
 *   'rounded'         → { prefix: 'rounded', value: '' }  (bare prefix)
 */
function splitUtility(utility: string): { prefix: string; value: string } {
  // Check multi-segment prefixes first (longest match)
  for (const multi of MULTI_SEGMENT_PREFIXES) {
    if (utility.startsWith(multi + '-')) {
      return { prefix: multi, value: utility.slice(multi.length + 1) };
    }
    // Bare multi-segment prefix (e.g., 'border-t' with no value)
    if (utility === multi) {
      return { prefix: multi, value: '' };
    }
  }

  // Single-segment prefix: split on first hyphen
  const dashIndex = utility.indexOf('-');
  if (dashIndex === -1) {
    // No hyphen: bare prefix (e.g., 'border', 'rounded')
    return { prefix: utility, value: '' };
  }

  return {
    prefix: utility.slice(0, dashIndex),
    value: utility.slice(dashIndex + 1),
  };
}
