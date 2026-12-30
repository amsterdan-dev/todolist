import { describe, expect, it } from 'vite-plus/test';

import {
  API_ERROR_CODES,
  appContract,
  createHealthPayload,
  DOMAIN_ERROR_CODES,
  healthResponseSchema,
  isoDateSchema,
  LIST_COLORS,
  LIST_ILLUSTRATIONS,
  MAX_REORDER_LISTS,
  MAX_REORDER_TASKS,
  reorderListsInputSchema,
  reorderTasksInputSchema,
} from './index';

describe('@todolist/contracts', () => {
  it('exposes all 12 oRPC procedures across auth, lists and tasks namespaces', () => {
    expect(Object.keys(appContract.auth)).toEqual(['getEnabledProviders']);
    expect(Object.keys(appContract.lists)).toEqual([
      'list',
      'create',
      'update',
      'reorder',
      'delete',
    ]);
    expect(Object.keys(appContract.tasks)).toEqual([
      'listByList',
      'create',
      'update',
      'toggleStatus',
      'reorder',
      'delete',
    ]);
  });

  it('defines 15 domain error codes, 21 total API error codes, 6 colors and 15 SVG illustrations', () => {
    expect(DOMAIN_ERROR_CODES).toHaveLength(15);
    expect(API_ERROR_CODES).toHaveLength(21);
    expect(LIST_COLORS).toHaveLength(6);
    expect(LIST_ILLUSTRATIONS).toHaveLength(15);
  });

  it('validates civil YYYY-MM-DD dates and rejects impossible calendar dates', () => {
    expect(isoDateSchema.safeParse('2026-12-30').success).toBe(true);
    expect(isoDateSchema.safeParse('2024-02-29').success).toBe(true);
    expect(isoDateSchema.safeParse('2026-02-29').success).toBe(false);
    expect(isoDateSchema.safeParse('2026-02-30').success).toBe(false);
    expect(isoDateSchema.safeParse('2026-12-30T00:00:00Z').success).toBe(false);
  });

  it('enforces reorder payload upper bounds (200 lists, 500 tasks)', () => {
    const sampleId = '0195a2b0-1234-7abc-8def-0123456789ab';
    expect(
      reorderListsInputSchema.safeParse({
        orderedListIds: Array.from({ length: MAX_REORDER_LISTS + 1 }, () => sampleId),
      }).success,
    ).toBe(false);
    expect(
      reorderTasksInputSchema.safeParse({
        listId: sampleId,
        orderedTaskIds: Array.from({ length: MAX_REORDER_TASKS + 1 }, () => sampleId),
      }).success,
    ).toBe(false);
  });

  it('builds and validates health payloads', () => {
    expect(createHealthPayload('api')).toEqual({ status: 'ok', service: 'api' });
    expect(healthResponseSchema.safeParse({ status: 'ok', service: 'unknown' }).success).toBe(
      false,
    );
  });
});
