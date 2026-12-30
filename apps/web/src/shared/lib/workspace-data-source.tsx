import type {
  CreateListInput,
  CreateTaskInput,
  ListOutput,
  ListSummaryOutput,
  ReorderListsInput,
  ReorderTasksInput,
  TaskOutput,
  UpdateListInput,
  UpdateTaskInput,
} from '@todolist/contracts';
import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';

export interface DemoLimitsInfo {
  maxLists: number;
  maxTasksPerList: number;
  expiresAtIso: string;
  resetDemo: () => void;
}

export interface WorkspaceDataSource {
  mode: 'api' | 'demo';
  demoLimits?: DemoLimitsInfo;
  useLists: () => { data: ListSummaryOutput[]; isLoading: boolean; error: unknown };
  useCreateList: () => {
    mutateAsync: (input: CreateListInput) => Promise<ListOutput>;
    isPending: boolean;
  };
  useUpdateList: () => {
    mutateAsync: (input: UpdateListInput) => Promise<ListOutput>;
    isPending: boolean;
  };
  useReorderLists: () => {
    mutateAsync: (input: ReorderListsInput) => Promise<{ ok: true }>;
    isPending: boolean;
  };
  useDeleteList: () => {
    mutateAsync: (listId: string) => Promise<{ ok: true }>;
    isPending: boolean;
  };
  useTasksByList: (listId: string) => { data: TaskOutput[]; isLoading: boolean; error: unknown };
  useCreateTask: () => {
    mutateAsync: (input: CreateTaskInput) => Promise<TaskOutput>;
    isPending: boolean;
  };
  useUpdateTask: () => {
    mutateAsync: (input: UpdateTaskInput) => Promise<TaskOutput>;
    isPending: boolean;
  };
  useToggleTaskStatus: () => {
    mutateAsync: (taskId: string, listId: string) => Promise<TaskOutput>;
    isPending: boolean;
  };
  useReorderTasks: () => {
    mutateAsync: (input: ReorderTasksInput) => Promise<{ ok: true }>;
    isPending: boolean;
  };
  useDeleteTask: () => {
    mutateAsync: (taskId: string, listId: string) => Promise<{ ok: true }>;
    isPending: boolean;
  };
}

const WorkspaceContext = createContext<WorkspaceDataSource | null>(null);

export interface WorkspaceProviderProps {
  source: WorkspaceDataSource;
  children: ReactNode;
}

export function WorkspaceProvider({ source, children }: WorkspaceProviderProps) {
  return <WorkspaceContext.Provider value={source}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceDataSource {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be called inside WorkspaceProvider');
  }
  return ctx;
}
