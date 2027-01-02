import { Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import type { PaletteColor } from '@/shared/kernel';
import type { ListSummary } from '../domain/todo-list';

const CARD_ACCENT: Readonly<Record<PaletteColor, string>> = {
  slate: 'border-t-slate-600',
  blue: 'border-t-blue-600',
  emerald: 'border-t-emerald-600',
  amber: 'border-t-amber-500',
  rose: 'border-t-rose-600',
  violet: 'border-t-violet-600',
};

export interface ListCardProps {
  readonly list: ListSummary;
  readonly onOpen: (list: ListSummary) => void;
  readonly onEdit: (list: ListSummary) => void;
  readonly onDelete: (list: ListSummary) => void;
}

export function ListCard({ list, onOpen, onEdit, onDelete }: ListCardProps) {
  return (
    <article
      className={`flex flex-col justify-between rounded-2xl border border-t-4 border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900 ${CARD_ACCENT[list.color]}`}
    >
      <button
        type="button"
        onClick={() => onOpen(list)}
        className="flex cursor-pointer flex-col items-start text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
      >
        <h2 className="text-lg font-bold text-slate-950 dark:text-slate-50">{list.title}</h2>
        <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-400">
          {list.completedTasks} de {list.totalTasks}{' '}
          {list.totalTasks === 1 ? 'tarefa concluída' : 'tarefas concluídas'}
        </p>
      </button>

      <div className="mt-4 flex items-center justify-end gap-1 border-t border-slate-100 pt-3 dark:border-slate-800">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={`Editar lista ${list.title}`}
          onClick={() => onEdit(list)}
        >
          <Pencil className="size-4" aria-hidden="true" />
          Editar
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={`Excluir lista ${list.title}`}
          onClick={() => onDelete(list)}
          className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
        >
          <Trash2 className="size-4" aria-hidden="true" />
          Excluir
        </Button>
      </div>
    </article>
  );
}
