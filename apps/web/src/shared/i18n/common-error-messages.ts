export const COMMON_ERROR_MESSAGES = {
  INVALID_ID: 'Identificador inválido.',
  INVALID_USER_ID: 'Identificador de usuário inválido.',
  INVALID_POSITION: 'Posição informada é inválida.',
  VALIDATION_FAILED: 'Revise os campos destacados e tente novamente.',
  FORBIDDEN: 'Ação bloqueada por política de segurança.',
  METHOD_NOT_ALLOWED: 'Operação não suportada para este recurso.',
  PAYLOAD_TOO_LARGE: 'Os dados enviados excedem o tamanho máximo permitido.',
  TOO_MANY_REQUESTS: 'Muitas tentativas em sequência. Aguarde alguns instantes e tente novamente.',
  UPSTREAM_UNAVAILABLE:
    'O serviço está temporariamente indisponível. Tente novamente em instantes.',
  NOT_READY: 'O servidor está inicializando. Tente novamente em instantes.',
  INTERNAL_SERVER_ERROR: 'Ocorreu um erro interno inesperado. Tente novamente.',
} as const;
