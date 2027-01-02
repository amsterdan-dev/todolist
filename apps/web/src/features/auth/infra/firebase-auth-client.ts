import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserPopupRedirectResolver,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  GithubAuthProvider,
  GoogleAuthProvider,
  initializeAuth,
  inMemoryPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type Auth,
} from 'firebase/auth';
import type { OAuthProvider } from '../domain/auth-user';

export interface FirebaseClientConfig {
  readonly apiKey: string;
  readonly authDomain: string;
  readonly projectId: string;
  readonly emulatorUrl: string | null;
}

export interface FirebaseAuthSdk {
  readonly preload: () => Promise<void>;
  readonly signInWithEmail: (email: string, password: string) => Promise<string>;
  readonly signUpWithEmail: (name: string, email: string, password: string) => Promise<string>;
  readonly signInWithOAuth: (provider: OAuthProvider) => Promise<string>;
  readonly getExistingTokenForEmail: (email: string) => Promise<string | null>;
  readonly signOutLocal: () => Promise<void>;
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let emulatorConnected = false;

function getOrInitAuth(config: FirebaseClientConfig): Auth {
  if (cachedAuth !== null) {
    return cachedAuth;
  }
  const existingApps = getApps();
  cachedApp =
    existingApps[0] ??
    initializeApp({
      apiKey: config.apiKey || 'demo-api-key',
      authDomain: config.authDomain || 'localhost',
      projectId: config.projectId || 'demo-todolist',
    });
  cachedAuth = initializeAuth(cachedApp, {
    persistence: inMemoryPersistence,
    popupRedirectResolver: browserPopupRedirectResolver,
  });
  if (config.emulatorUrl && !emulatorConnected) {
    connectAuthEmulator(cachedAuth, config.emulatorUrl, { disableWarnings: true });
    emulatorConnected = true;
  }
  return cachedAuth;
}

function buildOAuthProvider(provider: OAuthProvider) {
  if (provider === 'google') {
    return new GoogleAuthProvider();
  }
  const github = new GithubAuthProvider();
  github.addScope('user:email');
  return github;
}

async function runEmailSignUp(auth: Auth, name: string, email: string, password: string) {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(cred.user, { displayName: name });
  return cred.user.getIdToken(true);
}

export function createFirebaseAuthSdk(
  getConfig: () => Promise<FirebaseClientConfig>,
): FirebaseAuthSdk {
  let resolvedConfig: FirebaseClientConfig | null = null;
  const ensureAuth = async (): Promise<Auth> => {
    resolvedConfig ??= await getConfig();
    return getOrInitAuth(resolvedConfig);
  };

  return {
    preload: async () => {
      await ensureAuth();
    },
    signInWithEmail: async (email, password) => {
      const cred = await signInWithEmailAndPassword(await ensureAuth(), email, password);
      return cred.user.getIdToken(true);
    },
    signUpWithEmail: async (name, email, password) =>
      runEmailSignUp(await ensureAuth(), name, email, password),
    signInWithOAuth: async (provider) => {
      const auth = cachedAuth ?? (await ensureAuth());
      const cred = await signInWithPopup(
        auth,
        buildOAuthProvider(provider),
        browserPopupRedirectResolver,
      );
      return cred.user.getIdToken(true);
    },
    getExistingTokenForEmail: async (email) =>
      cachedAuth?.currentUser?.email?.toLowerCase() === email.trim().toLowerCase()
        ? cachedAuth.currentUser.getIdToken(true)
        : null,
    signOutLocal: async () => {
      if (cachedAuth !== null) {
        await signOut(cachedAuth);
      }
    },
  };
}
