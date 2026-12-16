import type { StyleObject, DotConfig } from '../types';
import {
  TEXT_ALIGNS,
  TEXT_DECORATION_STYLE,
  TEXT_DECORATION_THICKNESS,
  UNDERLINE_OFFSET,
} from '../tokens/typography';
import { resolveColor } from './color';
import { parseArbitrary } from './utils';

// Classify only explicit sizes. A bare var() has no type information and
// retains the existing color contract, including color-function fallbacks.
const TEXT_LENGTH = /^([+]?(?:\d*\.\d+|\d+)(?:e[+-]?\d+)?)(%|px|r?em|r?ex|r?ch|r?cap|r?ic|r?lh|[sld]?v(?:w|h|i|b|min|max)|cq(?:w|h|i|b|min|max)|cm|mm|q|in|pc|pt)?$/i;

function arbitraryText(value: string): StyleObject {
  const raw = parseArbitrary(value);
  if (!raw) return {};
  const length = TEXT_LENGTH.exec(raw);
  if (length) {
    const n = Number(length[1]);
    return Number.isFinite(n) && (length[2] || n === 0) ? { fontSize: raw } : {};
  }
  // Never let malformed dimensions overwrite an earlier text color.
  if (/^(?:[+.\d-]|NaN|Infinity)/i.test(raw)) return {};
  const math = /^(calc|min|max|clamp)\(/i.exec(raw)?.[1].toLowerCase();
  if (/[()]/.test(raw)) {
    let depth = 0;
    let args = 1;
    let start = raw.indexOf('(') + 1;
    for (let i = 0; i < raw.length; i++) {
      const char = raw[i];
      // Nested calls (including var fallbacks) own their commas.
      if (math && depth === 1 && (char === ',' || char === ')')) {
        if (!raw.slice(start, i).trim()) return {};
        if (char === ',') args++;
        start = i + 1;
      }
      if (char === '(') depth++;
      if (char === ')') {
        depth--;
        if (depth < 0 || (depth === 0 && i !== raw.length - 1)) return {};
      }
    }
    if (depth || raw.includes('()')) return {};
    if (math) {
      if ((math === 'clamp' && args !== 3) || (math === 'calc' && args !== 1)) return {};
      return /\d|var\(/i.test(raw) ? { fontSize: raw } : {};
    }
  }
  if (raw.startsWith('#') && !/^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(raw)) return {};
  return { color: raw };
}

/**
 * Resolve typography tokens.
 *
 * Handles `text-` ambiguity: textAlign > fontSize > color fallthrough
 *
 * @example
 * resolveTypography('text', 'center', config)  → { textAlign: 'center' }
 * resolveTypography('text', 'sm', config)      → { fontSize: '14px' }
 * resolveTypography('text', 'red-500', config) → { color: '#ef4444' }
 * resolveTypography('font', 'bold', config)    → { fontWeight: '700' }
 * resolveTypography('leading', 'tight', config) → { lineHeight: '1.25' }
 * resolveTypography('tracking', 'wide', config) → { letterSpacing: '0.025em' }
 */
export function resolveTypography(
  prefix: string,
  value: string,
  config: DotConfig,
): StyleObject {
  switch (prefix) {
    case 'text': {
      // Priority: textAlign > fontSize > color (fallthrough to resolver router)
      if (TEXT_ALIGNS[value]) {
        return { textAlign: TEXT_ALIGNS[value] };
      }
      if (config.tokens.fontSize[value]) {
        return { fontSize: config.tokens.fontSize[value] };
      }
      if (value.startsWith('[') && value.endsWith(']')) return arbitraryText(value);
      // Text wrap utilities
      if (value === 'wrap') return { textWrap: 'wrap' };
      if (value === 'nowrap') return { textWrap: 'nowrap' };
      if (value === 'balance') return { textWrap: 'balance' };
      if (value === 'pretty') return { textWrap: 'pretty' };
      // Color fallthrough: text-red-500, text-white, text-red-500/50
      const color = resolveColor('text', value, config);
      // Keep existing theme names ahead of the text-overflow fallback.
      if (color.color === undefined && (value === 'ellipsis' || value === 'clip')) {
        return { textOverflow: value };
      }
      return color;
    }
    case 'font': {
      // Priority: fontWeight > fontFamily
      const weight = config.tokens.fontWeight[value];
      if (weight !== undefined) {
        return { fontWeight: weight };
      }
      const family = config.tokens.fontFamily[value];
      if (family !== undefined) {
        return { fontFamily: family };
      }
      return {};
    }
    case 'leading': {
      const arbitrary = parseArbitrary(value);
      if (arbitrary !== undefined) return { lineHeight: arbitrary };
      if (config.tokens.lineHeight[value]) {
        return { lineHeight: config.tokens.lineHeight[value] };
      }
      return {};
    }
    case 'tracking': {
      if (config.tokens.letterSpacing[value]) {
        return { letterSpacing: config.tokens.letterSpacing[value] };
      }
      return {};
    }
    case 'decoration': {
      // Priority: style > thickness
      if (TEXT_DECORATION_STYLE[value]) {
        return { textDecorationStyle: TEXT_DECORATION_STYLE[value] };
      }
      if (TEXT_DECORATION_THICKNESS[value]) {
        return { textDecorationThickness: TEXT_DECORATION_THICKNESS[value] };
      }
      return {};
    }
    case 'underline-offset': {
      if (UNDERLINE_OFFSET[value]) {
        return { textUnderlineOffset: UNDERLINE_OFFSET[value] };
      }
      return {};
    }
    case 'indent': {
      // Use spacing scale for indent values
      const spacingVal = config.tokens.spacing[value];
      if (spacingVal) {
        return { textIndent: spacingVal };
      }
      return {};
    }
    default:
      return {};
  }
}
