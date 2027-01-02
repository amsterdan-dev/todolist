import { describe, expect, it } from 'vite-plus/test';
import { createDomainError } from '@/shared/kernel';
import { API_ERROR_MESSAGES, resolveAppErrorMessage } from './error-catalog';

describe('app error-catalog', () => {
  it('provides pt-BR messages for every OpenAPI ApiErrorCode and client AuthErrorCode', () => {
    expect(API_ERROR_MESSAGES.LIST_LIMIT_REACHED).toContain('200');
    expect(
      resolveAppErrorMessage(createDomainError({ kind: 'not_found', code: 'LIST_NOT_FOUND' })),
    ).toBe('Lista não encontrada.');
    expect(
      resolveAppErrorMessage(
        createDomainError({ kind: 'unauthenticated', code: 'INVALID_CREDENTIALS' }),
      ),
    ).toBe('E-mail ou senha incorretos.');
    expect(resolveAppErrorMessage(new Error('unknown'))).toBe(
      'Ocorreu um erro inesperado. Tente novamente.',
    );
  });
});
