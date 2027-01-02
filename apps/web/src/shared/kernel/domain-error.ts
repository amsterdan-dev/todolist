export type DomainErrorKind =
  | 'invalid_input'
  | 'unauthenticated'
  | 'forbidden'
  | 'not_found'
  | 'unavailable'
  | 'unexpected';

export interface DomainError<TCode extends string = string> {
  readonly __domainError: true;
  readonly kind: DomainErrorKind;
  readonly code: TCode;
  readonly message?: string;
  readonly fieldErrors?: Readonly<Record<string, readonly string[]>>;
  readonly retryAfterSeconds?: number;
}

export interface CreateDomainErrorParams<TCode extends string> {
  readonly kind: DomainErrorKind;
  readonly code: TCode;
  readonly message?: string;
  readonly fieldErrors?: Readonly<Record<string, readonly string[]>>;
  readonly retryAfterSeconds?: number;
}

export function createDomainError<TCode extends string>(
  params: CreateDomainErrorParams<TCode>,
): DomainError<TCode> {
  return {
    __domainError: true,
    kind: params.kind,
    code: params.code,
    ...(params.message !== undefined ? { message: params.message } : {}),
    ...(params.fieldErrors !== undefined ? { fieldErrors: params.fieldErrors } : {}),
    ...(params.retryAfterSeconds !== undefined
      ? { retryAfterSeconds: params.retryAfterSeconds }
      : {}),
  };
}

export function isDomainError(error: unknown): error is DomainError {
  return (
    typeof error === 'object' &&
    error !== null &&
    '__domainError' in error &&
    (error as { __domainError?: unknown }).__domainError === true &&
    'kind' in error &&
    typeof (error as { kind?: unknown }).kind === 'string' &&
    'code' in error &&
    typeof (error as { code?: unknown }).code === 'string'
  );
}
