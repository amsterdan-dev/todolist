import { countCodePoints, trimNormalized } from './text';

declare const userIdBrand: unique symbol;
declare const listIdBrand: unique symbol;
declare const taskIdBrand: unique symbol;

export type UserId = string & { readonly [userIdBrand]: 'UserId' };
export type ListId = string & { readonly [listIdBrand]: 'ListId' };
export type TaskId = string & { readonly [taskIdBrand]: 'TaskId' };

export const MAX_USER_ID_CODE_POINTS = 128;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NIL_UUID = '00000000-0000-0000-0000-000000000000';

export function isValidNonNilUuid(raw: string): boolean {
  const trimmed = trimNormalized(raw);
  if (!UUID_REGEX.test(trimmed)) {
    return false;
  }
  return trimmed !== NIL_UUID;
}

export function parseUserId(raw: string): UserId | null {
  const trimmed = trimNormalized(raw);
  const length = countCodePoints(trimmed);
  if (length === 0 || length > MAX_USER_ID_CODE_POINTS) {
    return null;
  }
  return trimmed as UserId;
}

export function parseListId(raw: string): ListId | null {
  const trimmed = raw.trim();
  if (!isValidNonNilUuid(trimmed)) {
    return null;
  }
  return trimmed.toLowerCase() as ListId;
}

export function parseTaskId(raw: string): TaskId | null {
  const trimmed = raw.trim();
  if (!isValidNonNilUuid(trimmed)) {
    return null;
  }
  return trimmed.toLowerCase() as TaskId;
}
