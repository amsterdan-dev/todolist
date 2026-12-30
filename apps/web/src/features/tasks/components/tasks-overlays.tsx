import type { ListSummaryOutput, TaskOutput } from '@todolist/contracts';

import type { TaskFormSubmitPayload } from '../hooks/use-tasks-workspace';
import { DeleteActiveListDialog, DeleteTaskDialog } from './delete-task-dialog';
import { ListSwitcherSheet } from './list-switcher-sheet';
import { TaskFormDialog } from './task-form-dialog';

export interface TasksOverlaysUi {
  formOpen: boolean;
  editingTask: TaskOutput | null;
  deletingTask: TaskOutput | null;
  deletingListOpen: boolean;
  switcherOpen: boolean;
  closeForm: () => void;
  setDeletingTask: (task: TaskOutput | null) => void;
  setDeletingListOpen: (open: boolean) => void;
  setSwitcherOpen: (open: boolean) => void;
}

export interface TasksOverlaysProps {
  listId: string;
  activeList: ListSummaryOutput | null;
  lists: ListSummaryOutput[];
  ui: TasksOverlaysUi;
  isSaving: boolean;
  isDeletingTask: boolean;
  isDeletingList: boolean;
  onSaveTask: (editing: TaskOutput | null, payload: TaskFormSubmitPayload) => Promise<boolean>;
  onRemoveTask: (taskId: string) => Promise<boolean>;
  onRemoveList: () => Promise<void>;
  onSelectList: (listId: string) => void;
}

export function TasksOverlays(props: TasksOverlaysProps) {
  const { ui } = props;
  return (
    <>
      <TaskFormDialog
        key={ui.editingTask?.id ?? (ui.formOpen ? 'task-create' : 'task-closed')}
        open={ui.formOpen}
        editingTask={ui.editingTask}
        isSubmitting={props.isSaving}
        onOpenChange={(open) => !open && ui.closeForm()}
        onSubmit={async (payload) => {
          if (await props.onSaveTask(ui.editingTask, payload)) {
            ui.closeForm();
          }
        }}
      />
      <DeleteTaskDialog
        task={ui.deletingTask}
        isDeleting={props.isDeletingTask}
        onClose={() => ui.setDeletingTask(null)}
        onConfirm={async (taskId) => {
          if (await props.onRemoveTask(taskId)) {
            ui.setDeletingTask(null);
          }
        }}
      />
      <DeleteActiveListDialog
        open={ui.deletingListOpen}
        list={props.activeList}
        isDeleting={props.isDeletingList}
        onClose={() => ui.setDeletingListOpen(false)}
        onConfirm={props.onRemoveList}
      />
      <ListSwitcherSheet
        open={ui.switcherOpen}
        activeListId={props.listId}
        lists={props.lists}
        onOpenChange={ui.setSwitcherOpen}
        onSelectList={props.onSelectList}
      />
    </>
  );
}
