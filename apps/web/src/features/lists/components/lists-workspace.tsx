import { useCallback } from 'react';

import { useWorkspace } from '../../../shared/lib/workspace-data-source';
import {
  useListsCrudActions,
  useListsReorderActions,
  useListsState,
} from '../hooks/use-lists-workspace';
import { ListsCollection } from './lists-collection';
import { ListsHeader } from './lists-header';
import { ListsOverlays } from './lists-overlays';

export interface ListsWorkspaceProps {
  onSelectList: (listId: string) => void;
  containedTransition?: boolean;
  compact?: boolean;
}

export function ListsWorkspace({
  onSelectList,
  containedTransition = false,
  compact = false,
}: ListsWorkspaceProps) {
  const workspace = useWorkspace();
  const listsQuery = workspace.useLists();
  const state = useListsState();
  const lists = state.draftOrder ?? listsQuery.data;
  const crud = useListsCrudActions();
  const reorder = useListsReorderActions({
    lists,
    sourceLists: listsQuery.data,
    setDraftOrder: state.setDraftOrder,
    setAnnouncement: state.setAnnouncement,
  });

  const handleTransitionComplete = useCallback(
    (listId: string) => {
      state.setOpeningList(null);
      onSelectList(listId);
    },
    [onSelectList, state.setOpeningList],
  );

  return (
    <section className="relative space-y-6">
      <div aria-live="polite" className="sr-only">
        {state.announcement}
      </div>
      <ListsHeader
        count={lists.length}
        maxLists={workspace.demoLimits?.maxLists}
        compact={compact}
        reorderMode={state.reorderMode}
        onToggleReorder={state.toggleReorder}
        onCreateNew={state.openCreate}
      />
      <ListsCollection
        lists={lists}
        isLoading={listsQuery.isLoading}
        reorderMode={state.reorderMode}
        compact={compact}
        onCreateFirst={state.openCreate}
        onOpen={state.setOpeningList}
        onEdit={state.openEdit}
        onDelete={state.setDeletingList}
        onMove={(id, delta) => void reorder.moveByKeyboard(id, delta)}
        onReorderLocal={state.setDraftOrder}
        onCommitDragOrder={() => void reorder.commitDragOrder(state.draftOrder)}
      />
      <ListsOverlays
        formOpen={state.formOpen}
        editingList={state.editingList}
        deletingList={state.deletingList}
        openingList={state.openingList}
        isSaving={crud.isSaving}
        isDeleting={crud.isDeleting}
        containedTransition={containedTransition}
        onCloseForm={state.closeForm}
        onSubmitForm={async (payload) => {
          if (await crud.saveList(state.editingList, payload)) {
            state.closeForm();
          }
        }}
        onCloseDelete={() => state.setDeletingList(null)}
        onConfirmDelete={async (listId) => {
          if (await crud.removeList(listId)) {
            state.setDeletingList(null);
          }
        }}
        onTransitionComplete={handleTransitionComplete}
      />
    </section>
  );
}
