import type { ListSummaryOutput } from '@todolist/contracts';

import { ListCoverTransition } from '../../../shared/components/layout/list-cover-transition';
import { DeleteListDialog } from './delete-list-dialog';
import { ListFormDialog } from './list-form-dialog';
import type { ListFormSubmitPayload } from './list-form-dialog';

export interface ListsOverlaysProps {
  formOpen: boolean;
  editingList: ListSummaryOutput | null;
  deletingList: ListSummaryOutput | null;
  openingList: ListSummaryOutput | null;
  isSaving: boolean;
  isDeleting: boolean;
  containedTransition: boolean;
  onCloseForm: () => void;
  onSubmitForm: (payload: ListFormSubmitPayload) => Promise<void>;
  onCloseDelete: () => void;
  onConfirmDelete: (listId: string) => Promise<void>;
  onTransitionComplete: (listId: string) => void;
}

export function ListsOverlays(props: ListsOverlaysProps) {
  return (
    <>
      <ListFormDialog
        key={props.editingList?.id ?? (props.formOpen ? 'create-open' : 'create-closed')}
        open={props.formOpen}
        editingList={props.editingList}
        isSubmitting={props.isSaving}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            props.onCloseForm();
          }
        }}
        onSubmit={props.onSubmitForm}
      />
      <DeleteListDialog
        list={props.deletingList}
        isDeleting={props.isDeleting}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            props.onCloseDelete();
          }
        }}
        onConfirm={props.onConfirmDelete}
      />
      <ListCoverTransition
        activeList={props.openingList}
        contained={props.containedTransition}
        onComplete={props.onTransitionComplete}
      />
    </>
  );
}
