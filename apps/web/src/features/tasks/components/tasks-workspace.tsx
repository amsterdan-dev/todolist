import { ArrowLeft } from 'lucide-react';

import { Button } from '../../../shared/components/ui/button';
import { useWorkspace } from '../../../shared/lib/workspace-data-source';
import {
  useDeleteActiveListAction,
  useTasksCrudActions,
  useTasksReorderActions,
  useTasksUiState,
} from '../hooks/use-tasks-workspace';
import { filterTasks, hasActiveFilters } from '../lib/task-helpers';
import type { TaskFilters } from '../lib/task-helpers';
import { TaskFilterBar } from './task-filter-bar';
import { TasksHeader } from './tasks-header';
import { TasksListBody } from './tasks-list-body';
import { TasksOverlays } from './tasks-overlays';

export interface TasksWorkspaceProps {
  listId: string;
  filters: TaskFilters;
  onFiltersChange: (next: TaskFilters) => void;
  onBack: () => void;
  onSelectList: (listId: string) => void;
}

function ListNotFoundCard({ onBack }: { onBack: () => void }) {
  return (
    <div className="rounded-3xl border border-border bg-surface p-8 text-center">
      <h1 className="font-display text-2xl font-extrabold text-foreground">Lista não encontrada</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Esta lista pode ter sido excluída ou não pertence à sua conta.
      </p>
      <Button className="mt-5" onClick={onBack}>
        <ArrowLeft className="size-4" />
        <span>Voltar às listas</span>
      </Button>
    </div>
  );
}

export function TasksWorkspace(props: TasksWorkspaceProps) {
  const { listId, filters, onFiltersChange, onBack, onSelectList } = props;
  const workspace = useWorkspace();
  const listsQuery = workspace.useLists();
  const tasksQuery = workspace.useTasksByList(listId);
  const ui = useTasksUiState();
  const crud = useTasksCrudActions(listId);
  const listDelete = useDeleteActiveListAction(listId, onBack);
  const activeList = listsQuery.data.find((item) => item.id === listId) ?? null;
  const orderedTasks = ui.draftOrder ?? tasksQuery.data;
  const filtered = hasActiveFilters(filters);
  const reorder = useTasksReorderActions({
    listId,
    tasks: orderedTasks,
    sourceTasks: tasksQuery.data,
    setDraftOrder: ui.setDraftOrder,
    setAnnouncement: ui.setAnnouncement,
  });

  if (!listsQuery.isLoading && !activeList) {
    return <ListNotFoundCard onBack={onBack} />;
  }

  return (
    <section className="space-y-5">
      <div aria-live="polite" className="sr-only">
        {ui.announcement}
      </div>
      {activeList ? (
        <TasksHeader
          list={activeList}
          taskCount={tasksQuery.data.length}
          maxTasks={workspace.demoLimits?.maxTasksPerList}
          hasOtherLists={listsQuery.data.length > 1}
          onBack={onBack}
          onOpenSwitcher={() => ui.setSwitcherOpen(true)}
          onCreateTask={ui.openCreate}
          onDeleteList={() => ui.setDeletingListOpen(true)}
        />
      ) : (
        <div className="h-32 animate-pulse rounded-3xl bg-muted" />
      )}
      <TaskFilterBar filters={filters} onChange={onFiltersChange} />
      <TasksListBody
        tasks={filtered ? filterTasks(orderedTasks, filters) : orderedTasks}
        isLoading={tasksQuery.isLoading}
        hasFilters={filtered}
        onCreateFirst={ui.openCreate}
        onClearFilters={() => onFiltersChange({})}
        onToggle={(id) => void crud.toggleStatus(id)}
        onEdit={ui.openEdit}
        onDelete={ui.setDeletingTask}
        onMove={(id, delta) => void reorder.moveByKeyboard(id, delta)}
        onReorderLocal={(next) => !filtered && ui.setDraftOrder(next)}
        onCommitDragOrder={() => void reorder.commitDragOrder(ui.draftOrder)}
      />
      <TasksOverlays
        listId={listId}
        activeList={activeList}
        lists={listsQuery.data}
        ui={ui}
        isSaving={crud.isSaving}
        isDeletingTask={crud.isDeleting}
        isDeletingList={listDelete.isDeleting}
        onSaveTask={crud.saveTask}
        onRemoveTask={crud.removeTask}
        onRemoveList={listDelete.removeList}
        onSelectList={onSelectList}
      />
    </section>
  );
}
