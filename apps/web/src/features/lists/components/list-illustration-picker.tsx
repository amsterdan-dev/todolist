import { LIST_ILLUSTRATIONS } from '@todolist/contracts';
import type { ListIllustration } from '@todolist/contracts';
import { useState } from 'react';

import { ILLUSTRATION_REGISTRY, ListIllustrationArt } from '../../../shared/illustrations/index';
import { cn } from '../../../shared/lib/cn';

export interface ListIllustrationPickerProps {
  value: ListIllustration;
  onChange: (illustration: ListIllustration) => void;
}

function IllustrationOption({
  id,
  isSelected,
  onSelect,
}: {
  id: ListIllustration;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const [isHovered, setIsHovered] = useState(false);
  const meta = ILLUSTRATION_REGISTRY[id];

  return (
    <button
      type="button"
      role="radio"
      aria-checked={isSelected}
      aria-label={meta.label}
      onClick={onSelect}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={cn(
        'flex flex-col items-center gap-1 rounded-xl border p-2 transition-all cursor-pointer',
        isSelected
          ? 'border-primary bg-primary/10 ring-2 ring-primary/30'
          : 'border-border bg-surface hover:border-foreground/30 hover:bg-muted/60',
      )}
    >
      <ListIllustrationArt
        illustration={id}
        isHovered={isHovered || isSelected}
        className="size-11"
      />
      <span className="w-full truncate text-center text-[11px] font-semibold text-foreground">
        {meta.label}
      </span>
    </button>
  );
}

export function ListIllustrationPicker({ value, onChange }: ListIllustrationPickerProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Ilustração da lista"
      className="grid max-h-52 grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-5"
    >
      {LIST_ILLUSTRATIONS.map((id) => (
        <IllustrationOption
          key={id}
          id={id}
          isSelected={value === id}
          onSelect={() => onChange(id)}
        />
      ))}
    </div>
  );
}
