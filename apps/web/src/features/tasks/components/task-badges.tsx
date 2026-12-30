import type { TaskOutput } from '@todolist/contracts';
import {
  AlertTriangle,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Circle,
  Flag,
  Flame,
} from 'lucide-react';

import { cn } from '../../../shared/lib/cn';
import { classifyDueDate, formatCivilDatePtBr } from '../lib/task-helpers';
import { DUE_DATE_STYLE, PRIORITY_STYLE, STATUS_STYLE } from '../lib/task-visuals';

export function TaskBadges({ task }: { task: TaskOutput }) {
  const statusInfo = STATUS_STYLE[task.status];
  const priorityInfo = PRIORITY_STYLE[task.priority];
  const dueState = task.dueDate ? classifyDueDate(task.dueDate, task.status) : null;
  const dueInfo = dueState ? DUE_DATE_STYLE[dueState] : null;

  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">
      <span
        className={cn(
          'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold',
          statusInfo.className,
        )}
      >
        {task.status === 'completed' ? (
          <CheckCircle2 className="size-3.5" />
        ) : (
          <Circle className="size-3.5" />
        )}
        <span>{statusInfo.label}</span>
      </span>

      <span
        className={cn(
          'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold',
          priorityInfo.className,
        )}
      >
        {task.priority === 'high' ? <Flame className="size-3.5" /> : <Flag className="size-3.5" />}
        <span>{priorityInfo.label}</span>
      </span>

      {task.dueDate && dueState && dueInfo ? (
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums',
            dueInfo.className,
          )}
        >
          {dueState === 'overdue' ? (
            <AlertTriangle className="size-3.5" />
          ) : dueState === 'today' ? (
            <CalendarClock className="size-3.5" />
          ) : (
            <Calendar className="size-3.5" />
          )}
          <span>
            {dueInfo.prefix}
            {formatCivilDatePtBr(task.dueDate)}
          </span>
        </span>
      ) : null}
    </div>
  );
}
