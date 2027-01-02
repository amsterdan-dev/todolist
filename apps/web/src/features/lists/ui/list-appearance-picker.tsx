import { useState } from 'react';
import { ILLUSTRATION_LABELS, ListIllustration } from '@/shared/illustrations';
import {
  ILLUSTRATION_KEYS,
  PALETTE_COLORS,
  type IllustrationKey,
  type PaletteColor,
} from '@/shared/kernel';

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

export interface ColorSwatchPickerProps {
  readonly value: PaletteColor;
  readonly onChange: (next: PaletteColor) => void;
}

export function ColorSwatchPicker({ value, onChange }: ColorSwatchPickerProps) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-semibold text-[var(--ink)]">Cor</legend>
      <div role="radiogroup" aria-label="Cor da lista" className="flex flex-wrap gap-2.5">
        {PALETTE_COLORS.map((swatch) => (
          <button
            key={swatch}
            type="button"
            role="radio"
            aria-checked={value === swatch}
            aria-label={COLOR_LABELS[swatch]}
            onClick={() => onChange(swatch)}
            className={`size-8 cursor-pointer rounded-full transition-transform hover:scale-110 ${COLOR_SWATCH[swatch]} ${
              value === swatch
                ? 'ring-2 ring-[var(--ink)] ring-offset-2 ring-offset-[var(--surface)]'
                : ''
            }`}
          />
        ))}
      </div>
    </fieldset>
  );
}

export interface IllustrationPickerProps {
  readonly value: IllustrationKey;
  readonly onChange: (next: IllustrationKey) => void;
}

export function IllustrationPicker({ value, onChange }: IllustrationPickerProps) {
  const [hoveredKey, setHoveredKey] = useState<IllustrationKey | null>(null);

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-semibold text-[var(--ink)]">Ilustração 2D</legend>
      <div
        role="radiogroup"
        aria-label="Ilustração da lista"
        className="grid max-h-48 grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-5"
      >
        {ILLUSTRATION_KEYS.map((key) => {
          const selected = value === key;
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={ILLUSTRATION_LABELS[key]}
              onClick={() => onChange(key)}
              onMouseEnter={() => setHoveredKey(key)}
              onMouseLeave={() => setHoveredKey(null)}
              className={`group flex cursor-pointer flex-col overflow-hidden rounded-xl border text-left transition-all ${
                selected
                  ? 'border-[var(--brand)] ring-2 ring-[var(--brand)]'
                  : 'border-[var(--border)] hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="aspect-[3/2] w-full overflow-hidden">
                <ListIllustration
                  illustration={key}
                  hovered={hoveredKey === key || selected}
                  className="size-full"
                />
              </div>
              <span className="truncate bg-[var(--surface)] px-1.5 py-1 text-[10px] font-semibold text-[var(--ink)]">
                {ILLUSTRATION_LABELS[key]}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
