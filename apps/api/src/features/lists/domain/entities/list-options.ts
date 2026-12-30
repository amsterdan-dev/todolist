import { InvalidListColorError } from '../errors/invalid-list-color.error';
import { InvalidListIllustrationError } from '../errors/invalid-list-illustration.error';

export const ALLOWED_LIST_COLORS = ['slate', 'blue', 'emerald', 'amber', 'rose', 'violet'] as const;

export type ListColor = (typeof ALLOWED_LIST_COLORS)[number];

export const ALLOWED_LIST_ILLUSTRATIONS = [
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

export type ListIllustration = (typeof ALLOWED_LIST_ILLUSTRATIONS)[number];

const COLOR_SET = new Set<string>(ALLOWED_LIST_COLORS);
const ILLUSTRATION_SET = new Set<string>(ALLOWED_LIST_ILLUSTRATIONS);

export function assertListColor(raw: string): ListColor {
  if (!COLOR_SET.has(raw)) {
    throw new InvalidListColorError(raw);
  }
  return raw as ListColor;
}

export function assertListIllustration(raw: string): ListIllustration {
  if (!ILLUSTRATION_SET.has(raw)) {
    throw new InvalidListIllustrationError(raw);
  }
  return raw as ListIllustration;
}
