import {
  LIST_COLORS,
  LIST_ILLUSTRATIONS,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from '@todolist/contracts';
import type { ListSummaryOutput } from '@todolist/contracts';
import { z } from 'zod';

import { buildSeededLists, buildSeededTasks } from './demo-seed';

export const DEMO_STORAGE_KEY = 'tudu-demo-workspace-v1';
export const DEMO_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const DEMO_MAX_LISTS = 5;
export const DEMO_MAX_TASKS_PER_LIST = 20;

const demoListSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(80),
  color: z.enum(LIST_COLORS),
  illustration: z.enum(LIST_ILLUSTRATIONS),
  position: z.number().int().min(0),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const demoTaskSchema = z.object({
  id: z.string().min(1),
  listId: z.string().min(1),
  title: z.string().min(1).max(160),
  description: z.string().max(1000).nullable(),
  status: z.enum(TASK_STATUSES),
  priority: z.enum(TASK_PRIORITIES),
  dueDate: z.string().nullable(),
  position: z.number().int().min(0),
  completedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const demoStateSchema = z.object({
  version: z.literal(1),
  expiresAt: z.string(),
  lists: z.array(demoListSchema).max(DEMO_MAX_LISTS),
  tasks: z.array(demoTaskSchema),
});

export type DemoWorkspaceState = z.infer<typeof demoStateSchema>;

export function createSeededDemoState(now = new Date()): DemoWorkspaceState {
  const iso = now.toISOString();
  const expiresAt = new Date(now.getTime() + DEMO_TTL_MS).toISOString();
  return {
    version: 1,
    expiresAt,
    lists: buildSeededLists(iso),
    tasks: buildSeededTasks(now, iso),
  };
}

export function saveDemoState(storage: Pick<Storage, 'setItem'>, state: DemoWorkspaceState): void {
  try {
    storage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

export function resetAndPersistDemoState(
  storage: Pick<Storage, 'setItem'>,
  now = new Date(),
): DemoWorkspaceState {
  const seeded = createSeededDemoState(now);
  saveDemoState(storage, seeded);
  return seeded;
}

export function loadDemoState(
  storage: Pick<Storage, 'getItem' | 'setItem'>,
  now = new Date(),
): DemoWorkspaceState {
  try {
    const raw = storage.getItem(DEMO_STORAGE_KEY);
    if (!raw) {
      return resetAndPersistDemoState(storage, now);
    }
    const parsed = demoStateSchema.safeParse(JSON.parse(raw));
    if (!parsed.success || Date.parse(parsed.data.expiresAt) <= now.getTime()) {
      return resetAndPersistDemoState(storage, now);
    }
    return parsed.data;
  } catch {
    return resetAndPersistDemoState(storage, now);
  }
}

export function computeDemoListSummaries(state: DemoWorkspaceState): ListSummaryOutput[] {
  return [...state.lists]
    .sort((a, b) => a.position - b.position)
    .map((list) => {
      const listTasks = state.tasks.filter((task) => task.listId === list.id);
      const completedTasks = listTasks.filter((task) => task.status === 'completed').length;
      return {
        ...list,
        totalTasks: listTasks.length,
        completedTasks,
        pendingTasks: listTasks.length - completedTasks,
      };
    });
}
