import type { ListSummaryOutput } from '@todolist/contracts';
import { ArrowDown, ArrowUp, Pencil, Trash2 } from 'lucide-react';

import { cn } from '../../../shared/lib/cn';
import type { ListPaletteStyle } from '../../../shared/lib/list-palette';

export interface ListCardActionsProps {
  list: ListSummaryOutput;
  index: number;
  total: number;
  palette: ListPaletteStyle;
  onEdit: (list: ListSummaryOutput) => void;
  onDelete: (list: ListSummaryOutput) => void;
  onMove: (listId: string, delta: -1 | 1) => void;
}

export function ListCardActions({
  list,
  index,
  total,
  palette,
  onEdit,
  onDelete,
  onMove,
}: ListCardActionsProps) {
  const iconButtonClass = cn(
    'inline-flex size-8 items-center justify-center rounded-lg transition-colors hover:bg-black/8 disabled:opacity-30 cursor-pointer dark:hover:bg-white/10',
    palette.accentText,
  );

  return (
    <div className="mt-4 flex items-center justify-between border-t border-black/8 pt-3 dark:border-white/10">
      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={index === 0}
          onClick={() => onMove(list.id, -1)}
          aria-label={`Mover lista ${list.title} para cima`}
          className={iconButtonClass}
        >
          <ArrowUp className="size-4" />
        </button>
        <button
          type="button"
          disabled={index === total - 1}
          onClick={() => onMove(list.id, 1)}
          aria-label={`Mover lista ${list.title} para baixo`}
          className={iconButtonClass}
        >
          <ArrowDown className="size-4" />
        </button>
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onEdit(list)}
          aria-label={`Editar lista ${list.title}`}
          className={iconButtonClass}
        >
          <Pencil className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => onDelete(list)}
          aria-label={`Excluir lista ${list.title}`}
          className={cn(
            iconButtonClass,
            'hover:bg-destructive/15 hover:text-destructive dark:hover:bg-destructive/20',
          )}
        >
          <Trash2 className="size-4" />
        </button>
      </div>
    </div>
  );
}
