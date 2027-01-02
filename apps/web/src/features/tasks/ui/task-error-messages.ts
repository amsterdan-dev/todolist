export const TASK_ERROR_MESSAGES = {
  INVALID_TASK_TITLE: 'O título da tarefa deve ter entre 1 e 160 caracteres.',
  INVALID_TASK_DESCRIPTION: 'A descrição da tarefa não pode ultrapassar 1.000 caracteres.',
  INVALID_TASK_PRIORITY: 'A prioridade informada é inválida.',
  INVALID_TASK_STATUS: 'O status da tarefa é inválido.',
  INVALID_TASK_DUE_DATE: 'Informe uma data de vencimento válida (AAAA-MM-DD).',
  TASK_LIMIT_REACHED: 'Esta lista atingiu o limite máximo de 500 tarefas.',
  TASK_NOT_FOUND: 'Tarefa não encontrada.',
  INVALID_TASK_REORDER:
    'Não foi possível reordenar as tarefas. Atualize a página e tente novamente.',
} as const;
