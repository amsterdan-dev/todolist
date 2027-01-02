import { useState, type FormEvent } from 'react';
import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogDescription,
  DialogPopup,
  DialogPortal,
  DialogTitle,
} from '@/shared/components/ui/dialog';
import { Field, FieldControl, FieldLabel } from '@/shared/components/ui/field';
import {
  DEFAULT_ILLUSTRATION_KEY,
  DEFAULT_PALETTE_COLOR,
  PALETTE_COLORS,
  type IllustrationKey,
  type PaletteColor,
} from '@/shared/kernel';
import { validateListTitle } from '../domain/list-policy';

const COLOR_LABELS: Readonly<Record<PaletteColor, string>> = {
  slate: 'Ardósia',
  blue: 'Azul',
  emerald: 'Esmeralda',
  amber: 'Âmbar',
  rose: 'Rosa',
  violet: 'Violeta',
};

const COLOR_SWATCH: Readonly<Record<PaletteColor, string>> = {
  slate: 'bg-slate-600',
  blue: 'bg-blue-600',
  emerald: 'bg-emerald-600',
  amber: 'bg-amber-500',
  rose: 'bg-rose-600',
  violet: 'bg-violet-600',
};

export interface ListFormValues {
  readonly title: string;
  readonly color: PaletteColor;
  readonly illustration: IllustrationKey;
}

export interface ListFormDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly mode: 'create' | 'edit';
  readonly initialValues?: Partial<ListFormValues>;
  readonly isSubmitting: boolean;
  readonly errorMessage: string | null;
  readonly onSubmit: (values: ListFormValues) => Promise<void>;
}

function ColorSwatchPicker({
  value,
  onChange,
}: {
  readonly value: PaletteColor;
  readonly onChange: (next: PaletteColor) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium text-slate-800 dark:text-slate-200">Cor</legend>
      <div role="radiogroup" aria-label="Cor da lista" className="flex flex-wrap gap-2">
        {PALETTE_COLORS.map((swatch) => (
          <button
            key={swatch}
            type="button"
            role="radio"
            aria-checked={value === swatch}
            aria-label={COLOR_LABELS[swatch]}
            onClick={() => onChange(swatch)}
            className={`size-8 cursor-pointer rounded-full ${COLOR_SWATCH[swatch]} ${
              value === swatch ? 'ring-2 ring-slate-950 ring-offset-2 dark:ring-white' : ''
            }`}
          />
        ))}
      </div>
    </fieldset>
  );
}

export function ListFormDialog({
  open,
  onOpenChange,
  mode,
  initialValues,
  isSubmitting,
  errorMessage,
  onSubmit,
}: ListFormDialogProps) {
  const [title, setTitle] = useState(initialValues?.title ?? '');
  const [color, setColor] = useState<PaletteColor>(initialValues?.color ?? DEFAULT_PALETTE_COLOR);
  const [localError, setLocalError] = useState<string | null>(null);
  const illustration = initialValues?.illustration ?? DEFAULT_ILLUSTRATION_KEY;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validTitle = validateListTitle(title);
    if (validTitle === null) {
      setLocalError('O título da lista deve ter entre 1 e 80 caracteres.');
      return;
    }
    setLocalError(null);
    await onSubmit({ title: validTitle, color, illustration });
  }

  const shownError = localError ?? errorMessage;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogBackdrop />
        <DialogPopup>
          <DialogTitle>{mode === 'create' ? 'Nova lista' : 'Editar lista'}</DialogTitle>
          <DialogDescription>
            Escolha um título claro e uma cor vibrante para identificar sua lista.
          </DialogDescription>
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="mt-4 flex flex-col gap-4"
            noValidate
          >
            {shownError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-900 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-100"
              >
                {shownError}
              </div>
            )}
            <Field name="title">
              <FieldLabel htmlFor="list-title-input">Título</FieldLabel>
              <FieldControl
                id="list-title-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Projeto da semana"
                maxLength={80}
              />
            </Field>
            <ColorSwatchPicker value={color} onChange={setColor} />
            <div className="mt-2 flex justify-end gap-2">
              <DialogClose render={<Button type="button" variant="secondary" />}>
                Cancelar
              </DialogClose>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Salvando...' : mode === 'create' ? 'Criar lista' : 'Salvar'}
              </Button>
            </div>
          </form>
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  );
}
