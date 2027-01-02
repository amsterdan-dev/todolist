import type { AuthUser, OAuthProvider } from './auth-user';

export interface SignInWithEmailInput {
  readonly email: string;
  readonly password: string;
}

export interface SignUpWithEmailInput {
  readonly name: string;
  readonly email: string;
  readonly password: string;
}

export interface AuthGateway {
  readonly getCurrentUser: () => Promise<AuthUser>;
  readonly signInWithEmail: (input: SignInWithEmailInput) => Promise<AuthUser>;
  readonly signUpWithEmail: (input: SignUpWithEmailInput) => Promise<AuthUser>;
  readonly signInWithOAuth: (provider: OAuthProvider) => Promise<AuthUser>;
  readonly signOut: () => Promise<void>;
  readonly preloadClient: () => Promise<void>;
}
