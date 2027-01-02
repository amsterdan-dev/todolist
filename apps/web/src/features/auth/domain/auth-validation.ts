import { countCodePoints, trimNormalized } from '@/shared/kernel';

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;
export const MAX_DISPLAY_NAME_CODE_POINTS = 80;
export const MAX_EMAIL_LENGTH = 320;

export function validateEmail(raw: string): boolean {
  const trimmed = trimNormalized(raw);
  if (trimmed.length === 0 || trimmed.length > MAX_EMAIL_LENGTH || /\s/.test(trimmed)) {
    return false;
  }
  const at = trimmed.indexOf('@');
  if (at <= 0 || at !== trimmed.lastIndexOf('@')) {
    return false;
  }
  const domain = trimmed.slice(at + 1);
  const dot = domain.indexOf('.');
  return dot > 0 && !domain.endsWith('.');
}

export function validatePassword(raw: string): boolean {
  const len = countCodePoints(raw);
  return len >= MIN_PASSWORD_LENGTH && len <= MAX_PASSWORD_LENGTH;
}

export function validateDisplayName(raw: string): boolean {
  const len = countCodePoints(trimNormalized(raw));
  return len >= 1 && len <= MAX_DISPLAY_NAME_CODE_POINTS;
}
