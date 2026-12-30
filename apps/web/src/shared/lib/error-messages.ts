import type { ApiErrorCode } from '@todolist/contracts';

export const API_ERROR_MESSAGES: Record<ApiErrorCode, string> = {
  INVALID_ID: 'O identificador informado é inválido.',
  INVALID_USER_ID: 'Sessão de usuário inválida. Entre novamente.',
  INVALID_POSITION: 'Posição de ordenação inválida.',
  INVALID_LIST_TITLE: 'O título da lista deve ter entre 1 e 80 caracteres.',
  INVALID_LIST_COLOR: 'Escolha uma das 6 cores disponíveis para a lista.',
  INVALID_LIST_ILLUSTRATION: 'Escolha uma das 15 ilustrações disponíveis para a lista.',
  LIST_NOT_FOUND: 'Lista não encontrada ou você não tem acesso a ela.',
  INVALID_LIST_REORDER: 'Não foi possível reordenar as listas. Atualize e tente novamente.',
  INVALID_TASK_TITLE: 'O título da tarefa deve ter entre 1 e 160 caracteres.',
  INVALID_TASK_DESCRIPTION: 'A descrição da tarefa pode ter no máximo 1.000 caracteres.',
  INVALID_TASK_PRIORITY: 'Prioridade inválida. Escolha Baixa, Média ou Alta.',
  INVALID_TASK_STATUS: 'Status de tarefa inválido.',
  INVALID_TASK_DUE_DATE: 'Informe uma data de vencimento válida (AAAA-MM-DD).',
  TASK_NOT_FOUND: 'Tarefa não encontrada ou já removida.',
  INVALID_TASK_REORDER: 'Não foi possível reordenar as tarefas. Atualize e tente novamente.',
  VALIDATION_FAILED: 'Alguns campos precisam de ajuste antes de continuar.',
  UNAUTHORIZED: 'Sua sessão expirou. Faça login novamente para continuar.',
  FORBIDDEN: 'Requisição bloqueada por segurança. Recarregue a página e tente de novo.',
  TOO_MANY_REQUESTS: 'Muitas tentativas seguidas. Aguarde alguns instantes.',
  NOT_READY: 'Serviço temporariamente indisponível. Tente novamente em segundos.',
  INTERNAL_SERVER_ERROR: 'Ocorreu um erro inesperado. Tente novamente em instantes.',
};

export const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  account_not_linked:
    'Já existe uma conta cadastrada com este e-mail. Entre usando seu e-mail e senha.',
  access_denied: 'O login social foi cancelado antes de concluir a autorização.',
  unable_to_create_user: 'Não foi possível criar sua conta com este provedor. Tente novamente.',
};

function isKnownApiCode(code: string): code is ApiErrorCode {
  return Object.hasOwn(API_ERROR_MESSAGES, code);
}

export function getOAuthErrorMessage(errorParam: string | undefined): string | null {
  if (!errorParam) {
    return null;
  }
  return OAUTH_ERROR_MESSAGES[errorParam] ?? 'Não foi possível concluir o login social.';
}

export function getApiErrorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const rawCode = (error as { code?: unknown }).code;
    if (typeof rawCode === 'string' && isKnownApiCode(rawCode)) {
      return API_ERROR_MESSAGES[rawCode];
    }
  }
  return API_ERROR_MESSAGES.INTERNAL_SERVER_ERROR;
}
