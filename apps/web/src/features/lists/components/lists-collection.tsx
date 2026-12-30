import type { ListSummaryOutput } from '@todolist/contracts';

import { cn } from '../../../shared/lib/cn';
import { ListCard } from './list-card';
import { ListReorderView } from './list-reorder-view';
import { ListsEmptyState } from './lists-empty-state';

export interface ListsCollectionProps {
  lists: ListSummaryOutput[];
  isLoading: boolean;
  reorderMode: boolean;
  compact: boolean;
  onCreateFirst: () => void;
  onOpen: (list: ListSummaryOutput) => void;
  onEdit: (list: ListSummaryOutput) => void;
  onDelete: (list: ListSummaryOutput) => void;
  onMove: (listId: string, delta: -1 | 1) => void;
  onReorderLocal: (next: ListSummaryOutput[]) => void;
  onCommitDragOrder: () => void;
}

export function ListsCollection({
  lists,
  isLoading,
  reorderMode,
  compact,
  onCreateFirst,
  onOpen,
  onEdit,
  onDelete,
  onMove,
  onReorderLocal,
  onCommitDragOrder,
}: ListsCollectionProps) {
  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((slot) => (
          <div
            key={slot}
            className="h-56 animate-pulse rounded-3xl border border-border bg-muted"
          />
        ))}
      </div>
    );
  }

  if (lists.length === 0) {
    return <ListsEmptyState onCreateFirst={onCreateFirst} />;
  }

  if (reorderMode) {
    return (
      <ListReorderView
        lists={lists}
        onReorderLocal={onReorderLocal}
        onCommitOrder={onCommitDragOrder}
      />
    );
  }

  return (
    <div
      className={cn(
        'grid gap-4',
        compact ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
      )}
    >
      {lists.map((list, index) => (
        <ListCard
          key={list.id}
          list={list}
          index={index}
          total={lists.length}
          compact={compact}
          onOpen={onOpen}
          onEdit={onEdit}
          onDelete={onDelete}
          onMove={onMove}
        />
      ))}
    </div>
  );
}
