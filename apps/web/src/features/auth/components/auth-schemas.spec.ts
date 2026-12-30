import { describe, expect, it } from 'vite-plus/test';

import { extractFieldErrors, signInFormSchema, signUpFormSchema } from './auth-schemas';

describe('auth form schemas', () => {
  it('validates sign-in email and password', () => {
    expect(
      signInFormSchema.safeParse({ email: 'ana@example.com', password: 'Password123!' }).success,
    ).toBe(true);

    const invalid = signInFormSchema.safeParse({ email: 'not-an-email', password: 'short' });
    expect(invalid.success).toBe(false);
    if (!invalid.success) {
      const errors = extractFieldErrors(invalid.error);
      expect(errors.email).toContain('e-mail');
      expect(errors.password).toContain('8 caracteres');
    }
  });

  it('validates sign-up name, email and password', () => {
    expect(
      signUpFormSchema.safeParse({
        name: 'Ana Clara',
        email: 'ana@example.com',
        password: 'Password123!',
      }).success,
    ).toBe(true);

    const invalid = signUpFormSchema.safeParse({ name: 'A', email: 'bad', password: '123' });
    expect(invalid.success).toBe(false);
    if (!invalid.success) {
      const errors = extractFieldErrors(invalid.error);
      expect(errors.name).toBeDefined();
      expect(errors.email).toBeDefined();
      expect(errors.password).toBeDefined();
    }
  });
});
