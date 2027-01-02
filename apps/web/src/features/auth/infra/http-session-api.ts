import {
  apiClient,
  createAuthSession,
  getCurrentUser,
  isApiProblemError,
  signOutAuthSession,
  unwrapApiResult,
  type UserResponse,
} from '@/shared/api';
import {
  createDomainError,
  isDomainError,
  parseUserId,
  type DomainErrorKind,
} from '@/shared/kernel';
import type { AuthUser } from '../domain/auth-user';

export interface SessionApiPort {
  readonly createSession: (idToken: string, name?: string) => Promise<AuthUser>;
  readonly getCurrentUser: () => Promise<AuthUser>;
  readonly signOut: () => Promise<void>;
}

function statusToDomainKind(status: number): DomainErrorKind {
  if (status === 400 || status === 422) {
    return 'invalid_input';
  }
  if (status === 401) {
    return 'unauthenticated';
  }
  if (status === 403) {
    return 'forbidden';
  }
  if (status === 404) {
    return 'not_found';
  }
  if (status === 429 || status === 502 || status === 503 || status === 504) {
    return 'unavailable';
  }
  return 'unexpected';
}

function toDomainUser(dto: UserResponse): AuthUser {
  const id = parseUserId(dto.id);
  if (id === null) {
    throw createDomainError({ kind: 'unexpected', code: 'INVALID_USER_ID' });
  }
  return { id, name: dto.name, email: dto.email };
}

async function runSessionCall<T>(task: () => Promise<T>): Promise<T> {
  try {
    return await task();
  } catch (error) {
    if (isDomainError(error)) {
      throw error;
    }
    if (isApiProblemError(error)) {
      throw createDomainError({
        kind: statusToDomainKind(error.status),
        code: error.code,
        message: error.detail,
        fieldErrors: error.fieldErrors,
        retryAfterSeconds: error.retryAfterSeconds,
      });
    }
    throw createDomainError({ kind: 'unavailable', code: 'UPSTREAM_UNAVAILABLE' });
  }
}

export function createHttpSessionApi(client = apiClient): SessionApiPort {
  return {
    createSession: (idToken, name) =>
      runSessionCall(async () =>
        toDomainUser(
          unwrapApiResult(
            await createAuthSession({
              client,
              body: name ? { idToken, name } : { idToken },
            }),
          ),
        ),
      ),
    getCurrentUser: () =>
      runSessionCall(async () => toDomainUser(unwrapApiResult(await getCurrentUser({ client })))),
    signOut: () =>
      runSessionCall(async () => {
        unwrapApiResult(await signOutAuthSession({ client }));
      }),
  };
}
