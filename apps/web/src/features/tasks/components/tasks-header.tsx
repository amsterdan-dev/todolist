import type { ListSummaryOutput } from '@todolist/contracts';
import { ArrowLeft, PanelLeft, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { Button } from '../../../shared/components/ui/button';
import { ListIllustrationArt } from '../../../shared/illustrations/index';
import { cn } from '../../../shared/lib/cn';
import { LIST_COLOR_PALETTE } from '../../../shared/lib/list-palette';

export interface TasksHeaderProps {
  list: ListSummaryOutput;
  taskCount: number;
  maxTasks?: number;
  hasOtherLists: boolean;
  onBack: () => void;
  onOpenSwitcher: () => void;
  onCreateTask: () => void;
  onDeleteList: () => void;
}

export function TasksHeader({
  list,
  taskCount,
  maxTasks,
  hasOtherLists,
  onBack,
  onOpenSwitcher,
  onCreateTask,
  onDeleteList,
}: TasksHeaderProps) {
  const [hovered, setHovered] = useState(false);
  const palette = LIST_COLOR_PALETTE[list.color];
  const limitReached = maxTasks !== undefined && taskCount >= maxTasks;

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={cn(
        'flex flex-col gap-5 rounded-3xl border p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6',
        palette.cardBg,
        palette.cardBorder,
      )}
    >
      <div className="flex items-center gap-4">
        <div className="flex size-20 shrink-0 items-center justify-center rounded-2xl bg-surface/75 p-2 shadow-xs dark:bg-black/25">
          <ListIllustrationArt
            illustration={list.illustration}
            isHovered={hovered}
            className="size-16"
          />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={onBack}>
              <ArrowLeft className="size-4" />
              <span>Listas</span>
            </Button>
            {hasOtherLists ? (
              <Button variant="outline" size="sm" onClick={onOpenSwitcher}>
                <PanelLeft className="size-4" />
                <span>Trocar lista</span>
              </Button>
            ) : null}
          </div>
          <h1
            className={cn(
              'mt-2.5 font-display text-2xl font-extrabold sm:text-3xl',
              palette.accentText,
            )}
          >
            {list.title}
          </h1>
          <p className={cn('text-xs font-semibold opacity-85 tabular-nums', palette.accentText)}>
            {list.completedTasks} de {list.totalTasks} tarefas concluídas
            {maxTasks !== undefined ? ` · limite ${maxTasks} na demo` : ''}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 self-end sm:self-center">
        <Button
          variant="outline"
          size="icon"
          aria-label={`Excluir lista ${list.title}`}
          onClick={onDeleteList}
        >
          <Trash2 className="size-4 text-destructive" />
        </Button>
        <Button size="md" disabled={limitReached} onClick={onCreateTask}>
          <Plus className="size-4" />
          <span>Nova tarefa</span>
        </Button>
      </div>
    </div>
  );
}
