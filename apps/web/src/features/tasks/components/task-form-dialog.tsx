import { TASK_PRIORITIES } from '@todolist/contracts';
import type { TaskOutput, TaskPriority } from '@todolist/contracts';
import { useState } from 'react';
import type { FormEvent } from 'react';

import { Button } from '../../../shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '../../../shared/components/ui/dialog/index';
import { Field, FieldError, FieldLabel } from '../../../shared/components/ui/field';
import { Input } from '../../../shared/components/ui/input';
import { Textarea } from '../../../shared/components/ui/textarea';
import { cn } from '../../../shared/lib/cn';
import type { TaskFormSubmitPayload } from '../hooks/use-tasks-workspace';
import { PRIORITY_STYLE } from '../lib/task-visuals';

export interface TaskFormDialogProps {
  open: boolean;
  editingTask: TaskOutput | null;
  isSubmitting: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (payload: TaskFormSubmitPayload) => Promise<void>;
}

function PriorityRadioGroup({
  value,
  onChange,
}: {
  value: TaskPriority;
  onChange: (next: TaskPriority) => void;
}) {
  return (
    <div role="radiogroup" aria-label="Prioridade da tarefa" className="grid grid-cols-3 gap-1.5">
      {TASK_PRIORITIES.map((option) => {
        const style = PRIORITY_STYLE[option];
        const selected = value === option;
        return (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option)}
            className={cn(
              'rounded-xl px-2.5 py-2 text-xs font-bold transition-all cursor-pointer',
              style.className,
              selected ? 'ring-2 ring-foreground' : 'opacity-70 hover:opacity-100',
            )}
          >
            {style.label}
          </button>
        );
      })}
    </div>
  );
}

export function TaskFormDialog(props: TaskFormDialogProps) {
  const { open, editingTask, isSubmitting, onOpenChange, onSubmit } = props;
  const [title, setTitle] = useState(editingTask?.title ?? '');
  const [description, setDescription] = useState(editingTask?.description ?? '');
  const [priority, setPriority] = useState<TaskPriority>(editingTask?.priority ?? 'medium');
  const [dueDate, setDueDate] = useState(editingTask?.dueDate ?? '');
  const [titleError, setTitleError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || trimmed.length > 160) {
      setTitleError('O título da tarefa deve ter entre 1 e 160 caracteres.');
      return;
    }
    setTitleError(null);
    await onSubmit({
      title: trimmed,
      description: description.trim() ? description.trim() : null,
      priority,
      dueDate: dueDate || null,
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[min(94vw,34rem)]">
        <DialogTitle>{editingTask ? 'Editar tarefa' : 'Nova tarefa'}</DialogTitle>
        <DialogDescription>
          Defina prioridade e prazo para bater o olho na lista e saber o que fazer primeiro.
        </DialogDescription>
        <form onSubmit={(event) => void handleSubmit(event)} className="mt-5 space-y-4" noValidate>
          <Field>
            <FieldLabel htmlFor="task-title-input">Título</FieldLabel>
            <Input
              id="task-title-input"
              maxLength={160}
              placeholder="Ex.: Finalizar slides da apresentação"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
            <FieldError message={titleError} />
          </Field>
          <Field>
            <FieldLabel htmlFor="task-desc-input">Descrição (opcional)</FieldLabel>
            <Textarea
              id="task-desc-input"
              maxLength={1000}
              placeholder="Detalhes extras, links ou notas rápidas..."
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel>Prioridade</FieldLabel>
              <PriorityRadioGroup value={priority} onChange={setPriority} />
            </Field>
            <Field>
              <FieldLabel htmlFor="task-due-input">Prazo (opcional)</FieldLabel>
              <Input
                id="task-due-input"
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Salvando...' : editingTask ? 'Salvar tarefa' : 'Adicionar tarefa'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
