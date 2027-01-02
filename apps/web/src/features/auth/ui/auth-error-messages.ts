import type { AuthApiErrorCode, AuthClientErrorCode } from '../domain/auth-error';

export const AUTH_API_ERROR_MESSAGES = {
  INVALID_EMAIL: 'Informe um endereço de e-mail válido.',
  INVALID_DISPLAY_NAME: 'O nome deve ter entre 1 e 80 caracteres.',
  INVALID_AUTH_TOKEN: 'Sua sessão de login expirou. Tente entrar novamente.',
  EMAIL_NOT_VERIFIED: 'Verifique seu endereço de e-mail no provedor antes de continuar.',
  UNAUTHORIZED: 'Sua sessão expirou. Entre novamente para continuar.',
} as const satisfies Record<AuthApiErrorCode, string>;

export const AUTH_CLIENT_ERROR_MESSAGES = {
  INVALID_CREDENTIALS: 'E-mail ou senha incorretos.',
  EMAIL_ALREADY_IN_USE: 'Já existe uma conta cadastrada com este e-mail.',
  WEAK_PASSWORD: 'A senha deve ter entre 8 e 128 caracteres.',
  ACCOUNT_EXISTS_DIFFERENT_PROVIDER: 'Este e-mail já está associado a outro método de entrada.',
  OAUTH_POPUP_CANCELLED: 'O login social foi cancelado antes de concluir.',
  OAUTH_POPUP_BLOCKED: 'O navegador bloqueou a janela de login. Libere pop-ups e tente novamente.',
  AUTH_DOMAIN_UNAUTHORIZED: 'Domínio não autorizado no Firebase Authentication.',
  AUTH_NETWORK_FAILED: 'Não foi possível conectar ao serviço de autenticação. Tente novamente.',
  AUTH_RATE_LIMITED:
    'Muitas tentativas seguidas. Aguarde alguns minutos antes de tentar novamente.',
} as const satisfies Record<AuthClientErrorCode, string>;
