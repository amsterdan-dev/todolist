import { describe, expect, it, vi } from 'vite-plus/test';
import { createDomainError, parseUserId } from '@/shared/kernel';
import type { FirebaseAuthSdk } from './firebase-auth-client';
import { createFirebaseAuthGateway } from './firebase-auth-gateway';
import type { SessionApiPort } from './http-session-api';

const sampleUser = {
  id: parseUserId('uid-1')!,
  name: 'Ada Lovelace',
  email: 'ada@example.com',
};

function makeDeps() {
  const sdk: FirebaseAuthSdk = {
    preload: vi.fn(async () => {}),
    signInWithEmail: vi.fn(async () => 'id-tok-in'),
    signUpWithEmail: vi.fn(async () => 'id-tok-up'),
    signInWithOAuth: vi.fn(async () => 'id-tok-oauth'),
    getExistingTokenForEmail: vi.fn(async () => null),
    signOutLocal: vi.fn(async () => {}),
  };
  const sessionApi: SessionApiPort = {
    createSession: vi.fn(async () => sampleUser),
    getCurrentUser: vi.fn(async () => sampleUser),
    signOut: vi.fn(async () => {}),
  };
  return { sdk, sessionApi, gateway: createFirebaseAuthGateway({ sdk, sessionApi }) };
}

describe('createFirebaseAuthGateway', () => {
  it('signs in with email, exchanges token, clears local Firebase state, and preloads/loads user', async () => {
    const { sdk, sessionApi, gateway } = makeDeps();
    await gateway.preloadClient();
    expect(sdk.preload).toHaveBeenCalledTimes(1);

    expect(await gateway.getCurrentUser()).toEqual(sampleUser);

    const user = await gateway.signInWithEmail({
      email: '  ada@example.com  ',
      password: 'Password123!',
    });
    expect(user).toEqual(sampleUser);
    expect(sdk.signInWithEmail).toHaveBeenCalledWith('ada@example.com', 'Password123!');
    expect(sessionApi.createSession).toHaveBeenCalledWith('id-tok-in', undefined);
    expect(sdk.signOutLocal).toHaveBeenCalledTimes(1);
  });

  it('reuses existing Firebase token on sign-up retry and signs out locally on INVALID_AUTH_TOKEN', async () => {
    const { sdk, sessionApi, gateway } = makeDeps();
    vi.mocked(sdk.getExistingTokenForEmail).mockResolvedValueOnce('reused-tok');
    const user = await gateway.signUpWithEmail({
      name: '  Ada  ',
      email: '  ada@example.com  ',
      password: 'Password123!',
    });
    expect(user).toEqual(sampleUser);
    expect(sdk.signUpWithEmail).not.toHaveBeenCalled();
    expect(sessionApi.createSession).toHaveBeenCalledWith('reused-tok', 'Ada');

    // Fresh sign-up when no existing user matches email.
    vi.mocked(sdk.getExistingTokenForEmail).mockResolvedValueOnce(null);
    await gateway.signUpWithEmail({
      name: 'Ada',
      email: 'ada@example.com',
      password: 'Password123!',
    });
    expect(sdk.signUpWithEmail).toHaveBeenCalledWith('Ada', 'ada@example.com', 'Password123!');

    // If API returns INVALID_AUTH_TOKEN, sign out locally so expired token isn't retained.
    vi.mocked(sdk.signOutLocal).mockClear();
    vi.mocked(sessionApi.createSession).mockRejectedValueOnce(
      createDomainError({ kind: 'unauthenticated', code: 'INVALID_AUTH_TOKEN' }),
    );
    await expect(
      gateway.signInWithEmail({ email: 'ada@example.com', password: 'Password123!' }),
    ).rejects.toMatchObject({ code: 'INVALID_AUTH_TOKEN' });
    expect(sdk.signOutLocal).toHaveBeenCalledTimes(1);

    // Transient 503 preserves in-memory user for smooth retry without re-registering.
    vi.mocked(sdk.signOutLocal).mockClear();
    vi.mocked(sessionApi.createSession).mockRejectedValueOnce(
      createDomainError({ kind: 'unavailable', code: 'UPSTREAM_UNAVAILABLE' }),
    );
    await expect(
      gateway.signUpWithEmail({ name: 'Ada', email: 'ada@example.com', password: 'Password123!' }),
    ).rejects.toMatchObject({ code: 'UPSTREAM_UNAVAILABLE' });
    expect(sdk.signOutLocal).not.toHaveBeenCalled();
  });

  it('supports OAuth sign-in, maps Firebase errors, and always signs out locally on signOut', async () => {
    const { sdk, sessionApi, gateway } = makeDeps();
    expect(await gateway.signInWithOAuth('google')).toEqual(sampleUser);
    expect(sdk.signInWithOAuth).toHaveBeenCalledWith('google');

    vi.mocked(sdk.signInWithEmail).mockRejectedValueOnce({ code: 'auth/invalid-credential' });
    await expect(
      gateway.signInWithEmail({ email: 'a@b.com', password: 'Password123!' }),
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });

    vi.mocked(sdk.signUpWithEmail).mockRejectedValueOnce({ code: 'auth/email-already-in-use' });
    await expect(
      gateway.signUpWithEmail({ name: 'A', email: 'a@b.com', password: 'Password123!' }),
    ).rejects.toMatchObject({ code: 'EMAIL_ALREADY_IN_USE' });

    vi.mocked(sdk.signInWithOAuth).mockRejectedValueOnce({ code: 'auth/popup-blocked' });
    await expect(gateway.signInWithOAuth('github')).rejects.toMatchObject({
      code: 'OAUTH_POPUP_BLOCKED',
    });

    vi.mocked(sdk.signOutLocal).mockClear();
    vi.mocked(sessionApi.signOut).mockRejectedValueOnce(new Error('network'));
    await expect(gateway.signOut()).rejects.toThrow('network');
    expect(sdk.signOutLocal).toHaveBeenCalledTimes(1);
  });
});
