import { describe, expect, it } from 'vite-plus/test';
import {
  DEFAULT_ILLUSTRATION_KEY,
  DEFAULT_PALETTE_COLOR,
  ILLUSTRATION_KEYS,
  isIllustrationKey,
  isPaletteColor,
  PALETTE_COLORS,
  parseIllustrationKey,
  parsePaletteColor,
} from './appearance';

describe('appearance kernel VOs', () => {
  it('validates the 6 closed AA palette colors and defaults to slate', () => {
    expect(PALETTE_COLORS).toHaveLength(6);
    expect(DEFAULT_PALETTE_COLOR).toBe('slate');
    for (const c of PALETTE_COLORS) {
      expect(isPaletteColor(c)).toBe(true);
      expect(parsePaletteColor(`  ${c.toUpperCase()}  `)).toBe(c);
    }
    expect(isPaletteColor('neon')).toBe(false);
    expect(parsePaletteColor('neon')).toBeNull();
  });

  it('validates all 15 closed 2D SVG illustration keys and defaults to sunburst', () => {
    expect(ILLUSTRATION_KEYS).toHaveLength(15);
    expect(DEFAULT_ILLUSTRATION_KEY).toBe('sunburst');
    for (const key of ILLUSTRATION_KEYS) {
      expect(isIllustrationKey(key)).toBe(true);
      expect(parseIllustrationKey(`  ${key.toUpperCase()}  `)).toBe(key);
    }
    expect(isIllustrationKey('photo')).toBe(false);
    expect(parseIllustrationKey('photo')).toBeNull();
  });
});
