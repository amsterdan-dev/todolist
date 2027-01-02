import {
  apiClient,
  createList,
  deleteList,
  getListById,
  isApiProblemError,
  listUserLists,
  reorderLists,
  unwrapApiResult,
  updateList,
  type ListResponse,
  type ListSummaryResponse,
} from '@/shared/api';
import {
  createDomainError,
  DEFAULT_ILLUSTRATION_KEY,
  DEFAULT_PALETTE_COLOR,
  isDomainError,
  parseIllustrationKey,
  parseListId,
  parsePaletteColor,
  type DomainErrorKind,
} from '@/shared/kernel';
import type { ListRepository } from '../domain/list-repository';
import type { CreateListPayload, ListSummary, TodoList } from '../domain/todo-list';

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

function toDomainList(dto: ListResponse): TodoList {
  const id = parseListId(dto.id);
  if (id === null) {
    throw createDomainError({ kind: 'unexpected', code: 'INVALID_ID' });
  }
  return {
    id,
    title: dto.title,
    color: parsePaletteColor(dto.color) ?? DEFAULT_PALETTE_COLOR,
    illustration: parseIllustrationKey(dto.illustration) ?? DEFAULT_ILLUSTRATION_KEY,
    position: dto.position,
    createdAt: dto.createdAt,
    updatedAt: dto.updatedAt,
  };
}

function toDomainSummary(dto: ListSummaryResponse): ListSummary {
  return { ...toDomainList(dto), totalTasks: dto.totalTasks, completedTasks: dto.completedTasks };
}

function buildCreateBody(payload: CreateListPayload) {
  return {
    title: payload.title,
    ...(payload.color ? { color: payload.color } : {}),
    ...(payload.illustration ? { illustration: payload.illustration } : {}),
  };
}

async function runApiCall<T>(task: () => Promise<T>): Promise<T> {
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

export function createHttpListRepository(client = apiClient): ListRepository {
  return {
    listSummaries: () =>
      runApiCall(async () =>
        (unwrapApiResult(await listUserLists({ client })) ?? []).map(toDomainSummary),
      ),
    getSummaryById: (listId) =>
      runApiCall(async () =>
        toDomainSummary(unwrapApiResult(await getListById({ client, path: { listId } }))),
      ),
    create: (payload) =>
      runApiCall(async () =>
        toDomainList(unwrapApiResult(await createList({ client, body: buildCreateBody(payload) }))),
      ),
    update: ({ listId, title, color, illustration }) =>
      runApiCall(async () =>
        toDomainList(
          unwrapApiResult(
            await updateList({
              client,
              path: { listId },
              body: { title, color, illustration },
            }),
          ),
        ),
      ),
    reorder: (orderedListIds) =>
      runApiCall(async () => {
        unwrapApiResult(
          await reorderLists({ client, body: { orderedListIds: [...orderedListIds] } }),
        );
      }),
    remove: (listId) =>
      runApiCall(async () => {
        unwrapApiResult(await deleteList({ client, path: { listId } }));
      }),
  };
}
