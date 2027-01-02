import { isDomainError } from '@/shared/kernel';
import type { AuthGateway } from '../domain/auth-gateway';
import type { AuthUser } from '../domain/auth-user';
import type { FirebaseAuthSdk } from './firebase-auth-client';
import { mapFirebaseAuthError } from './firebase-error-mapper';
import type { SessionApiPort } from './http-session-api';

export interface FirebaseAuthGatewayDeps {
  readonly sdk: FirebaseAuthSdk;
  readonly sessionApi: SessionApiPort;
}

async function runSdkTokenFlow(op: () => Promise<string>): Promise<string> {
  try {
    return await op();
  } catch (error) {
    throw mapFirebaseAuthError(error);
  }
}

async function exchangeTokenForSession(
  sdk: FirebaseAuthSdk,
  sessionApi: SessionApiPort,
  idToken: string,
  name?: string,
): Promise<AuthUser> {
  try {
    const user = await sessionApi.createSession(idToken, name);
    await sdk.signOutLocal();
    return user;
  } catch (error) {
    if (isDomainError(error) && error.code === 'INVALID_AUTH_TOKEN') {
      await sdk.signOutLocal();
    }
    throw error;
  }
}

export function createFirebaseAuthGateway({
  sdk,
  sessionApi,
}: FirebaseAuthGatewayDeps): AuthGateway {
  return {
    preloadClient: () => sdk.preload(),
    getCurrentUser: () => sessionApi.getCurrentUser(),
    signInWithEmail: async (input) => {
      const token = await runSdkTokenFlow(() =>
        sdk.signInWithEmail(input.email.trim(), input.password),
      );
      return exchangeTokenForSession(sdk, sessionApi, token);
    },
    signUpWithEmail: async (input) => {
      const email = input.email.trim();
      const name = input.name.trim();
      const token = await runSdkTokenFlow(async () => {
        const reused = await sdk.getExistingTokenForEmail(email);
        return reused ?? sdk.signUpWithEmail(name, email, input.password);
      });
      return exchangeTokenForSession(sdk, sessionApi, token, name);
    },
    signInWithOAuth: async (provider) => {
      const token = await runSdkTokenFlow(() => sdk.signInWithOAuth(provider));
      return exchangeTokenForSession(sdk, sessionApi, token);
    },
    signOut: async () => {
      try {
        await sessionApi.signOut();
      } finally {
        await sdk.signOutLocal();
      }
    },
  };
}
