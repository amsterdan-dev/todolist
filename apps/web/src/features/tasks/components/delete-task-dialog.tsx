import type { ListSummaryOutput, TaskOutput } from '@todolist/contracts';
import { Trash2 } from 'lucide-react';

import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '../../../shared/components/ui/alert-dialog/index';
import { Button } from '../../../shared/components/ui/button';

export interface DeleteTaskDialogProps {
  task: TaskOutput | null;
  isDeleting: boolean;
  onClose: () => void;
  onConfirm: (taskId: string) => Promise<void>;
}

export function DeleteTaskDialog({ task, isDeleting, onClose, onConfirm }: DeleteTaskDialogProps) {
  return (
    <AlertDialog open={task !== null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogTitle>Excluir tarefa?</AlertDialogTitle>
        <AlertDialogDescription>
          “{task?.title}” será removida permanentemente desta lista.
        </AlertDialogDescription>
        <div className="mt-6 flex justify-end gap-2.5">
          <AlertDialogClose
            className="inline-flex h-10 items-center justify-center rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-foreground hover:bg-muted cursor-pointer"
            disabled={isDeleting}
          >
            Cancelar
          </AlertDialogClose>
          <Button
            variant="destructive"
            disabled={isDeleting || !task}
            onClick={() => task && void onConfirm(task.id)}
          >
            <Trash2 className="size-4" />
            <span>{isDeleting ? 'Excluindo...' : 'Excluir tarefa'}</span>
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export interface DeleteActiveListDialogProps {
  open: boolean;
  list: ListSummaryOutput | null;
  isDeleting: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function DeleteActiveListDialog({
  open,
  list,
  isDeleting,
  onClose,
  onConfirm,
}: DeleteActiveListDialogProps) {
  const count = list?.totalTasks ?? 0;
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onClose()}>
      <AlertDialogContent>
        <AlertDialogTitle>Excluir lista “{list?.title}”?</AlertDialogTitle>
        <AlertDialogDescription>
          {count > 0
            ? `Esta ação excluirá a lista e todas as ${count} tarefas dentro dela.`
            : 'Esta lista vazia será removida permanentemente.'}
        </AlertDialogDescription>
        <div className="mt-6 flex justify-end gap-2.5">
          <AlertDialogClose
            className="inline-flex h-10 items-center justify-center rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-foreground hover:bg-muted cursor-pointer"
            disabled={isDeleting}
          >
            Cancelar
          </AlertDialogClose>
          <Button variant="destructive" disabled={isDeleting} onClick={() => void onConfirm()}>
            <Trash2 className="size-4" />
            <span>{isDeleting ? 'Excluindo...' : 'Excluir lista'}</span>
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
