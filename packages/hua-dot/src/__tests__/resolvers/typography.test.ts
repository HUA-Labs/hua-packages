import { describe, it, expect } from 'vitest';
import { resolveTypography } from '../../resolvers/typography';
import { dot, dotExplain } from '../../index';
import { compileDotCSS } from '../../class';
import { dotText } from '../../native';
import { createFlutterRecipeWire } from '../../flutter';
import { resolveConfig } from '../../config';
const config = resolveConfig();

describe('resolveTypography', () => {
  it('emits tabular numerals on web and reports the native and Flutter boundary', () => {
    expect(dot('tabular-nums')).toEqual({ fontVariantNumeric: 'tabular-nums' });
    expect(compileDotCSS('tabular-nums').css).toMatch(
      /font-variant-numeric:\s*tabular-nums/,
    );
    const native = dotExplain('tabular-nums', { target: 'native' });
    expect(native.styles).toEqual({});
    expect(native.report._dropped).toEqual(['fontVariantNumeric']);
    expect(dotText('tabular-nums text-sm truncate')).toEqual({
      style: { fontVariant: ['tabular-nums'], fontSize: 14, overflow: 'hidden' },
      numberOfLines: 1,
      ellipsizeMode: 'tail',
    });
    expect(dotText('md:tabular-nums', { breakpoint: 'sm' }).style).toEqual({});
    expect(dotText('md:tabular-nums', { breakpoint: 'md' }).style).toEqual({
      fontVariant: ['tabular-nums'],
    });
    expect(dotText('!tabular-nums').style).toEqual({
      fontVariant: ['tabular-nums'],
    });
    expect(createFlutterRecipeWire('tabular-nums')).toMatchObject({
      recipe: { textStyle: { fontFeatures: ['tnum'] } },
      metadata: { capabilities: { fontVariantNumeric: 'recipe-only' } },
    });
    const flutter = dotExplain('tabular-nums', { target: 'flutter' });
    expect(flutter.styles).toEqual({ textStyle: { fontFeatures: ['tnum'] } });
    expect(flutter.report._dropped).toBeUndefined();
  });

  describe('text- prefix (ambiguity handling)', () => {
    it('resolves text-align (highest priority)', () => {
      expect(resolveTypography('text', 'center', config)).toEqual({
        textAlign: 'center',
      });
      expect(resolveTypography('text', 'left', config)).toEqual({
        textAlign: 'left',
      });
      expect(resolveTypography('text', 'right', config)).toEqual({
        textAlign: 'right',
      });
      expect(resolveTypography('text', 'justify', config)).toEqual({
        textAlign: 'justify',
      });
    });

    it('resolves font-size (second priority)', () => {
      expect(resolveTypography('text', 'sm', config)).toEqual({
        fontSize: '14px',
      });
      expect(resolveTypography('text', 'base', config)).toEqual({
        fontSize: '16px',
      });
      expect(resolveTypography('text', 'lg', config)).toEqual({
        fontSize: '18px',
      });
      expect(resolveTypography('text', 'xl', config)).toEqual({
        fontSize: '20px',
      });
      expect(resolveTypography('text', '2xl', config)).toEqual({
        fontSize: '24px',
      });
      expect(resolveTypography('text', '6xl', config)).toEqual({
        fontSize: '60px',
      });
    });

    it('resolves color (fallthrough)', () => {
      expect(resolveTypography('text', 'red-500', config)).toEqual({
        color: '#ca2c22',
      });
      expect(resolveTypography('text', 'white', config)).toEqual({
        color: '#ffffff',
      });
      expect(resolveTypography('text', 'gray-900', config)).toEqual({
        color: '#121418',
      });
    });

    it('returns empty for unknown text value', () => {
      expect(resolveTypography('text', 'unknown', config)).toEqual({});
    });
  });

  describe('font- prefix', () => {
    it('resolves font weights', () => {
      expect(resolveTypography('font', 'bold', config)).toEqual({
        fontWeight: '700',
      });
      expect(resolveTypography('font', 'normal', config)).toEqual({
        fontWeight: '400',
      });
      expect(resolveTypography('font', 'semibold', config)).toEqual({
        fontWeight: '600',
      });
      expect(resolveTypography('font', 'thin', config)).toEqual({
        fontWeight: '100',
      });
      expect(resolveTypography('font', 'black', config)).toEqual({
        fontWeight: '900',
      });
    });

    it('returns empty for unknown font value', () => {
      expect(resolveTypography('font', 'unknown', config)).toEqual({});
    });
  });

  describe('leading- prefix', () => {
    it('resolves line heights', () => {
      expect(resolveTypography('leading', 'tight', config)).toEqual({
        lineHeight: '1.25',
      });
      expect(resolveTypography('leading', 'normal', config)).toEqual({
        lineHeight: '1.5',
      });
      expect(resolveTypography('leading', 'loose', config)).toEqual({
        lineHeight: '2',
      });
      expect(resolveTypography('leading', 'none', config)).toEqual({
        lineHeight: '1',
      });
    });

    it('resolves numeric line heights', () => {
      expect(resolveTypography('leading', '6', config)).toEqual({
        lineHeight: '24px',
      });
    });
  });

  describe('tracking- prefix', () => {
    it('resolves letter spacings', () => {
      expect(resolveTypography('tracking', 'tight', config)).toEqual({
        letterSpacing: '-0.025em',
      });
      expect(resolveTypography('tracking', 'normal', config)).toEqual({
        letterSpacing: '0em',
      });
      expect(resolveTypography('tracking', 'wide', config)).toEqual({
        letterSpacing: '0.025em',
      });
      expect(resolveTypography('tracking', 'widest', config)).toEqual({
        letterSpacing: '0.1em',
      });
    });
  });
});

describe('observed line-height lengths', () => {
  it('keeps an 18px native line height distinct from font size and spacing', () => {
    expect(dot('text-xs leading-[18px]')).toEqual({
      fontSize: '12px',
      lineHeight: '18px',
    });
    expect(dot('leading-5')).toEqual({ lineHeight: '20px' });
  });
  it('uses the shared arbitrary-value boundary for CSS variables', () => {
    expect(dot('leading-[var(--caption-line-height)]')).toEqual({
      lineHeight: 'var(--caption-line-height)',
    });
  });
});
