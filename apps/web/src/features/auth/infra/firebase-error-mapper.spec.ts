import { describe, expect, it } from 'vite-plus/test';
import { createDomainError } from '@/shared/kernel';
import { mapFirebaseAuthError } from './firebase-error-mapper';

describe('mapFirebaseAuthError', () => {
  it('maps Firebase auth/* error codes to ubiquitous AuthClientErrorCode values', () => {
    const cases: Array<[string, string, string]> = [
      ['auth/invalid-credential', 'unauthenticated', 'INVALID_CREDENTIALS'],
      ['auth/wrong-password', 'unauthenticated', 'INVALID_CREDENTIALS'],
      ['auth/user-not-found', 'unauthenticated', 'INVALID_CREDENTIALS'],
      ['auth/email-already-in-use', 'invalid_input', 'EMAIL_ALREADY_IN_USE'],
      ['auth/weak-password', 'invalid_input', 'WEAK_PASSWORD'],
      ['auth/password-does-not-meet-requirements', 'invalid_input', 'WEAK_PASSWORD'],
      [
        'auth/account-exists-with-different-credential',
        'invalid_input',
        'ACCOUNT_EXISTS_DIFFERENT_PROVIDER',
      ],
      ['auth/popup-closed-by-user', 'invalid_input', 'OAUTH_POPUP_CANCELLED'],
      ['auth/cancelled-popup-request', 'invalid_input', 'OAUTH_POPUP_CANCELLED'],
      ['auth/popup-blocked', 'invalid_input', 'OAUTH_POPUP_BLOCKED'],
      ['auth/unauthorized-domain', 'forbidden', 'AUTH_DOMAIN_UNAUTHORIZED'],
      ['auth/network-request-failed', 'unavailable', 'AUTH_NETWORK_FAILED'],
      ['auth/too-many-requests', 'unavailable', 'AUTH_RATE_LIMITED'],
    ];

    for (const [fbCode, kind, expectedCode] of cases) {
      expect(mapFirebaseAuthError({ code: fbCode })).toEqual({
        __domainError: true,
        kind,
        code: expectedCode,
      });
    }
  });

  it('passes through existing DomainError and falls back to INTERNAL_SERVER_ERROR for unknown errors', () => {
    const existing = createDomainError({ kind: 'forbidden', code: 'EMAIL_NOT_VERIFIED' });
    expect(mapFirebaseAuthError(existing)).toBe(existing);
    expect(mapFirebaseAuthError({ code: 'auth/unknown-code' }).code).toBe('INTERNAL_SERVER_ERROR');
    expect(mapFirebaseAuthError({ code: 'toString' }).code).toBe('INTERNAL_SERVER_ERROR');
    expect(mapFirebaseAuthError({ code: 123 }).code).toBe('INTERNAL_SERVER_ERROR');
    expect(mapFirebaseAuthError(null).code).toBe('INTERNAL_SERVER_ERROR');
    expect(mapFirebaseAuthError(new Error('raw')).code).toBe('INTERNAL_SERVER_ERROR');
  });
});
