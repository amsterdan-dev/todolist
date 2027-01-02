import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/shared/components/ui/button';
import { useListSummaries } from '../application/use-list-mutations';
import type { ListSummary } from '../domain/todo-list';
import { ListsDialogs } from './lists-dialogs';
import { ListsGrid } from './lists-grid';

export interface ListsWorkspaceProps {
  readonly onOpenList: (list: ListSummary) => void;
  readonly resolveError: (error: unknown) => string;
}

function WorkspaceHeader({ onOpenCreate }: { readonly onOpenCreate: () => void }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-950 dark:text-slate-50">
          Minhas Listas
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Organize seus projetos por cores e acompanhe o progresso de cada lista.
        </p>
      </div>
      <Button type="button" onClick={onOpenCreate}>
        <Plus className="size-4" aria-hidden="true" />
        Nova lista
      </Button>
    </div>
  );
}

export function ListsWorkspace({ onOpenList, resolveError }: ListsWorkspaceProps) {
  const { data: lists = [], isLoading, error } = useListSummaries();
  const [createOpen, setCreateOpen] = useState(false);
  const [editingList, setEditingList] = useState<ListSummary | null>(null);
  const [deletingList, setDeletingList] = useState<ListSummary | null>(null);

  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-8">
      <WorkspaceHeader onOpenCreate={() => setCreateOpen(true)} />
      {error && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900"
        >
          {resolveError(error)}
        </div>
      )}
      <ListsGrid
        isLoading={isLoading}
        lists={lists}
        onOpenCreate={() => setCreateOpen(true)}
        onOpen={onOpenList}
        onEdit={setEditingList}
        onDelete={setDeletingList}
      />
      <ListsDialogs
        createOpen={createOpen}
        editingList={editingList}
        deletingList={deletingList}
        resolveError={resolveError}
        onCloseCreate={() => setCreateOpen(false)}
        onCloseEdit={() => setEditingList(null)}
        onCloseDelete={() => setDeletingList(null)}
      />
    </section>
  );
}
