import type { TaskPriority, TaskStatus } from '@todolist/contracts';

import type { DueDateState } from './task-helpers';

export const PRIORITY_STYLE: Record<TaskPriority, { label: string; className: string }> = {
  low: {
    label: 'Baixa',
    className: 'bg-priority-low-bg text-priority-low-fg',
  },
  medium: {
    label: 'Média',
    className: 'bg-priority-medium-bg text-priority-medium-fg',
  },
  high: {
    label: 'Alta',
    className: 'bg-priority-high-bg text-priority-high-fg',
  },
};

export const STATUS_STYLE: Record<TaskStatus, { label: string; className: string }> = {
  pending: {
    label: 'Pendente',
    className: 'bg-status-pending-bg text-status-pending-fg',
  },
  completed: {
    label: 'Concluída',
    className: 'bg-status-done-bg text-status-done-fg',
  },
};

export const DUE_DATE_STYLE: Record<DueDateState, { prefix: string; className: string }> = {
  overdue: {
    prefix: 'Atrasada · ',
    className: 'bg-due-overdue-bg text-due-overdue-fg',
  },
  today: {
    prefix: 'Hoje · ',
    className: 'bg-due-today-bg text-due-today-fg',
  },
  upcoming: {
    prefix: '',
    className: 'bg-due-upcoming-bg text-due-upcoming-fg',
  },
};
