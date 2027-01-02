import { describe, expect, it, vi } from 'vite-plus/test';
import { createDomainError } from '@/shared/kernel';
import { handleSessionExpiration, isSessionExpiredError } from './session-expiration';

describe('session-expiration', () => {
  it('matches strictly unauthenticated UNAUTHORIZED errors and ignores 503 UPSTREAM_UNAVAILABLE', () => {
    expect(
      isSessionExpiredError(createDomainError({ kind: 'unauthenticated', code: 'UNAUTHORIZED' })),
    ).toBe(true);
    expect(
      isSessionExpiredError(
        createDomainError({ kind: 'unavailable', code: 'UPSTREAM_UNAVAILABLE' }),
      ),
    ).toBe(false);
    expect(
      isSessionExpiredError(
        createDomainError({ kind: 'unauthenticated', code: 'INVALID_AUTH_TOKEN' }),
      ),
    ).toBe(false);
    expect(isSessionExpiredError(new Error('x'))).toBe(false);
  });

  it('clears cache, notifies user, and redirects to safe path when session expires outside auth pages', () => {
    const clearCache = vi.fn();
    const navigateToSignIn = vi.fn();
    const notifyExpired = vi.fn();

    const handled = handleSessionExpiration(
      createDomainError({ kind: 'unauthenticated', code: 'UNAUTHORIZED' }),
      {
        clearCache,
        getCurrentPath: () => '/lists/01900000-0000-7000-8000-000000000001?status=pending',
        navigateToSignIn,
        notifyExpired,
      },
    );

    expect(handled).toBe(true);
    expect(clearCache).toHaveBeenCalledTimes(1);
    expect(notifyExpired).toHaveBeenCalledWith(
      'Sua sessão expirou. Entre novamente para continuar.',
    );
    expect(navigateToSignIn).toHaveBeenCalledWith(
      '/lists/01900000-0000-7000-8000-000000000001?status=pending',
    );
  });

  it('does not redirect on 503 errors or when already on /sign-in or /sign-up', () => {
    const clearCache = vi.fn();
    const navigateToSignIn = vi.fn();
    const notifyExpired = vi.fn();

    expect(
      handleSessionExpiration(
        createDomainError({ kind: 'unavailable', code: 'UPSTREAM_UNAVAILABLE' }),
        {
          clearCache,
          getCurrentPath: () => '/lists',
          navigateToSignIn,
          notifyExpired,
        },
      ),
    ).toBe(false);

    for (const authPath of ['/sign-in', '/sign-in?redirect=%2Flists', '/sign-up']) {
      expect(
        handleSessionExpiration(
          createDomainError({ kind: 'unauthenticated', code: 'UNAUTHORIZED' }),
          {
            clearCache,
            getCurrentPath: () => authPath,
            navigateToSignIn,
            notifyExpired,
          },
        ),
      ).toBe(false);
    }

    expect(clearCache).not.toHaveBeenCalled();
    expect(navigateToSignIn).not.toHaveBeenCalled();
    expect(notifyExpired).not.toHaveBeenCalled();
  });
});
