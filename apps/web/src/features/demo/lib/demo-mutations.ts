import type {
  CreateListInput,
  ListOutput,
  ReorderListsInput,
  UpdateListInput,
} from '@todolist/contracts';

import { DEMO_MAX_LISTS } from './demo-storage';
import type { DemoWorkspaceState } from './demo-storage';

export function nextDemoId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function addDemoList(
  state: DemoWorkspaceState,
  input: CreateListInput,
): { state: DemoWorkspaceState; created: ListOutput } {
  if (state.lists.length >= DEMO_MAX_LISTS) {
    throw new Error(`Limite de ${DEMO_MAX_LISTS} listas na demonstração atingido.`);
  }
  const now = new Date().toISOString();
  const created: ListOutput = {
    id: nextDemoId('demo-list'),
    title: input.title.trim(),
    color: input.color,
    illustration: input.illustration,
    position: state.lists.length,
    createdAt: now,
    updatedAt: now,
  };
  return { state: { ...state, lists: [...state.lists, created] }, created };
}

export function editDemoList(
  state: DemoWorkspaceState,
  input: UpdateListInput,
): { state: DemoWorkspaceState; updated: ListOutput } {
  const existing = state.lists.find((item) => item.id === input.listId);
  if (!existing) {
    throw { code: 'LIST_NOT_FOUND' };
  }
  const updated: ListOutput = {
    ...existing,
    title: input.title !== undefined ? input.title.trim() : existing.title,
    color: input.color ?? existing.color,
    illustration: input.illustration ?? existing.illustration,
    updatedAt: new Date().toISOString(),
  };
  return {
    state: {
      ...state,
      lists: state.lists.map((item) => (item.id === updated.id ? updated : item)),
    },
    updated,
  };
}

export function reorderDemoLists(
  state: DemoWorkspaceState,
  input: ReorderListsInput,
): DemoWorkspaceState {
  const orderMap = new Map(input.orderedListIds.map((id, index) => [id, index]));
  return {
    ...state,
    lists: state.lists.map((item) => ({
      ...item,
      position: orderMap.get(item.id) ?? item.position,
    })),
  };
}

export function removeDemoList(state: DemoWorkspaceState, listId: string): DemoWorkspaceState {
  return {
    ...state,
    lists: state.lists.filter((item) => item.id !== listId),
    tasks: state.tasks.filter((task) => task.listId !== listId),
  };
}
