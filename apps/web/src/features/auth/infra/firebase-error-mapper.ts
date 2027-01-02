import { createDomainError, isDomainError, type DomainError } from '@/shared/kernel';
import type { AuthClientErrorCode } from '../domain/auth-error';

const FIREBASE_ERROR_MAP: Readonly<
  Record<string, { readonly kind: DomainError['kind']; readonly code: AuthClientErrorCode }>
> = {
  'auth/invalid-credential': { kind: 'unauthenticated', code: 'INVALID_CREDENTIALS' },
  'auth/wrong-password': { kind: 'unauthenticated', code: 'INVALID_CREDENTIALS' },
  'auth/user-not-found': { kind: 'unauthenticated', code: 'INVALID_CREDENTIALS' },
  'auth/email-already-in-use': { kind: 'invalid_input', code: 'EMAIL_ALREADY_IN_USE' },
  'auth/weak-password': { kind: 'invalid_input', code: 'WEAK_PASSWORD' },
  'auth/password-does-not-meet-requirements': { kind: 'invalid_input', code: 'WEAK_PASSWORD' },
  'auth/account-exists-with-different-credential': {
    kind: 'invalid_input',
    code: 'ACCOUNT_EXISTS_DIFFERENT_PROVIDER',
  },
  'auth/popup-closed-by-user': { kind: 'invalid_input', code: 'OAUTH_POPUP_CANCELLED' },
  'auth/cancelled-popup-request': { kind: 'invalid_input', code: 'OAUTH_POPUP_CANCELLED' },
  'auth/popup-blocked': { kind: 'invalid_input', code: 'OAUTH_POPUP_BLOCKED' },
  'auth/unauthorized-domain': { kind: 'forbidden', code: 'AUTH_DOMAIN_UNAUTHORIZED' },
  'auth/network-request-failed': { kind: 'unavailable', code: 'AUTH_NETWORK_FAILED' },
  'auth/too-many-requests': { kind: 'unavailable', code: 'AUTH_RATE_LIMITED' },
};

function readRawErrorCode(error: unknown): string | null {
  if (typeof error !== 'object' || error === null || !('code' in error)) {
    return null;
  }
  const raw = (error as { code?: unknown }).code;
  return typeof raw === 'string' ? raw : null;
}

export function mapFirebaseAuthError(error: unknown): DomainError {
  if (isDomainError(error)) {
    return error;
  }
  const rawCode = readRawErrorCode(error);
  if (rawCode !== null && Object.hasOwn(FIREBASE_ERROR_MAP, rawCode)) {
    const mapped = FIREBASE_ERROR_MAP[rawCode]!;
    return createDomainError({ kind: mapped.kind, code: mapped.code });
  }
  return createDomainError({ kind: 'unexpected', code: 'INTERNAL_SERVER_ERROR' });
}
