import type { ListSummaryOutput } from '@todolist/contracts';
import { useState } from 'react';

import { useAppToast } from '../../../shared/components/ui/toast/index';
import { getApiErrorMessage } from '../../../shared/lib/error-messages';
import { useWorkspace } from '../../../shared/lib/workspace-data-source';
import type { ListFormSubmitPayload } from '../components/list-form-dialog';
import { buildReorderAnnouncement, hasOrderChanged, moveItemByDelta } from '../lib/reorder-helpers';

export function useListsCrudActions() {
  const workspace = useWorkspace();
  const toast = useAppToast();
  const createList = workspace.useCreateList();
  const updateList = workspace.useUpdateList();
  const deleteList = workspace.useDeleteList();

  async function saveList(editingList: ListSummaryOutput | null, payload: ListFormSubmitPayload) {
    try {
      if (editingList) {
        await updateList.mutateAsync({ listId: editingList.id, ...payload });
        toast.success('Lista atualizada!');
      } else {
        await createList.mutateAsync(payload);
        toast.success('Lista criada!');
      }
      return true;
    } catch (error) {
      toast.error('Não foi possível salvar a lista', getApiErrorMessage(error));
      return false;
    }
  }

  async function removeList(listId: string) {
    try {
      await deleteList.mutateAsync(listId);
      toast.success('Lista excluída.');
      return true;
    } catch (error) {
      toast.error('Não foi possível excluir a lista', getApiErrorMessage(error));
      return false;
    }
  }

  return {
    saveList,
    removeList,
    isSaving: createList.isPending || updateList.isPending,
    isDeleting: deleteList.isPending,
  };
}

export interface ReorderActionsParams {
  lists: ListSummaryOutput[];
  sourceLists: ListSummaryOutput[];
  setDraftOrder: (next: ListSummaryOutput[] | null) => void;
  setAnnouncement: (message: string) => void;
}

export function useListsReorderActions(params: ReorderActionsParams) {
  const { lists, sourceLists, setDraftOrder, setAnnouncement } = params;
  const workspace = useWorkspace();
  const toast = useAppToast();
  const reorderLists = workspace.useReorderLists();

  async function persistOrder(ordered: ListSummaryOutput[], message?: string) {
    try {
      await reorderLists.mutateAsync({ orderedListIds: ordered.map((item) => item.id) });
      if (message) {
        setAnnouncement(message);
      }
    } catch (error) {
      toast.error('Erro ao reordenar listas', getApiErrorMessage(error));
    } finally {
      setDraftOrder(null);
    }
  }

  async function moveByKeyboard(listId: string, delta: -1 | 1) {
    const next = moveItemByDelta(lists, listId, delta);
    if (!next) {
      return;
    }
    const index = next.findIndex((item) => item.id === listId);
    setDraftOrder(next);
    const moved = next[index];
    await persistOrder(
      next,
      moved ? buildReorderAnnouncement(moved.title, index, next.length) : undefined,
    );
  }

  async function commitDragOrder(draft: ListSummaryOutput[] | null) {
    if (!draft || !hasOrderChanged(sourceLists, draft)) {
      setDraftOrder(null);
      return;
    }
    await persistOrder(draft, 'Nova ordem das listas salva.');
  }

  return { moveByKeyboard, commitDragOrder };
}

export function useListsState() {
  const [form, setForm] = useState<{ open: boolean; editing: ListSummaryOutput | null }>({
    open: false,
    editing: null,
  });
  const [deletingList, setDeletingList] = useState<ListSummaryOutput | null>(null);
  const [openingList, setOpeningList] = useState<ListSummaryOutput | null>(null);
  const [reorderMode, setReorderMode] = useState(false);
  const [draftOrder, setDraftOrder] = useState<ListSummaryOutput[] | null>(null);
  const [announcement, setAnnouncement] = useState('');

  return {
    formOpen: form.open,
    editingList: form.editing,
    deletingList,
    setDeletingList,
    openingList,
    setOpeningList,
    reorderMode,
    draftOrder,
    setDraftOrder,
    announcement,
    setAnnouncement,
    openCreate: () => setForm({ open: true, editing: null }),
    openEdit: (editing: ListSummaryOutput) => setForm({ open: true, editing }),
    closeForm: () => setForm({ open: false, editing: null }),
    toggleReorder: () => {
      setReorderMode((current) => !current);
      setDraftOrder(null);
    },
  };
}
