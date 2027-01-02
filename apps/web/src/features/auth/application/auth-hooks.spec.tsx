import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vite-plus/test';
import { parseUserId } from '@/shared/kernel';
import { createTestQueryClient } from '@/test/render-with-providers';
import type { AuthGateway } from '../domain/auth-gateway';
import { AuthGatewayProvider, useAuthGateway } from './auth-gateway-context';
import { authQueryKeys } from './auth-queries';
import {
  useCurrentUser,
  useSignInWithEmail,
  useSignInWithOAuth,
  useSignOut,
  useSignUpWithEmail,
} from './use-auth-actions';

const sampleUser = {
  id: parseUserId('uid-1')!,
  name: 'Ada',
  email: 'ada@example.com',
};

function makeFakeGateway(): AuthGateway {
  return {
    getCurrentUser: vi.fn(async () => sampleUser),
    signInWithEmail: vi.fn(async () => sampleUser),
    signUpWithEmail: vi.fn(async () => sampleUser),
    signInWithOAuth: vi.fn(async () => sampleUser),
    signOut: vi.fn(async () => {}),
    preloadClient: vi.fn(async () => {}),
  };
}

describe('auth application hooks', () => {
  it('throws when useAuthGateway is called outside AuthGatewayProvider', () => {
    expect(() => renderHook(() => useAuthGateway())).toThrow(
      'useAuthGateway must be used inside AuthGatewayProvider',
    );
  });

  it('loads current user and updates/clears query cache across sign-in, sign-up, OAuth, and sign-out', async () => {
    const gateway = makeFakeGateway();
    const queryClient = createTestQueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <AuthGatewayProvider gateway={gateway}>{children}</AuthGatewayProvider>
      </QueryClientProvider>
    );

    const { result } = renderHook(
      () => ({
        me: useCurrentUser(),
        signIn: useSignInWithEmail(),
        signUp: useSignUpWithEmail(),
        oauth: useSignInWithOAuth(),
        signOut: useSignOut(),
      }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.me.data).toEqual(sampleUser));

    const setQueryDataSpy = vi.spyOn(queryClient, 'setQueryData');

    await act(async () => {
      await result.current.signIn.mutateAsync({
        email: 'ada@example.com',
        password: 'Password123!',
      });
    });
    expect(setQueryDataSpy).toHaveBeenLastCalledWith(authQueryKeys.currentUser(), sampleUser);

    await act(async () => {
      await result.current.signUp.mutateAsync({
        name: 'Ada',
        email: 'ada@example.com',
        password: 'Password123!',
      });
    });
    expect(gateway.signUpWithEmail).toHaveBeenCalledTimes(1);
    expect(setQueryDataSpy).toHaveBeenLastCalledWith(authQueryKeys.currentUser(), sampleUser);

    await act(async () => {
      await result.current.oauth.mutateAsync('google');
    });
    expect(gateway.signInWithOAuth).toHaveBeenCalledWith('google');
    expect(setQueryDataSpy).toHaveBeenLastCalledWith(authQueryKeys.currentUser(), sampleUser);
    expect(setQueryDataSpy).toHaveBeenCalledTimes(3);

    const clearSpy = vi.spyOn(queryClient, 'clear');
    await act(async () => {
      await result.current.signOut.mutateAsync();
    });
    expect(clearSpy).toHaveBeenCalledTimes(1);
  });
});
