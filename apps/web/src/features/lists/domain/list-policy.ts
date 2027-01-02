import {
  countCodePoints,
  createDomainError,
  trimNormalized,
  type DomainError,
  type ListId,
} from '@/shared/kernel';
import type { ListErrorCode } from './list-error';

export const MAX_LIST_TITLE_CODE_POINTS = 80;
export const MAX_LISTS_PER_USER = 200;

export function validateListTitle(raw: string): string | null {
  const trimmed = trimNormalized(raw);
  const length = countCodePoints(trimmed);
  if (length === 0 || length > MAX_LIST_TITLE_CODE_POINTS) {
    return null;
  }
  return trimmed;
}

export function ensureWithinListLimit(existingCount: number): DomainError<ListErrorCode> | null {
  if (existingCount >= MAX_LISTS_PER_USER) {
    return createDomainError<ListErrorCode>({
      kind: 'invalid_input',
      code: 'LIST_LIMIT_REACHED',
    });
  }
  return null;
}

export function buildListReorderPlan(
  existing: readonly ListId[],
  requested: readonly ListId[],
): readonly ListId[] | null {
  if (
    requested.length === 0 ||
    requested.length > MAX_LISTS_PER_USER ||
    requested.length !== existing.length
  ) {
    return null;
  }
  const existingSet = new Set<string>(existing);
  const seen = new Set<string>();
  for (const id of requested) {
    if (!existingSet.has(id) || seen.has(id)) {
      return null;
    }
    seen.add(id);
  }
  return [...requested];
}
