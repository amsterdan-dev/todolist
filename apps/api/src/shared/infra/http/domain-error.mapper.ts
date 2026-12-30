import { ORPCError, ValidationError } from '@orpc/server';
import { DOMAIN_ERROR_HTTP_STATUS } from '@todolist/contracts';
import type { DomainErrorCode } from '@todolist/contracts';

import { DomainError } from '../../domain/errors/domain.error';

function isKnownDomainCode(code: string): code is DomainErrorCode {
  return Object.hasOwn(DOMAIN_ERROR_HTTP_STATUS, code);
}

function formatPathSegment(segment: unknown): string {
  if (typeof segment === 'object' && segment !== null && 'key' in segment) {
    return String((segment as { key: string | number | symbol }).key);
  }
  if (typeof segment === 'string' || typeof segment === 'number' || typeof segment === 'symbol') {
    return String(segment);
  }
  return '';
}

function extractValidationDetails(error: ValidationError): Record<string, string[]> {
  const details: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path?.map(formatPathSegment).filter(Boolean).join('.') || '_root';
    const existing = details[key] ?? [];
    existing.push(issue.message);
    details[key] = existing;
  }
  return details;
}

export function mapToOrpcError(error: unknown): never {
  if (error instanceof ORPCError) {
    throw error;
  }
  if (error instanceof DomainError && isKnownDomainCode(error.code)) {
    throw new ORPCError(error.code, {
      status: DOMAIN_ERROR_HTTP_STATUS[error.code],
      message: error.message,
    });
  }
  throw error;
}

export async function runOrMap<TResult>(operation: () => Promise<TResult>): Promise<TResult> {
  try {
    return await operation();
  } catch (error) {
    mapToOrpcError(error);
  }
}

export function handleOrpcError(error: unknown): void {
  if (error instanceof ORPCError && error.cause instanceof ValidationError) {
    throw new ORPCError('VALIDATION_FAILED', {
      status: 400,
      message: 'Validation failed',
      data: { details: extractValidationDetails(error.cause) },
    });
  }
  if (error instanceof DomainError && isKnownDomainCode(error.code)) {
    throw new ORPCError(error.code, {
      status: DOMAIN_ERROR_HTTP_STATUS[error.code],
      message: error.message,
    });
  }
}
