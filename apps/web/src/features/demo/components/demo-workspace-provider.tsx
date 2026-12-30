import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { WorkspaceProvider } from '../../../shared/lib/workspace-data-source';
import type { WorkspaceDataSource } from '../../../shared/lib/workspace-data-source';
import { addDemoList, editDemoList, removeDemoList, reorderDemoLists } from '../lib/demo-mutations';
import {
  computeDemoListSummaries,
  createSeededDemoState,
  DEMO_MAX_LISTS,
  DEMO_MAX_TASKS_PER_LIST,
  loadDemoState,
  resetAndPersistDemoState,
  saveDemoState,
} from '../lib/demo-storage';
import type { DemoWorkspaceState } from '../lib/demo-storage';
import {
  addDemoTask,
  editDemoTask,
  removeDemoTask,
  reorderDemoTasks,
  toggleDemoTask,
} from '../lib/demo-task-mutations';

type DemoRef = { current: DemoWorkspaceState };
type CommitFn = (next: DemoWorkspaceState) => void;

function createDemoListHooks(stateRef: DemoRef, commit: CommitFn) {
  return {
    useLists: () => ({
      data: computeDemoListSummaries(stateRef.current),
      isLoading: false,
      error: null,
    }),
    useCreateList: () => ({
      isPending: false,
      mutateAsync: async (input: Parameters<typeof addDemoList>[1]) => {
        const res = addDemoList(stateRef.current, input);
        commit(res.state);
        return res.created;
      },
    }),
    useUpdateList: () => ({
      isPending: false,
      mutateAsync: async (input: Parameters<typeof editDemoList>[1]) => {
        const res = editDemoList(stateRef.current, input);
        commit(res.state);
        return res.updated;
      },
    }),
    useReorderLists: () => ({
      isPending: false,
      mutateAsync: async (input: Parameters<typeof reorderDemoLists>[1]) => {
        commit(reorderDemoLists(stateRef.current, input));
        return { ok: true as const };
      },
    }),
    useDeleteList: () => ({
      isPending: false,
      mutateAsync: async (listId: string) => {
        commit(removeDemoList(stateRef.current, listId));
        return { ok: true as const };
      },
    }),
  };
}

function createDemoTaskHooks(stateRef: DemoRef, commit: CommitFn) {
  return {
    useTasksByList: (listId: string) => ({
      data: stateRef.current.tasks
        .filter((task) => task.listId === listId)
        .sort((a, b) => a.position - b.position),
      isLoading: false,
      error: null,
    }),
    useCreateTask: () => ({
      isPending: false,
      mutateAsync: async (input: Parameters<typeof addDemoTask>[1]) => {
        const res = addDemoTask(stateRef.current, input);
        commit(res.state);
        return res.created;
      },
    }),
    useUpdateTask: () => ({
      isPending: false,
      mutateAsync: async (input: Parameters<typeof editDemoTask>[1]) => {
        const res = editDemoTask(stateRef.current, input);
        commit(res.state);
        return res.updated;
      },
    }),
    useToggleTaskStatus: () => ({
      isPending: false,
      mutateAsync: async (taskId: string) => {
        const res = toggleDemoTask(stateRef.current, taskId);
        commit(res.state);
        return res.updated;
      },
    }),
    useReorderTasks: () => ({
      isPending: false,
      mutateAsync: async (input: Parameters<typeof reorderDemoTasks>[1]) => {
        commit(reorderDemoTasks(stateRef.current, input));
        return { ok: true as const };
      },
    }),
    useDeleteTask: () => ({
      isPending: false,
      mutateAsync: async (taskId: string) => {
        commit(removeDemoTask(stateRef.current, taskId));
        return { ok: true as const };
      },
    }),
  };
}

export function DemoWorkspaceProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DemoWorkspaceState>(() => createSeededDemoState());
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    setState(loadDemoState(window.localStorage));
  }, []);

  const source = useMemo<WorkspaceDataSource>(() => {
    const commit = (next: DemoWorkspaceState) => {
      stateRef.current = next;
      setState(next);
      saveDemoState(window.localStorage, next);
    };
    const resetDemo = () => {
      const fresh = resetAndPersistDemoState(window.localStorage);
      stateRef.current = fresh;
      setState(fresh);
    };
    return {
      mode: 'demo',
      demoLimits: {
        maxLists: DEMO_MAX_LISTS,
        maxTasksPerList: DEMO_MAX_TASKS_PER_LIST,
        expiresAtIso: stateRef.current.expiresAt,
        resetDemo,
      },
      ...createDemoListHooks(stateRef, commit),
      ...createDemoTaskHooks(stateRef, commit),
    };
  }, [state]);

  return <WorkspaceProvider source={source}>{children}</WorkspaceProvider>;
}
