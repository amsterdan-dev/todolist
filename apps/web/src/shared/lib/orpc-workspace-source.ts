import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { orpc } from './orpc';
import type { WorkspaceDataSource } from './workspace-data-source';

function useOrpcLists() {
  const query = useQuery(orpc.lists.list.queryOptions());
  return { data: query.data ?? [], isLoading: query.isLoading, error: query.error };
}

function useOrpcCreateList() {
  const queryClient = useQueryClient();
  const mutation = useMutation(
    orpc.lists.create.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({ queryKey: orpc.lists.list.queryKey() });
      },
    }),
  );
  return { mutateAsync: mutation.mutateAsync, isPending: mutation.isPending };
}

function useOrpcUpdateList() {
  const queryClient = useQueryClient();
  const mutation = useMutation(
    orpc.lists.update.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({ queryKey: orpc.lists.list.queryKey() });
      },
    }),
  );
  return { mutateAsync: mutation.mutateAsync, isPending: mutation.isPending };
}

function useOrpcReorderLists() {
  const queryClient = useQueryClient();
  const mutation = useMutation(
    orpc.lists.reorder.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({ queryKey: orpc.lists.list.queryKey() });
      },
    }),
  );
  return { mutateAsync: mutation.mutateAsync, isPending: mutation.isPending };
}

function useOrpcDeleteList() {
  const queryClient = useQueryClient();
  const mutation = useMutation(
    orpc.lists.delete.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({ queryKey: orpc.lists.list.queryKey() });
      },
    }),
  );
  return {
    mutateAsync: (listId: string) => mutation.mutateAsync({ listId }),
    isPending: mutation.isPending,
  };
}

function useOrpcTasksByList(listId: string) {
  const query = useQuery(orpc.tasks.listByList.queryOptions({ input: { listId } }));
  return { data: query.data ?? [], isLoading: query.isLoading, error: query.error };
}

function useOrpcCreateTask() {
  const queryClient = useQueryClient();
  const mutation = useMutation(
    orpc.tasks.create.mutationOptions({
      onSuccess: async (_data, input) => {
        await queryClient.invalidateQueries({
          queryKey: orpc.tasks.listByList.queryKey({ input: { listId: input.listId } }),
        });
        await queryClient.invalidateQueries({ queryKey: orpc.lists.list.queryKey() });
      },
    }),
  );
  return { mutateAsync: mutation.mutateAsync, isPending: mutation.isPending };
}

function useOrpcUpdateTask() {
  const queryClient = useQueryClient();
  const mutation = useMutation(
    orpc.tasks.update.mutationOptions({
      onSuccess: async (updated) => {
        await queryClient.invalidateQueries({
          queryKey: orpc.tasks.listByList.queryKey({ input: { listId: updated.listId } }),
        });
      },
    }),
  );
  return { mutateAsync: mutation.mutateAsync, isPending: mutation.isPending };
}

function useOrpcToggleTaskStatus() {
  const queryClient = useQueryClient();
  const mutation = useMutation(orpc.tasks.toggleStatus.mutationOptions());
  return {
    mutateAsync: async (taskId: string, listId: string) => {
      const updated = await mutation.mutateAsync({ taskId });
      await queryClient.invalidateQueries({
        queryKey: orpc.tasks.listByList.queryKey({ input: { listId } }),
      });
      await queryClient.invalidateQueries({ queryKey: orpc.lists.list.queryKey() });
      return updated;
    },
    isPending: mutation.isPending,
  };
}

function useOrpcReorderTasks() {
  const queryClient = useQueryClient();
  const mutation = useMutation(
    orpc.tasks.reorder.mutationOptions({
      onSuccess: async (_data, input) => {
        await queryClient.invalidateQueries({
          queryKey: orpc.tasks.listByList.queryKey({ input: { listId: input.listId } }),
        });
      },
    }),
  );
  return { mutateAsync: mutation.mutateAsync, isPending: mutation.isPending };
}

function useOrpcDeleteTask() {
  const queryClient = useQueryClient();
  const mutation = useMutation(orpc.tasks.delete.mutationOptions());
  return {
    mutateAsync: async (taskId: string, listId: string) => {
      const result = await mutation.mutateAsync({ taskId });
      await queryClient.invalidateQueries({
        queryKey: orpc.tasks.listByList.queryKey({ input: { listId } }),
      });
      await queryClient.invalidateQueries({ queryKey: orpc.lists.list.queryKey() });
      return result;
    },
    isPending: mutation.isPending,
  };
}

export const orpcWorkspaceSource: WorkspaceDataSource = {
  mode: 'api',
  useLists: useOrpcLists,
  useCreateList: useOrpcCreateList,
  useUpdateList: useOrpcUpdateList,
  useReorderLists: useOrpcReorderLists,
  useDeleteList: useOrpcDeleteList,
  useTasksByList: useOrpcTasksByList,
  useCreateTask: useOrpcCreateTask,
  useUpdateTask: useOrpcUpdateTask,
  useToggleTaskStatus: useOrpcToggleTaskStatus,
  useReorderTasks: useOrpcReorderTasks,
  useDeleteTask: useOrpcDeleteTask,
};
