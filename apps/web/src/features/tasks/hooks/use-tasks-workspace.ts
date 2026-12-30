import type { TaskOutput, TaskPriority } from '@todolist/contracts';
import { useState } from 'react';

import { useAppToast } from '../../../shared/components/ui/toast/index';
import { getApiErrorMessage } from '../../../shared/lib/error-messages';
import { useWorkspace } from '../../../shared/lib/workspace-data-source';
import { hasTaskOrderChanged, moveTaskByDelta } from '../lib/task-helpers';

export interface TaskFormSubmitPayload {
  title: string;
  description: string | null;
  priority: TaskPriority;
  dueDate: string | null;
}

export function useTasksCrudActions(listId: string) {
  const workspace = useWorkspace();
  const toast = useAppToast();
  const createTask = workspace.useCreateTask();
  const updateTask = workspace.useUpdateTask();
  const toggleTask = workspace.useToggleTaskStatus();
  const deleteTask = workspace.useDeleteTask();

  async function runAction(action: () => Promise<void>, errorTitle: string) {
    try {
      await action();
      return true;
    } catch (error) {
      toast.error(errorTitle, getApiErrorMessage(error));
      return false;
    }
  }

  return {
    saveTask: (editing: TaskOutput | null, payload: TaskFormSubmitPayload) =>
      runAction(async () => {
        if (editing) {
          await updateTask.mutateAsync({ taskId: editing.id, ...payload });
          toast.success('Tarefa atualizada!');
        } else {
          await createTask.mutateAsync({ listId, ...payload });
          toast.success('Tarefa adicionada!');
        }
      }, 'Não foi possível salvar a tarefa'),
    toggleStatus: (taskId: string) =>
      runAction(async () => {
        await toggleTask.mutateAsync(taskId, listId);
      }, 'Erro ao alterar status'),
    removeTask: (taskId: string) =>
      runAction(async () => {
        await deleteTask.mutateAsync(taskId, listId);
        toast.success('Tarefa excluída.');
      }, 'Erro ao excluir tarefa'),
    isSaving: createTask.isPending || updateTask.isPending,
    isDeleting: deleteTask.isPending,
  };
}

export function useDeleteActiveListAction(listId: string, onDeleted: () => void) {
  const workspace = useWorkspace();
  const toast = useAppToast();
  const deleteList = workspace.useDeleteList();

  async function removeList() {
    try {
      await deleteList.mutateAsync(listId);
      toast.success('Lista excluída.');
      onDeleted();
    } catch (error) {
      toast.error('Erro ao excluir lista', getApiErrorMessage(error));
    }
  }

  return { removeList, isDeleting: deleteList.isPending };
}

export interface TaskReorderParams {
  listId: string;
  tasks: TaskOutput[];
  sourceTasks: TaskOutput[];
  setDraftOrder: (next: TaskOutput[] | null) => void;
  setAnnouncement: (message: string) => void;
}

export function useTasksReorderActions(params: TaskReorderParams) {
  const { listId, tasks, sourceTasks, setDraftOrder, setAnnouncement } = params;
  const workspace = useWorkspace();
  const toast = useAppToast();
  const reorderTasks = workspace.useReorderTasks();

  async function persist(ordered: TaskOutput[], message: string) {
    try {
      await reorderTasks.mutateAsync({ listId, orderedTaskIds: ordered.map((item) => item.id) });
      setAnnouncement(message);
    } catch (error) {
      toast.error('Não foi possível reordenar tarefas', getApiErrorMessage(error));
    } finally {
      setDraftOrder(null);
    }
  }

  async function moveByKeyboard(taskId: string, delta: -1 | 1) {
    const next = moveTaskByDelta(tasks, taskId, delta);
    if (!next) {
      return;
    }
    const index = next.findIndex((item) => item.id === taskId);
    const moved = next[index];
    setDraftOrder(next);
    const msg = moved
      ? `${moved.title} movida para a posição ${index + 1} de ${next.length}.`
      : 'Ordem atualizada.';
    await persist(next, msg);
  }

  async function commitDragOrder(draft: TaskOutput[] | null) {
    if (!draft || !hasTaskOrderChanged(sourceTasks, draft)) {
      setDraftOrder(null);
      return;
    }
    await persist(draft, 'Nova ordem das tarefas salva.');
  }

  return { moveByKeyboard, commitDragOrder };
}

export function useTasksUiState() {
  const [form, setForm] = useState<{ open: boolean; editing: TaskOutput | null }>({
    open: false,
    editing: null,
  });
  const [deletingTask, setDeletingTask] = useState<TaskOutput | null>(null);
  const [deletingListOpen, setDeletingListOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [draftOrder, setDraftOrder] = useState<TaskOutput[] | null>(null);
  const [announcement, setAnnouncement] = useState('');

  return {
    formOpen: form.open,
    editingTask: form.editing,
    deletingTask,
    setDeletingTask,
    deletingListOpen,
    setDeletingListOpen,
    switcherOpen,
    setSwitcherOpen,
    draftOrder,
    setDraftOrder,
    announcement,
    setAnnouncement,
    openCreate: () => setForm({ open: true, editing: null }),
    openEdit: (editing: TaskOutput) => setForm({ open: true, editing }),
    closeForm: () => setForm({ open: false, editing: null }),
  };
}
