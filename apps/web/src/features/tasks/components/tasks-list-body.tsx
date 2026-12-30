import type { TaskOutput } from '@todolist/contracts';
import { Plus } from 'lucide-react';
import { Reorder } from 'motion/react';

import { Button } from '../../../shared/components/ui/button';
import { ListIllustrationArt } from '../../../shared/illustrations/index';
import { TaskItem } from './task-item';

export interface TasksListBodyProps {
  tasks: TaskOutput[];
  isLoading: boolean;
  hasFilters: boolean;
  onCreateFirst: () => void;
  onClearFilters: () => void;
  onToggle: (taskId: string) => void;
  onEdit: (task: TaskOutput) => void;
  onDelete: (task: TaskOutput) => void;
  onMove: (taskId: string, delta: -1 | 1) => void;
  onReorderLocal: (next: TaskOutput[]) => void;
  onCommitDragOrder: () => void;
}

export function TasksListBody({
  tasks,
  isLoading,
  hasFilters,
  onCreateFirst,
  onClearFilters,
  onToggle,
  onEdit,
  onDelete,
  onMove,
  onReorderLocal,
  onCommitDragOrder,
}: TasksListBodyProps) {
  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((slot) => (
          <div
            key={slot}
            className="h-24 animate-pulse rounded-2xl border border-border bg-muted"
          />
        ))}
      </div>
    );
  }

  if (tasks.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-3xl border border-dashed border-border bg-surface-raised px-6 py-12 text-center">
        <ListIllustrationArt illustration="paper-plane" isHovered className="size-20" />
        <h2 className="mt-4 font-display text-xl font-extrabold text-foreground">
          {hasFilters ? 'Nenhuma tarefa combina com esses filtros' : 'Lista pronta para decolar'}
        </h2>
        <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
          {hasFilters
            ? 'Limpe ou ajuste os filtros acima para ver todas as tarefas.'
            : 'Adicione sua primeira tarefa com prioridade e data para começar.'}
        </p>
        <Button className="mt-5" onClick={hasFilters ? onClearFilters : onCreateFirst}>
          {hasFilters ? (
            <span>Limpar filtros</span>
          ) : (
            <>
              <Plus className="size-4" />
              <span>Adicionar tarefa</span>
            </>
          )}
        </Button>
      </div>
    );
  }

  return (
    <Reorder.Group axis="y" values={tasks} onReorder={onReorderLocal} className="space-y-2.5">
      {tasks.map((task, index) => (
        <TaskItem
          key={task.id}
          task={task}
          index={index}
          total={tasks.length}
          reorderDisabled={hasFilters}
          onToggle={onToggle}
          onEdit={onEdit}
          onDelete={onDelete}
          onMove={onMove}
          onDragFinish={onCommitDragOrder}
        />
      ))}
    </Reorder.Group>
  );
}
