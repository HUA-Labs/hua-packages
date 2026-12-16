import { parseArbitrary } from './utils';
import type { StyleObject, DotConfig } from '../types';
import {
  FLEX_DIRECTION,
  FLEX_WRAP,
  ALIGN_ITEMS,
  ALIGN_SELF,
  JUSTIFY_CONTENT,
  ALIGN_CONTENT,
  FLEX_VALUES,
  FLEX_GROW,
  FLEX_SHRINK,
  ORDER_VALUES,
  FLEX_BASIS,
  PLACE_CONTENT,
  PLACE_ITEMS,
  PLACE_SELF,
} from '../tokens/flexbox';

/**
 * Resolve flexbox standalone tokens: flex-col → { flexDirection: 'column' }
 */
export function resolveFlexboxStandalone(value: string): StyleObject {
  if (FLEX_DIRECTION[value]) {
    return { flexDirection: FLEX_DIRECTION[value] };
  }
  if (FLEX_WRAP[value]) {
    return { flexWrap: FLEX_WRAP[value] };
  }
  if (ALIGN_ITEMS[value]) {
    return { alignItems: ALIGN_ITEMS[value] };
  }
  if (ALIGN_SELF[value]) {
    return { alignSelf: ALIGN_SELF[value] };
  }
  if (JUSTIFY_CONTENT[value]) {
    return { justifyContent: JUSTIFY_CONTENT[value] };
  }
  if (ALIGN_CONTENT[value]) {
    return { alignContent: ALIGN_CONTENT[value] };
  }
  if (FLEX_GROW[value]) {
    return { flexGrow: FLEX_GROW[value] };
  }
  if (FLEX_SHRINK[value]) {
    return { flexShrink: FLEX_SHRINK[value] };
  }
  if (PLACE_CONTENT[value]) return { placeContent: PLACE_CONTENT[value] };
  if (PLACE_ITEMS[value]) return { placeItems: PLACE_ITEMS[value] };
  if (PLACE_SELF[value]) return { placeSelf: PLACE_SELF[value] };
  return {};
}

/**
 * Resolve flex prefix tokens: flex-1 → { flex: '1 1 0%' }
 */
export function resolveFlexbox(_prefix: string, value: string, _config: DotConfig): StyleObject {
  if (_prefix === 'flex') {
    if (FLEX_VALUES[value]) {
      return { flex: FLEX_VALUES[value] };
    }
    return {};
  }
  if (_prefix === 'grow' || _prefix === 'shrink' || _prefix === 'flex-grow' || _prefix === 'flex-shrink') {
    const raw = value === '' ? '1' : /^\d+$/.test(value) ? value : /^\[(\d*\.\d+|\d+)\]$/.exec(value)?.[1];
    if (!raw || !Number.isFinite(Number(raw))) return {};
    return _prefix.endsWith('grow') ? { flexGrow: raw } : { flexShrink: raw };
  }
  if (_prefix === 'order') {
    if (ORDER_VALUES[value]) {
      return { order: ORDER_VALUES[value] };
    }
    return {};
  }
  if (_prefix === 'basis') {
    const arbitrary = parseArbitrary(value);
    if (arbitrary) return { flexBasis: arbitrary };
    // Check keywords first
    if (FLEX_BASIS[value]) {
      return { flexBasis: FLEX_BASIS[value] };
    }
    // Check spacing scale
    const spacingVal = _config.tokens.spacing[value];
    if (spacingVal) {
      return { flexBasis: spacingVal };
    }
    return {};
  }
  return {};
}
