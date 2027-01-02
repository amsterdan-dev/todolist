export const PALETTE_COLORS = ['slate', 'blue', 'emerald', 'amber', 'rose', 'violet'] as const;

export type PaletteColor = (typeof PALETTE_COLORS)[number];

export const DEFAULT_PALETTE_COLOR: PaletteColor = 'slate';

export const ILLUSTRATION_KEYS = [
  'sunburst',
  'botanical',
  'wave',
  'mountain',
  'rocket',
  'books',
  'coffee',
  'music',
  'palette',
  'compass',
  'lightning',
  'garden',
  'city',
  'paper-plane',
  'stars',
] as const;

export type IllustrationKey = (typeof ILLUSTRATION_KEYS)[number];

export const DEFAULT_ILLUSTRATION_KEY: IllustrationKey = 'sunburst';

const COLOR_SET: ReadonlySet<string> = new Set(PALETTE_COLORS);
const ILLUSTRATION_SET: ReadonlySet<string> = new Set(ILLUSTRATION_KEYS);

export function isPaletteColor(value: string): value is PaletteColor {
  return COLOR_SET.has(value);
}

export function parsePaletteColor(raw: string): PaletteColor | null {
  const normalized = raw.trim().toLowerCase();
  return isPaletteColor(normalized) ? normalized : null;
}

export function isIllustrationKey(value: string): value is IllustrationKey {
  return ILLUSTRATION_SET.has(value);
}

export function parseIllustrationKey(raw: string): IllustrationKey | null {
  const normalized = raw.trim().toLowerCase();
  return isIllustrationKey(normalized) ? normalized : null;
}
