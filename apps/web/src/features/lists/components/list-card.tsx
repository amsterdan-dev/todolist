import type { ListSummaryOutput } from '@todolist/contracts';
import { motion } from 'motion/react';
import { useState } from 'react';

import { ListIllustrationArt } from '../../../shared/illustrations/index';
import { cn } from '../../../shared/lib/cn';
import { LIST_COLOR_PALETTE } from '../../../shared/lib/list-palette';
import type { ListPaletteStyle } from '../../../shared/lib/list-palette';
import { ListCardActions } from './list-card-actions';

export interface ListCardProps {
  list: ListSummaryOutput;
  index: number;
  total: number;
  compact?: boolean;
  onOpen: (list: ListSummaryOutput) => void;
  onEdit: (list: ListSummaryOutput) => void;
  onDelete: (list: ListSummaryOutput) => void;
  onMove: (listId: string, delta: -1 | 1) => void;
}

function ListCardProgress({
  completed,
  total,
  palette,
}: {
  completed: number;
  total: number;
  palette: ListPaletteStyle;
}) {
  const progress = total > 0 ? Math.round((completed / total) * 100) : 0;
  return (
    <div className="mt-3 space-y-1.5">
      <div
        className={cn(
          'flex items-center justify-between text-xs font-semibold tabular-nums',
          palette.accentText,
        )}
      >
        <span>
          {completed} de {total} concluídas
        </span>
        <span>{progress}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/12">
        <div
          className={cn('h-full rounded-full transition-all duration-300', palette.accentBg)}
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}

export function ListCard({
  list,
  index,
  total,
  compact = false,
  onOpen,
  onEdit,
  onDelete,
  onMove,
}: ListCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const palette = LIST_COLOR_PALETTE[list.color];

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: Math.min(index * 0.04, 0.25) }}
      whileHover={{ y: -4 }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={cn(
        'group relative flex flex-col justify-between overflow-hidden rounded-3xl border shadow-xs transition-shadow hover:shadow-xl',
        palette.cardBg,
        palette.cardBorder,
        compact ? 'p-4' : 'p-5',
      )}
    >
      <button
        type="button"
        onClick={() => onOpen(list)}
        className="flex flex-1 flex-col text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring cursor-pointer"
      >
        <div
          className={cn(
            'mb-4 flex w-full items-center justify-center rounded-2xl bg-surface/65 p-3 ring-1 ring-black/5 dark:bg-black/20 dark:ring-white/10',
            compact ? 'h-24' : 'h-32',
          )}
        >
          <ListIllustrationArt
            illustration={list.illustration}
            isHovered={isHovered}
            className={compact ? 'size-20' : 'size-28'}
          />
        </div>
        <h2
          className={cn(
            'font-display line-clamp-2 font-extrabold tracking-tight',
            palette.accentText,
            compact ? 'text-lg' : 'text-xl',
          )}
        >
          {list.title}
        </h2>
        <ListCardProgress
          completed={list.completedTasks}
          total={list.totalTasks}
          palette={palette}
        />
      </button>

      <ListCardActions
        list={list}
        index={index}
        total={total}
        palette={palette}
        onEdit={onEdit}
        onDelete={onDelete}
        onMove={onMove}
      />
    </motion.article>
  );
}
