import type { ListErrorCode } from '../domain/list-error';

export const LIST_ERROR_MESSAGES = {
  INVALID_LIST_TITLE: 'O título da lista deve ter entre 1 e 80 caracteres.',
  INVALID_LIST_COLOR: 'A cor escolhida para a lista não é suportada.',
  INVALID_LIST_ILLUSTRATION: 'A ilustração escolhida para a lista não é suportada.',
  LIST_LIMIT_REACHED: 'Você atingiu o limite máximo de 200 listas.',
  LIST_NOT_FOUND: 'Lista não encontrada.',
  INVALID_LIST_REORDER:
    'Não foi possível reordenar as listas. Atualize a página e tente novamente.',
} as const satisfies Record<ListErrorCode, string>;
