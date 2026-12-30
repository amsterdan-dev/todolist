import { Plus } from 'lucide-react';
import { motion } from 'motion/react';

import { Button } from '../../../shared/components/ui/button';
import { ListIllustrationArt } from '../../../shared/illustrations/index';

export interface ListsEmptyStateProps {
  onCreateFirst: () => void;
}

export function ListsEmptyState({ onCreateFirst }: ListsEmptyStateProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-surface-raised px-6 py-14 text-center"
    >
      <div className="flex items-center gap-3">
        <ListIllustrationArt illustration="rocket" isHovered className="size-24" />
        <ListIllustrationArt illustration="stars" isHovered className="size-20" />
      </div>
      <h2 className="mt-5 font-display text-2xl font-extrabold text-foreground">
        Crie sua primeira lista colorida
      </h2>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        Cada lista ganha uma paleta própria e uma das 15 ilustrações 2D animadas para você bater o
        olho e encontrar tudo em segundos.
      </p>
      <Button size="lg" className="mt-6" onClick={onCreateFirst}>
        <Plus className="size-4" />
        <span>Criar primeira lista</span>
      </Button>
    </motion.div>
  );
}
