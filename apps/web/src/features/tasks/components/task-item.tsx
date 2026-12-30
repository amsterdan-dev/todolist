import type { TaskOutput } from '@todolist/contracts';
import { ArrowDown, ArrowUp, Check, GripVertical, Pencil, Trash2 } from 'lucide-react';
import { motion, Reorder, useDragControls } from 'motion/react';

import { cn } from '../../../shared/lib/cn';
import { TaskBadges } from './task-badges';

export interface TaskItemProps {
  task: TaskOutput;
  index: number;
  total: number;
  reorderDisabled: boolean;
  onToggle: (taskId: string) => void;
  onEdit: (task: TaskOutput) => void;
  onDelete: (task: TaskOutput) => void;
  onMove: (taskId: string, delta: -1 | 1) => void;
  onDragFinish: () => void;
}

function TaskActionButtons({
  task,
  index,
  total,
  reorderDisabled,
  onEdit,
  onDelete,
  onMove,
}: Omit<TaskItemProps, 'onToggle' | 'onDragFinish'>) {
  const btn =
    'inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30 cursor-pointer';
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      {!reorderDisabled ? (
        <>
          <button
            type="button"
            disabled={index === 0}
            onClick={() => onMove(task.id, -1)}
            aria-label={`Mover tarefa ${task.title} para cima`}
            className={btn}
          >
            <ArrowUp className="size-4" />
          </button>
          <button
            type="button"
            disabled={index === total - 1}
            onClick={() => onMove(task.id, 1)}
            aria-label={`Mover tarefa ${task.title} para baixo`}
            className={btn}
          >
            <ArrowDown className="size-4" />
          </button>
        </>
      ) : null}
      <button
        type="button"
        onClick={() => onEdit(task)}
        aria-label={`Editar tarefa ${task.title}`}
        className={btn}
      >
        <Pencil className="size-4" />
      </button>
      <button
        type="button"
        onClick={() => onDelete(task)}
        aria-label={`Excluir tarefa ${task.title}`}
        className={cn(btn, 'hover:bg-destructive/15 hover:text-destructive')}
      >
        <Trash2 className="size-4" />
      </button>
    </div>
  );
}

export function TaskItem(props: TaskItemProps) {
  const { task, reorderDisabled, onToggle, onDragFinish } = props;
  const dragControls = useDragControls();
  const isCompleted = task.status === 'completed';

  return (
    <Reorder.Item
      value={task}
      dragListener={false}
      dragControls={dragControls}
      onDragEnd={onDragFinish}
      className={cn(
        'flex items-start gap-3 rounded-2xl border border-border bg-surface p-4 shadow-xs transition-shadow hover:shadow-md',
        isCompleted && 'opacity-80',
      )}
    >
      {!reorderDisabled ? (
        <button
          type="button"
          aria-label={`Arrastar tarefa ${task.title}`}
          onPointerDown={(event) => dragControls.start(event)}
          style={{ touchAction: 'none' }}
          className="mt-0.5 inline-flex size-8 shrink-0 cursor-grab items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground active:cursor-grabbing"
        >
          <GripVertical className="size-4" />
        </button>
      ) : null}

      <motion.button
        type="button"
        whileTap={{ scale: 0.9 }}
        onClick={() => onToggle(task.id)}
        aria-label={isCompleted ? `Reabrir tarefa ${task.title}` : `Concluir tarefa ${task.title}`}
        aria-pressed={isCompleted}
        className={cn(
          'mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg border-2 transition-colors cursor-pointer',
          isCompleted
            ? 'border-status-done-fg bg-status-done-fg text-white'
            : 'border-border bg-surface hover:border-primary',
        )}
      >
        {isCompleted ? <Check className="size-3.5 stroke-[3]" /> : null}
      </motion.button>

      <div className="min-w-0 flex-1">
        <p
          className={cn(
            'text-base font-semibold text-foreground break-words',
            isCompleted && 'text-muted-foreground line-through',
          )}
        >
          {task.title}
        </p>
        {task.description ? (
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{task.description}</p>
        ) : null}
        <TaskBadges task={task} />
      </div>

      <TaskActionButtons {...props} />
    </Reorder.Item>
  );
}
