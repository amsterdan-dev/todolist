import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import * as m from 'motion/react-m';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { ListIllustration } from '@/shared/illustrations';
import type { PaletteColor } from '@/shared/kernel';
import type { ListSummary } from '../domain/todo-list';

const CARD_SURFACE_TINT: Readonly<Record<PaletteColor, string>> = {
  slate: 'border-slate-300/90 hover:border-slate-400 dark:border-slate-700/80',
  blue: 'border-blue-300/90 hover:border-blue-500 dark:border-blue-800/80',
  emerald: 'border-emerald-300/90 hover:border-emerald-500 dark:border-emerald-800/80',
  amber: 'border-amber-300/90 hover:border-amber-500 dark:border-amber-800/80',
  rose: 'border-rose-300/90 hover:border-rose-500 dark:border-rose-800/80',
  violet: 'border-violet-300/90 hover:border-violet-500 dark:border-violet-800/80',
};

const PROGRESS_BAR_FILL: Readonly<Record<PaletteColor, string>> = {
  slate: 'bg-slate-600 dark:bg-slate-400',
  blue: 'bg-blue-600 dark:bg-blue-400',
  emerald: 'bg-emerald-600 dark:bg-emerald-400',
  amber: 'bg-amber-500 dark:bg-amber-400',
  rose: 'bg-rose-600 dark:bg-rose-400',
  violet: 'bg-violet-600 dark:bg-violet-400',
};

export interface ListCardProps {
  readonly list: ListSummary;
  readonly onOpen: (list: ListSummary) => void;
  readonly onEdit: (list: ListSummary) => void;
  readonly onDelete: (list: ListSummary) => void;
}

export function ListCard({ list, onOpen, onEdit, onDelete }: ListCardProps) {
  const [hovered, setHovered] = useState(false);
  const pct =
    list.totalTasks > 0
      ? Math.min(100, Math.round((list.completedTasks / list.totalTasks) * 100))
      : 0;

  return (
    <m.article
      whileHover={{ y: -4 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`surface-card-interactive flex flex-col justify-between overflow-hidden rounded-2xl border ${CARD_SURFACE_TINT[list.color]}`}
    >
      <button
        type="button"
        onClick={() => onOpen(list)}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        className="flex w-full cursor-pointer flex-col items-start text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]"
      >
        <div className="aspect-[3/2] w-full overflow-hidden border-b border-[var(--border)]">
          <ListIllustration
            illustration={list.illustration}
            hovered={hovered}
            className="size-full"
          />
        </div>

        <div className="flex w-full flex-col p-4">
          <div className="flex w-full items-start justify-between gap-2">
            <h2 className="text-lg font-extrabold tracking-tight text-[var(--ink)]">
              {list.title}
            </h2>
            <Badge variant={list.color}>{pct}%</Badge>
          </div>

          <p className="mt-1.5 text-xs font-medium text-[var(--ink-muted)] tabular-nums">
            {list.completedTasks} de {list.totalTasks}{' '}
            {list.totalTasks === 1 ? 'tarefa concluída' : 'tarefas concluídas'}
          </p>

          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[var(--canvas-tint)]">
            <div
              className={`h-full rounded-full transition-all duration-300 ${PROGRESS_BAR_FILL[list.color]}`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </button>

      <div className="flex items-center justify-end gap-1 border-t border-[var(--border)] px-4 py-2.5">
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
    </m.article>
  );
}
