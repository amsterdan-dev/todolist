import { describe, expect, it } from 'vite-plus/test';

import { addDemoList, removeDemoList, reorderDemoLists } from './demo-mutations';
import { addDemoTask, toggleDemoTask } from './demo-task-mutations';
import {
  computeDemoListSummaries,
  createSeededDemoState,
  DEMO_MAX_LISTS,
  DEMO_MAX_TASKS_PER_LIST,
  DEMO_STORAGE_KEY,
  DEMO_TTL_MS,
  loadDemoState,
} from './demo-storage';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
}

describe('demo localStorage engine', () => {
  it('seeds 3 colorful lists with 7-day TTL and recovers from corrupted JSON or expired TTL', () => {
    const storage = createMemoryStorage();
    const now = new Date('2026-06-01T12:00:00.000Z');
    const initial = loadDemoState(storage, now);

    expect(initial.lists).toHaveLength(3);
    expect(Date.parse(initial.expiresAt) - now.getTime()).toBe(DEMO_TTL_MS);

    storage.setItem(DEMO_STORAGE_KEY, '{broken-json');
    expect(loadDemoState(storage, now).lists).toHaveLength(3);

    const afterEightDays = new Date(now.getTime() + DEMO_TTL_MS + 86_400_000);
    const refreshed = loadDemoState(storage, afterEightDays);
    expect(Date.parse(refreshed.expiresAt)).toBeGreaterThan(afterEightDays.getTime());
  });

  it('enforces 5-list and 20-task limits, computes summaries and cascades list removal', () => {
    let state = createSeededDemoState(new Date('2026-06-01T12:00:00.000Z'));
    state = addDemoList(state, { title: 'Lista 4', color: 'blue', illustration: 'wave' }).state;
    state = addDemoList(state, { title: 'Lista 5', color: 'violet', illustration: 'stars' }).state;

    expect(state.lists).toHaveLength(DEMO_MAX_LISTS);
    expect(() =>
      addDemoList(state, { title: 'Lista 6', color: 'slate', illustration: 'city' }),
    ).toThrow(/Limite/);

    const targetListId = state.lists[4]!.id;
    for (let index = 0; index < DEMO_MAX_TASKS_PER_LIST; index += 1) {
      state = addDemoTask(state, { listId: targetListId, title: `Tarefa ${index}` }).state;
    }
    expect(() => addDemoTask(state, { listId: targetListId, title: 'Tarefa extra' })).toThrow(
      /Limite/,
    );

    const toggled = toggleDemoTask(state, state.tasks[0]!.id);
    expect(toggled.updated.status).toBe('completed');

    const reordered = reorderDemoLists(toggled.state, {
      orderedListIds: [...toggled.state.lists].reverse().map((item) => item.id),
    });
    const summaries = computeDemoListSummaries(reordered);
    expect(summaries[0]!.id).toBe(targetListId);
    expect(summaries[0]!.totalTasks).toBe(DEMO_MAX_TASKS_PER_LIST);

    const afterDelete = removeDemoList(reordered, targetListId);
    expect(afterDelete.tasks.some((task) => task.listId === targetListId)).toBe(false);
  });
});
