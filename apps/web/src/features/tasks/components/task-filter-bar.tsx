import type { TaskPriority, TaskStatus } from '@todolist/contracts';
import { FilterX, Info } from 'lucide-react';

import { Button } from '../../../shared/components/ui/button';
import { cn } from '../../../shared/lib/cn';
import { hasActiveFilters } from '../lib/task-helpers';
import type { TaskFilters } from '../lib/task-helpers';

export interface TaskFilterBarProps {
  filters: TaskFilters;
  onChange: (next: TaskFilters) => void;
}

const STATUS_OPTIONS: Array<{ value?: TaskStatus; label: string }> = [
  { value: undefined, label: 'Todos' },
  { value: 'pending', label: 'Pendentes' },
  { value: 'completed', label: 'Concluídas' },
];

const PRIORITY_OPTIONS: Array<{ value?: TaskPriority; label: string }> = [
  { value: undefined, label: 'Todas prioridades' },
  { value: 'high', label: 'Alta' },
  { value: 'medium', label: 'Média' },
  { value: 'low', label: 'Baixa' },
];

function FilterChip({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'rounded-full border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer',
        active
          ? 'border-foreground bg-foreground text-background shadow-xs'
          : 'border-border bg-surface text-muted-foreground hover:border-foreground/40 hover:text-foreground',
      )}
    >
      {label}
    </button>
  );
}

export function TaskFilterBar({ filters, onChange }: TaskFilterBarProps) {
  const filtered = hasActiveFilters(filters);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_OPTIONS.map((opt) => (
            <FilterChip
              key={opt.label}
              active={filters.status === opt.value}
              label={opt.label}
              onClick={() => onChange({ ...filters, status: opt.value })}
            />
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {PRIORITY_OPTIONS.map((opt) => (
            <FilterChip
              key={opt.label}
              active={filters.priority === opt.value}
              label={opt.label}
              onClick={() => onChange({ ...filters, priority: opt.value })}
            />
          ))}
        </div>
      </div>

      {filtered ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent/60 bg-accent/20 px-4 py-2.5 text-sm text-foreground"
        >
          <span className="inline-flex items-center gap-2 font-medium">
            <Info className="size-4 shrink-0" />
            <span>Limpe os filtros ativos para reordenar suas tarefas.</span>
          </span>
          <Button variant="outline" size="sm" onClick={() => onChange({})}>
            <FilterX className="size-4" />
            <span>Limpar filtros</span>
          </Button>
        </div>
      ) : null}
    </div>
  );
}
