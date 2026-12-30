import type { ListSummaryOutput } from '@todolist/contracts';
import { Trash2 } from 'lucide-react';

import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '../../../shared/components/ui/alert-dialog/index';
import { Button } from '../../../shared/components/ui/button';

export interface DeleteListDialogProps {
  list: ListSummaryOutput | null;
  isDeleting: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (listId: string) => Promise<void>;
}

export function DeleteListDialog({
  list,
  isDeleting,
  onOpenChange,
  onConfirm,
}: DeleteListDialogProps) {
  const totalTasks = list?.totalTasks ?? 0;
  const cascadeCopy =
    totalTasks === 0
      ? 'Esta lista não possui tarefas e será removida permanentemente.'
      : totalTasks === 1
        ? 'Esta ação removerá permanentemente a lista e a 1 tarefa dentro dela.'
        : `Esta ação removerá permanentemente a lista e todas as ${totalTasks} tarefas dentro dela.`;

  return (
    <AlertDialog open={list !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogTitle>Excluir “{list?.title}”?</AlertDialogTitle>
        <AlertDialogDescription>{cascadeCopy}</AlertDialogDescription>

        <div className="mt-6 flex justify-end gap-2.5">
          <AlertDialogClose
            className="inline-flex h-10 items-center justify-center rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-foreground hover:bg-muted cursor-pointer"
            disabled={isDeleting}
          >
            Cancelar
          </AlertDialogClose>
          <Button
            variant="destructive"
            disabled={isDeleting || !list}
            onClick={() => {
              if (list) {
                void onConfirm(list.id);
              }
            }}
          >
            <Trash2 className="size-4" />
            <span>{isDeleting ? 'Excluindo...' : 'Excluir lista'}</span>
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
