import type {
  CreateTaskInput,
  ReorderTasksInput,
  TaskOutput,
  UpdateTaskInput,
} from '@todolist/contracts';

import { nextDemoId } from './demo-mutations';
import { DEMO_MAX_TASKS_PER_LIST } from './demo-storage';
import type { DemoWorkspaceState } from './demo-storage';

export function addDemoTask(
  state: DemoWorkspaceState,
  input: CreateTaskInput,
): { state: DemoWorkspaceState; created: TaskOutput } {
  const current = state.tasks.filter((task) => task.listId === input.listId);
  if (current.length >= DEMO_MAX_TASKS_PER_LIST) {
    throw new Error(`Limite de ${DEMO_MAX_TASKS_PER_LIST} tarefas por lista na demonstração.`);
  }
  const now = new Date().toISOString();
  const created: TaskOutput = {
    id: nextDemoId('demo-task'),
    listId: input.listId,
    title: input.title.trim(),
    description: input.description ?? null,
    status: 'pending',
    priority: input.priority ?? 'medium',
    dueDate: input.dueDate ?? null,
    position: current.length,
    completedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  return { state: { ...state, tasks: [...state.tasks, created] }, created };
}

export function editDemoTask(
  state: DemoWorkspaceState,
  input: UpdateTaskInput,
): { state: DemoWorkspaceState; updated: TaskOutput } {
  const existing = state.tasks.find((item) => item.id === input.taskId);
  if (!existing) {
    throw { code: 'TASK_NOT_FOUND' };
  }
  const updated: TaskOutput = {
    ...existing,
    title: input.title !== undefined ? input.title.trim() : existing.title,
    description: input.description !== undefined ? input.description : existing.description,
    priority: input.priority ?? existing.priority,
    dueDate: input.dueDate !== undefined ? input.dueDate : existing.dueDate,
    updatedAt: new Date().toISOString(),
  };
  return {
    state: {
      ...state,
      tasks: state.tasks.map((item) => (item.id === updated.id ? updated : item)),
    },
    updated,
  };
}

export function toggleDemoTask(
  state: DemoWorkspaceState,
  taskId: string,
): { state: DemoWorkspaceState; updated: TaskOutput } {
  const existing = state.tasks.find((item) => item.id === taskId);
  if (!existing) {
    throw { code: 'TASK_NOT_FOUND' };
  }
  const now = new Date().toISOString();
  const nextStatus = existing.status === 'completed' ? 'pending' : 'completed';
  const updated: TaskOutput = {
    ...existing,
    status: nextStatus,
    completedAt: nextStatus === 'completed' ? now : null,
    updatedAt: now,
  };
  return {
    state: {
      ...state,
      tasks: state.tasks.map((item) => (item.id === updated.id ? updated : item)),
    },
    updated,
  };
}

export function reorderDemoTasks(
  state: DemoWorkspaceState,
  input: ReorderTasksInput,
): DemoWorkspaceState {
  const orderMap = new Map(input.orderedTaskIds.map((id, index) => [id, index]));
  return {
    ...state,
    tasks: state.tasks.map((task) =>
      task.listId === input.listId
        ? { ...task, position: orderMap.get(task.id) ?? task.position }
        : task,
    ),
  };
}

export function removeDemoTask(state: DemoWorkspaceState, taskId: string): DemoWorkspaceState {
  return {
    ...state,
    tasks: state.tasks.filter((item) => item.id !== taskId),
  };
}
