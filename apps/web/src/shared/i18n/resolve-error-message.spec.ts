import { describe, expect, it } from 'vite-plus/test';
import { createDomainError } from '@/shared/kernel';
import { FALLBACK_ERROR_MESSAGE, resolveErrorMessage } from './resolve-error-message';

describe('resolveErrorMessage', () => {
  const catalog = {
    LIST_NOT_FOUND: 'Lista não encontrada.',
    UNAUTHORIZED: 'Sessão expirada.',
  };

  it('resolves messages from DomainError or plain coded objects', () => {
    expect(
      resolveErrorMessage(
        createDomainError({ kind: 'not_found', code: 'LIST_NOT_FOUND' }),
        catalog,
      ),
    ).toBe('Lista não encontrada.');
    expect(resolveErrorMessage({ code: '  UNAUTHORIZED  ' }, catalog)).toBe('Sessão expirada.');
  });

  it('falls back safely for unknown codes, prototype keys, or non-objects', () => {
    expect(resolveErrorMessage({ code: 'FUTURE_API_CODE' }, catalog)).toBe(FALLBACK_ERROR_MESSAGE);
    expect(resolveErrorMessage({ code: 'toString' }, catalog)).toBe(FALLBACK_ERROR_MESSAGE);
    expect(resolveErrorMessage({ code: '   ' }, catalog)).toBe(FALLBACK_ERROR_MESSAGE);
    expect(resolveErrorMessage({ code: 42 }, catalog)).toBe(FALLBACK_ERROR_MESSAGE);
    expect(resolveErrorMessage(null, catalog)).toBe(FALLBACK_ERROR_MESSAGE);
    expect(resolveErrorMessage(new Error('raw'), catalog)).toBe(FALLBACK_ERROR_MESSAGE);
  });
});
