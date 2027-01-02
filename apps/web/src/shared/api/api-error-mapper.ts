import type { ApiErrorCode, ApiProblemDetails, ErrorDetail } from './gen';

export interface ApiProblemErrorParams {
  readonly status: number;
  readonly code: ApiErrorCode | (string & {});
  readonly detail: string;
  readonly requestId?: string;
  readonly fieldErrors?: Readonly<Record<string, readonly string[]>>;
  readonly retryAfterSeconds?: number;
}

export class ApiProblemError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode | (string & {});
  readonly detail: string;
  readonly requestId?: string;
  readonly fieldErrors: Readonly<Record<string, readonly string[]>>;
  readonly retryAfterSeconds?: number;

  constructor(params: ApiProblemErrorParams) {
    super(params.detail || params.code);
    this.name = 'ApiProblemError';
    this.status = params.status;
    this.code = params.code;
    this.detail = params.detail;
    this.requestId = params.requestId;
    this.fieldErrors = params.fieldErrors ?? {};
    this.retryAfterSeconds = params.retryAfterSeconds;
  }
}

export function isApiProblemError(error: unknown): error is ApiProblemError {
  return error instanceof ApiProblemError;
}

function normalizeLocation(location: string | undefined): string {
  const trimmed = location?.trim() ?? '';
  if (trimmed === '') {
    return '_root';
  }
  return trimmed.replace(/^(?:body|query|path|header)\./, '');
}

export function normalizeHumaErrors(
  errors: readonly ErrorDetail[] | null | undefined,
): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  if (!errors || errors.length === 0) {
    return result;
  }
  for (const item of errors) {
    const message = item.message?.trim() ?? '';
    if (message === '') {
      continue;
    }
    const key = normalizeLocation(item.location);
    const list = result[key] ?? [];
    list.push(message);
    result[key] = list;
  }
  return result;
}

function parseRetryAfter(raw: string | null | undefined): number | undefined {
  if (!raw) {
    return undefined;
  }
  const seconds = Number(raw.trim());
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : undefined;
}

function isProblemRecord(value: unknown): value is Partial<ApiProblemDetails> {
  return typeof value === 'object' && value !== null;
}

function fallbackCodeForStatus(status: number): ApiErrorCode {
  if (status === 401) {
    return 'UNAUTHORIZED';
  }
  if (status === 403) {
    return 'FORBIDDEN';
  }
  if (status === 413) {
    return 'PAYLOAD_TOO_LARGE';
  }
  if (status === 422) {
    return 'VALIDATION_FAILED';
  }
  if (status === 429) {
    return 'TOO_MANY_REQUESTS';
  }
  if (status === 502 || status === 503 || status === 504) {
    return 'UPSTREAM_UNAVAILABLE';
  }
  return 'INTERNAL_SERVER_ERROR';
}

export function toApiProblemError(
  problem: unknown,
  status: number,
  retryAfterHeader?: string | null,
): ApiProblemError {
  const record = isProblemRecord(problem) ? problem : {};
  const resolvedStatus = typeof record.status === 'number' ? record.status : status;
  const code =
    typeof record.code === 'string' && record.code.trim() !== ''
      ? record.code.trim()
      : fallbackCodeForStatus(resolvedStatus);
  const detail =
    typeof record.detail === 'string' && record.detail.trim() !== ''
      ? record.detail.trim()
      : 'Unexpected API error.';
  return new ApiProblemError({
    status: resolvedStatus,
    code,
    detail,
    requestId: typeof record.requestId === 'string' ? record.requestId : undefined,
    fieldErrors: normalizeHumaErrors(record.errors),
    retryAfterSeconds: parseRetryAfter(retryAfterHeader),
  });
}
