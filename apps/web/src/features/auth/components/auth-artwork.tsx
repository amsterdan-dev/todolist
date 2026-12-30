import type { ListIllustration } from '@todolist/contracts';
import { motion } from 'motion/react';
import { useState } from 'react';

import { ListIllustrationArt } from '../../../shared/illustrations/index';

interface ShowcaseCard {
  illustration: ListIllustration;
  title: string;
  count: string;
  bgClass: string;
  borderClass: string;
  inkClass: string;
}

const SHOWCASE_CARDS: ShowcaseCard[] = [
  {
    illustration: 'rocket',
    title: 'Lançamento v1',
    count: '4 de 6 feitas',
    bgClass: 'bg-[#ffe6ec] dark:bg-[#3d1422]',
    borderClass: 'border-[#ffb8ca] dark:border-[#70223d]',
    inkClass: 'text-[#881337] dark:text-[#fecdd3]',
  },
  {
    illustration: 'sunburst',
    title: 'Rotina Criativa',
    count: '3 de 5 feitas',
    bgClass: 'bg-[#fff4d4] dark:bg-[#38270a]',
    borderClass: 'border-[#fbd67b] dark:border-[#694810]',
    inkClass: 'text-[#7c3f00] dark:text-[#fde68a]',
  },
  {
    illustration: 'botanical',
    title: 'Estudos TypeScript',
    count: '7 de 8 feitas',
    bgClass: 'bg-[#e2f9f0] dark:bg-[#0e3026]',
    borderClass: 'border-[#a6ebcf] dark:border-[#1c5947]',
    inkClass: 'text-[#065f46] dark:text-[#a7f3d0]',
  },
  {
    illustration: 'palette',
    title: 'Ideias & Design',
    count: '2 de 4 feitas',
    bgClass: 'bg-[#efe8ff] dark:bg-[#261647]',
    borderClass: 'border-[#cbb7ff] dark:border-[#4b2d87]',
    inkClass: 'text-[#4c1d95] dark:text-[#ddd6fe]',
  },
];

function ShowcaseTile({ card, index }: { card: ShowcaseCard; index: number }) {
  const [hovered, setHovered] = useState(false);

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.08, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -4 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`flex flex-col gap-3 rounded-2xl border p-4 shadow-sm transition-shadow hover:shadow-md ${card.bgClass} ${card.borderClass}`}
    >
      <div className="flex h-24 items-center justify-center">
        <ListIllustrationArt
          illustration={card.illustration}
          isHovered={hovered}
          className="size-24"
        />
      </div>
      <div>
        <p className={`font-display text-base font-bold ${card.inkClass}`}>{card.title}</p>
        <p className={`text-xs font-medium opacity-80 ${card.inkClass}`}>{card.count}</p>
      </div>
    </motion.div>
  );
}

export function AuthArtwork() {
  return (
    <aside className="relative hidden flex-col justify-between overflow-hidden rounded-3xl border border-border bg-surface-raised p-8 lg:flex">
      <div className="space-y-3">
        <h2 className="font-display text-3xl leading-tight font-extrabold text-foreground">
          Suas listas com cor, ritmo e foco real.
        </h2>
        <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
          Escolha uma das 15 ilustrações 2D animadas para cada lista, organize tarefas por
          prioridade e prazo e reordene tudo em segundos.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-2 gap-4">
        {SHOWCASE_CARDS.map((card, index) => (
          <ShowcaseTile key={card.illustration} card={card} index={index} />
        ))}
      </div>
    </aside>
  );
}
