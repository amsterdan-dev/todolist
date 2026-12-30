import { createListInputSchema } from '@todolist/contracts';
import type { ListColor, ListIllustration, ListSummaryOutput } from '@todolist/contracts';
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
import { ListColorPicker } from './list-color-picker';
import { ListIllustrationPicker } from './list-illustration-picker';

export interface ListFormSubmitPayload {
  title: string;
  color: ListColor;
  illustration: ListIllustration;
}

export interface ListFormDialogProps {
  open: boolean;
  editingList: ListSummaryOutput | null;
  isSubmitting: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (payload: ListFormSubmitPayload) => Promise<void>;
}

export function ListFormDialog({
  open,
  editingList,
  isSubmitting,
  onOpenChange,
  onSubmit,
}: ListFormDialogProps) {
  const [title, setTitle] = useState(editingList?.title ?? '');
  const [color, setColor] = useState<ListColor>(editingList?.color ?? 'rose');
  const [illustration, setIllustration] = useState<ListIllustration>(
    editingList?.illustration ?? 'rocket',
  );
  const [titleError, setTitleError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = createListInputSchema.safeParse({ title, color, illustration });
    if (!parsed.success) {
      setTitleError('O título da lista deve ter entre 1 e 80 caracteres.');
      return;
    }
    setTitleError(null);
    await onSubmit({
      title: parsed.data.title,
      color: parsed.data.color,
      illustration: parsed.data.illustration,
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[min(94vw,38rem)]">
        <DialogTitle>{editingList ? 'Editar lista' : 'Nova lista'}</DialogTitle>
        <DialogDescription>
          Personalize o nome, a paleta de cor e a ilustração 2D que representa esta lista.
        </DialogDescription>

        <form onSubmit={(event) => void handleSubmit(event)} className="mt-5 space-y-5" noValidate>
          <Field>
            <FieldLabel htmlFor="list-title-input">Nome da lista</FieldLabel>
            <Input
              id="list-title-input"
              maxLength={80}
              placeholder="Ex.: Projeto da Semana, Estudos, Viagem..."
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
            <FieldError message={titleError} />
          </Field>

          <Field>
            <FieldLabel>Paleta da lista</FieldLabel>
            <ListColorPicker value={color} onChange={setColor} />
          </Field>

          <Field>
            <FieldLabel>Ilustração 2D (15 opções)</FieldLabel>
            <ListIllustrationPicker value={illustration} onChange={setIllustration} />
          </Field>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Salvando...' : editingList ? 'Salvar alterações' : 'Criar lista'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
