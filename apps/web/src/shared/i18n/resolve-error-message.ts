import { isDomainError } from '@/shared/kernel';

export const FALLBACK_ERROR_MESSAGE = 'Ocorreu um erro inesperado. Tente novamente.';

function extractErrorCode(error: unknown): string | null {
  if (isDomainError(error)) {
    return error.code;
  }
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === 'string' && code.trim() !== '') {
      return code.trim();
    }
  }
  return null;
}

export function resolveErrorMessage(
  error: unknown,
  catalog: Readonly<Record<string, string>>,
): string {
  const code = extractErrorCode(error);
  if (code !== null && Object.hasOwn(catalog, code)) {
    return catalog[code] ?? FALLBACK_ERROR_MESSAGE;
  }
  return FALLBACK_ERROR_MESSAGE;
}
