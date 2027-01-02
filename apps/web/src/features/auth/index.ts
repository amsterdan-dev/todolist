export {
  AuthGatewayProvider,
  useAuthGateway,
  type AuthGatewayProviderProps,
} from './application/auth-gateway-context';
export { authQueryKeys, currentUserQueryOptions } from './application/auth-queries';
export {
  useCurrentUser,
  useSignInWithEmail,
  useSignInWithOAuth,
  useSignOut,
  useSignUpWithEmail,
} from './application/use-auth-actions';
export type { AuthApiErrorCode, AuthClientErrorCode, AuthErrorCode } from './domain/auth-error';
export type {
  AuthGateway,
  SignInWithEmailInput,
  SignUpWithEmailInput,
} from './domain/auth-gateway';
export type { AuthUser, OAuthProvider } from './domain/auth-user';
export {
  MAX_DISPLAY_NAME_CODE_POINTS,
  MAX_EMAIL_LENGTH,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  validateDisplayName,
  validateEmail,
  validatePassword,
} from './domain/auth-validation';
export { DEFAULT_AUTHENTICATED_PATH, parseSafeRedirectPath } from './domain/redirect-policy';
export { AUTH_API_ERROR_MESSAGES, AUTH_CLIENT_ERROR_MESSAGES } from './ui/auth-error-messages';
export { AuthPage, type AuthPageProps, type AuthTabMode } from './ui/auth-page';
