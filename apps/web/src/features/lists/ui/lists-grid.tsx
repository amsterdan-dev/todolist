import { Button } from '@/shared/components/ui/button';
import type { ListSummary } from '../domain/todo-list';
import { ListCard } from './list-card';

export interface ListsGridProps {
  readonly isLoading: boolean;
  readonly lists: readonly ListSummary[];
  readonly onOpenCreate: () => void;
  readonly onOpen: (list: ListSummary) => void;
  readonly onEdit: (list: ListSummary) => void;
  readonly onDelete: (list: ListSummary) => void;
}

export function ListsGrid({
  isLoading,
  lists,
  onOpenCreate,
  onOpen,
  onEdit,
  onDelete,
}: ListsGridProps) {
  if (isLoading) {
    return <p className="text-sm text-slate-600 dark:text-slate-400">Carregando suas listas...</p>;
  }
  if (lists.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center dark:border-slate-700">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Você ainda não tem listas
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Crie sua primeira lista para começar a organizar suas tarefas.
        </p>
        <Button type="button" className="mt-4" onClick={onOpenCreate}>
          Criar primeira lista
        </Button>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {lists.map((list) => (
        <ListCard key={list.id} list={list} onOpen={onOpen} onEdit={onEdit} onDelete={onDelete} />
      ))}
    </div>
  );
}
