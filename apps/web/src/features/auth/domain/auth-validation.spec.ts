import { describe, expect, it } from 'vite-plus/test';
import {
  MAX_DISPLAY_NAME_CODE_POINTS,
  MAX_EMAIL_LENGTH,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  validateDisplayName,
  validateEmail,
  validatePassword,
} from './auth-validation';

describe('auth-validation', () => {
  it('validates email format and max length', () => {
    expect(validateEmail('  ada@example.com  ')).toBe(true);
    const maxDomain = `${'a'.repeat(60)}.com`;
    const maxLocal = 'b'.repeat(MAX_EMAIL_LENGTH - maxDomain.length - 1);
    expect(validateEmail(`${maxLocal}@${maxDomain}`)).toBe(true);
    expect(validateEmail(`${'a'.repeat(MAX_EMAIL_LENGTH)}@x.co`)).toBe(false);

    for (const bad of [
      '',
      '   ',
      'no-at.com',
      '@example.com',
      'ada@',
      'a@b@c.com',
      'ada@.com',
      'ada@example.',
      'ada@example',
      'a da@example.com',
    ]) {
      expect(validateEmail(bad)).toBe(false);
    }
  });

  it('validates NIST password bounds (8..128 code points) and display name (1..80 code points)', () => {
    expect(validatePassword('a'.repeat(MIN_PASSWORD_LENGTH - 1))).toBe(false);
    expect(validatePassword('a'.repeat(MIN_PASSWORD_LENGTH))).toBe(true);
    expect(validatePassword('🚀'.repeat(MAX_PASSWORD_LENGTH))).toBe(true);
    expect(validatePassword('a'.repeat(MAX_PASSWORD_LENGTH + 1))).toBe(false);

    expect(validateDisplayName('')).toBe(false);
    expect(validateDisplayName('   ')).toBe(false);
    expect(validateDisplayName('A')).toBe(true);
    expect(validateDisplayName('  Ada  ')).toBe(true);
    expect(validateDisplayName('é'.repeat(MAX_DISPLAY_NAME_CODE_POINTS))).toBe(true);
    expect(validateDisplayName('é'.repeat(MAX_DISPLAY_NAME_CODE_POINTS + 1))).toBe(false);
  });
});
