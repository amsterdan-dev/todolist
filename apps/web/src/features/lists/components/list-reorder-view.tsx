import type { ListSummaryOutput } from '@todolist/contracts';
import { GripVertical } from 'lucide-react';
import { Reorder, useDragControls } from 'motion/react';

import { ListIllustrationArt } from '../../../shared/illustrations/index';
import { cn } from '../../../shared/lib/cn';
import { LIST_COLOR_PALETTE } from '../../../shared/lib/list-palette';

interface ReorderRowProps {
  list: ListSummaryOutput;
  onDragFinish: () => void;
}

function ListReorderRow({ list, onDragFinish }: ReorderRowProps) {
  const dragControls = useDragControls();
  const palette = LIST_COLOR_PALETTE[list.color];

  return (
    <Reorder.Item
      value={list}
      dragListener={false}
      dragControls={dragControls}
      onDragEnd={onDragFinish}
      className={cn(
        'flex items-center gap-4 rounded-2xl border p-3.5 shadow-xs select-none',
        palette.cardBg,
        palette.cardBorder,
      )}
    >
      <button
        type="button"
        aria-label={`Arrastar lista ${list.title}`}
        onPointerDown={(event) => dragControls.start(event)}
        style={{ touchAction: 'none' }}
        className={cn(
          'inline-flex size-9 shrink-0 cursor-grab items-center justify-center rounded-xl hover:bg-black/8 active:cursor-grabbing dark:hover:bg-white/10',
          palette.accentText,
        )}
      >
        <GripVertical className="size-5" />
      </button>

      <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-surface/75 p-1.5 dark:bg-black/25">
        <ListIllustrationArt illustration={list.illustration} className="size-10" />
      </div>

      <div className="min-w-0 flex-1">
        <p className={cn('font-display truncate text-base font-bold', palette.accentText)}>
          {list.title}
        </p>
        <p className={cn('text-xs font-medium opacity-80 tabular-nums', palette.accentText)}>
          {list.completedTasks} de {list.totalTasks} concluídas
        </p>
      </div>
    </Reorder.Item>
  );
}

export interface ListReorderViewProps {
  lists: ListSummaryOutput[];
  onReorderLocal: (nextLists: ListSummaryOutput[]) => void;
  onCommitOrder: () => void;
}

export function ListReorderView({ lists, onReorderLocal, onCommitOrder }: ListReorderViewProps) {
  return (
    <div className="space-y-3">
      <p className="text-sm font-medium text-muted-foreground">
        Arraste pela alça à esquerda para definir a ordem exata das suas listas.
      </p>
      <Reorder.Group axis="y" values={lists} onReorder={onReorderLocal} className="space-y-2.5">
        {lists.map((list) => (
          <ListReorderRow key={list.id} list={list} onDragFinish={onCommitOrder} />
        ))}
      </Reorder.Group>
    </div>
  );
}
