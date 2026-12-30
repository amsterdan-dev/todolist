import { ArrowUpDown, Check, Plus } from 'lucide-react';

import { Button } from '../../../shared/components/ui/button';
import { cn } from '../../../shared/lib/cn';

export interface ListsHeaderProps {
  count: number;
  maxLists?: number;
  compact?: boolean;
  reorderMode: boolean;
  onToggleReorder: () => void;
  onCreateNew: () => void;
}

export function ListsHeader({
  count,
  maxLists,
  compact = false,
  reorderMode,
  onToggleReorder,
  onCreateNew,
}: ListsHeaderProps) {
  const limitReached = maxLists !== undefined && count >= maxLists;

  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1
          className={cn(
            'font-display font-extrabold tracking-tight text-foreground',
            compact ? 'text-2xl' : 'text-3xl sm:text-4xl',
          )}
        >
          Minhas listas
        </h1>
        <p className="mt-1 text-sm text-muted-foreground tabular-nums">
          {count} {count === 1 ? 'lista ativa' : 'listas ativas'}
          {maxLists !== undefined ? ` (limite de ${maxLists} na demonstração)` : ''}
        </p>
      </div>

      <div className="flex items-center gap-2">
        {count > 1 ? (
          <Button
            variant={reorderMode ? 'secondary' : 'outline'}
            size="sm"
            onClick={onToggleReorder}
          >
            {reorderMode ? <Check className="size-4" /> : <ArrowUpDown className="size-4" />}
            <span>{reorderMode ? 'Concluir ordem' : 'Reordenar'}</span>
          </Button>
        ) : null}

        <Button size="sm" disabled={limitReached} onClick={onCreateNew}>
          <Plus className="size-4" />
          <span>Nova lista</span>
        </Button>
      </div>
    </div>
  );
}
