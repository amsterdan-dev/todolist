import { describe, expect, it } from 'vite-plus/test';
import { createDomainError, isDomainError } from './domain-error';

describe('domain-error', () => {
  it('creates plain serializable DomainError objects with optional metadata', () => {
    const minimal = createDomainError({ kind: 'not_found', code: 'LIST_NOT_FOUND' });
    expect(isDomainError(minimal)).toBe(true);
    expect(minimal).toEqual({
      __domainError: true,
      kind: 'not_found',
      code: 'LIST_NOT_FOUND',
    });

    const full = createDomainError({
      kind: 'unavailable',
      code: 'UPSTREAM_UNAVAILABLE',
      message: 'Retry later',
      fieldErrors: { title: ['too short'] },
      retryAfterSeconds: 5,
    });
    expect(isDomainError(full)).toBe(true);
    expect(full.message).toBe('Retry later');
    expect(full.fieldErrors).toEqual({ title: ['too short'] });
    expect(full.retryAfterSeconds).toBe(5);
  });

  it('rejects non-DomainError values cleanly', () => {
    expect(isDomainError(null)).toBe(false);
    expect(isDomainError('err')).toBe(false);
    expect(isDomainError(new Error('boom'))).toBe(false);
    expect(isDomainError({ __domainError: false, kind: 'not_found', code: 'X' })).toBe(false);
    expect(isDomainError({ __domainError: true, kind: 123, code: 'X' })).toBe(false);
    expect(isDomainError({ __domainError: true, kind: 'not_found', code: 123 })).toBe(false);
  });
});
