export {
  DEFAULT_ILLUSTRATION_KEY,
  DEFAULT_PALETTE_COLOR,
  ILLUSTRATION_KEYS,
  isIllustrationKey,
  isPaletteColor,
  PALETTE_COLORS,
  parseIllustrationKey,
  parsePaletteColor,
  type IllustrationKey,
  type PaletteColor,
} from './appearance';
export {
  createDomainError,
  isDomainError,
  type CreateDomainErrorParams,
  type DomainError,
  type DomainErrorKind,
} from './domain-error';
export {
  isValidNonNilUuid,
  MAX_USER_ID_CODE_POINTS,
  parseListId,
  parseTaskId,
  parseUserId,
  type ListId,
  type TaskId,
  type UserId,
} from './ids';
export type { Clock, IdGenerator } from './ports';
export { countCodePoints, trimNormalized } from './text';
