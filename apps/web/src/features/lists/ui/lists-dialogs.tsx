import { appToastManager } from '@/shared/components/ui/toast';
import { useCreateList, useDeleteList, useUpdateList } from '../application/use-list-mutations';
import type { ListSummary } from '../domain/todo-list';
import { DeleteListDialog } from './delete-list-dialog';
import { ListFormDialog, type ListFormValues } from './list-form-dialog';

export interface ListsDialogsProps {
  readonly createOpen: boolean;
  readonly editingList: ListSummary | null;
  readonly deletingList: ListSummary | null;
  readonly resolveError: (error: unknown) => string;
  readonly onCloseCreate: () => void;
  readonly onCloseEdit: () => void;
  readonly onCloseDelete: () => void;
}

export function ListsDialogs({
  createOpen,
  editingList,
  deletingList,
  resolveError,
  onCloseCreate,
  onCloseEdit,
  onCloseDelete,
}: ListsDialogsProps) {
  const createList = useCreateList();
  const updateList = useUpdateList();
  const deleteList = useDeleteList();

  async function submitCreate(values: ListFormValues) {
    try {
      await createList.mutateAsync(values);
      appToastManager.add({ title: 'Lista criada com sucesso.', type: 'success' });
      onCloseCreate();
    } catch {
      // Displayed inside dialog
    }
  }

  async function submitUpdate(values: ListFormValues) {
    if (!editingList) {
      return;
    }
    try {
      await updateList.mutateAsync({ listId: editingList.id, ...values });
      appToastManager.add({ title: 'Lista atualizada.', type: 'success' });
      onCloseEdit();
    } catch {
      // Displayed inside dialog
    }
  }

  async function confirmDelete() {
    if (!deletingList) {
      return;
    }
    try {
      await deleteList.mutateAsync(deletingList.id);
      appToastManager.add({ title: 'Lista excluída.', type: 'info' });
      onCloseDelete();
    } catch {
      // Handled via deleteList state
    }
  }

  return (
    <>
      <ListFormDialog
        key={createOpen ? 'create-open' : 'create-closed'}
        open={createOpen}
        onOpenChange={(open) => !open && onCloseCreate()}
        mode="create"
        isSubmitting={createList.isPending}
        errorMessage={createList.error ? resolveError(createList.error) : null}
        onSubmit={submitCreate}
      />
      {editingList && (
        <ListFormDialog
          key={editingList.id}
          open
          onOpenChange={(open) => !open && onCloseEdit()}
          mode="edit"
          initialValues={editingList}
          isSubmitting={updateList.isPending}
          errorMessage={updateList.error ? resolveError(updateList.error) : null}
          onSubmit={submitUpdate}
        />
      )}
      {deletingList && (
        <DeleteListDialog
          open
          listTitle={deletingList.title}
          isDeleting={deleteList.isPending}
          onOpenChange={(open) => !open && onCloseDelete()}
          onConfirm={confirmDelete}
        />
      )}
    </>
  );
}
