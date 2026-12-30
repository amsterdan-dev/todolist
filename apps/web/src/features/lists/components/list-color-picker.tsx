import { LIST_COLORS } from '@todolist/contracts';
import type { ListColor } from '@todolist/contracts';
import { Check } from 'lucide-react';

import { cn } from '../../../shared/lib/cn';
import { LIST_COLOR_PALETTE } from '../../../shared/lib/list-palette';

export interface ListColorPickerProps {
  value: ListColor;
  onChange: (color: ListColor) => void;
}

export function ListColorPicker({ value, onChange }: ListColorPickerProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Cor da lista"
      className="grid grid-cols-3 gap-2 sm:grid-cols-6"
    >
      {LIST_COLORS.map((color) => {
        const style = LIST_COLOR_PALETTE[color];
        const isSelected = value === color;
        return (
          <button
            key={color}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() => onChange(color)}
            className={cn(
              'flex flex-col items-center gap-1.5 rounded-xl border p-2 text-xs font-semibold transition-all cursor-pointer',
              style.cardBg,
              isSelected
                ? 'border-foreground ring-2 ring-foreground/25 scale-[1.03]'
                : `${style.cardBorder} hover:scale-[1.02]`,
            )}
          >
            <span
              className={cn(
                'flex size-6 items-center justify-center rounded-full text-white shadow-xs',
                style.swatchBg,
              )}
            >
              {isSelected ? <Check className="size-3.5 stroke-[3]" /> : null}
            </span>
            <span className={cn('truncate text-[11px]', style.accentText)}>
              {style.label.split(' ')[0]}
            </span>
          </button>
        );
      })}
    </div>
  );
}
