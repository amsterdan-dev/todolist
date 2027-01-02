import { parseSafeRedirectPath } from '@/features/auth';
import { isDomainError } from '@/shared/kernel';

const AUTH_SCREEN_PATHS = new Set(['/sign-in', '/sign-up']);

export interface SessionExpirationDeps {
  readonly clearCache: () => void;
  readonly getCurrentPath: () => string;
  readonly navigateToSignIn: (safeRedirect: string) => void;
  readonly notifyExpired: (message: string) => void;
}

export function isSessionExpiredError(error: unknown): boolean {
  return isDomainError(error) && error.kind === 'unauthenticated' && error.code === 'UNAUTHORIZED';
}

export function handleSessionExpiration(error: unknown, deps: SessionExpirationDeps): boolean {
  if (!isSessionExpiredError(error)) {
    return false;
  }
  const currentPath = deps.getCurrentPath();
  const queryIndex = currentPath.indexOf('?');
  const pathnameOnly = queryIndex >= 0 ? currentPath.slice(0, queryIndex) : currentPath;
  if (AUTH_SCREEN_PATHS.has(pathnameOnly)) {
    return false;
  }
  deps.clearCache();
  deps.notifyExpired('Sua sessão expirou. Entre novamente para continuar.');
  deps.navigateToSignIn(parseSafeRedirectPath(currentPath));
  return true;
}
