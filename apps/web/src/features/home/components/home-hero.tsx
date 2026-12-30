import type { ListIllustration } from '@todolist/contracts';
import { Link } from '@tanstack/react-router';
import { ArrowDown, ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';

import { buttonVariants } from '../../../shared/components/ui/button';
import { ListIllustrationArt } from '../../../shared/illustrations/index';

interface HeroCard {
  id: ListIllustration;
  label: string;
  surface: string;
  ink: string;
}

const HERO_GALLERY: HeroCard[] = [
  {
    id: 'rocket',
    label: 'Lançamentos',
    surface: 'bg-[#ffe6ec] border-[#ffb8ca] dark:bg-[#3d1422] dark:border-[#70223d]',
    ink: 'text-[#881337] dark:text-[#fecdd3]',
  },
  {
    id: 'sunburst',
    label: 'Rotina',
    surface: 'bg-[#fff4d4] border-[#fbd67b] dark:bg-[#38270a] dark:border-[#694810]',
    ink: 'text-[#7c3f00] dark:text-[#fde68a]',
  },
  {
    id: 'botanical',
    label: 'Estudos',
    surface: 'bg-[#e2f9f0] border-[#a6ebcf] dark:bg-[#0e3026] dark:border-[#1c5947]',
    ink: 'text-[#065f46] dark:text-[#a7f3d0]',
  },
  {
    id: 'palette',
    label: 'Design',
    surface: 'bg-[#efe8ff] border-[#cbb7ff] dark:bg-[#261647] dark:border-[#4b2d87]',
    ink: 'text-[#4c1d95] dark:text-[#ddd6fe]',
  },
  {
    id: 'wave',
    label: 'Viagens',
    surface: 'bg-[#e7f0ff] border-[#b9d4ff] dark:bg-[#142342] dark:border-[#24437a]',
    ink: 'text-[#153a8a] dark:text-[#bfdbfe]',
  },
  {
    id: 'coffee',
    label: 'Foco diário',
    surface: 'bg-[#f1eff7] border-[#d6d1e6] dark:bg-[#231f33] dark:border-[#3e3759]',
    ink: 'text-[#28223d] dark:text-[#e5e0f5]',
  },
];

function HeroArtTile({ item, index }: { item: HeroCard; index: number }) {
  const [hovered, setHovered] = useState(false);

  return (
    <motion.div
      initial={{ opacity: 0, y: 18, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.42, delay: index * 0.06, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -6, rotate: index % 2 === 0 ? -1.5 : 1.5 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`flex flex-col items-center gap-2 rounded-3xl border p-4 shadow-sm transition-shadow hover:shadow-lg ${item.surface}`}
    >
      <ListIllustrationArt
        illustration={item.id}
        isHovered={hovered}
        className="size-20 sm:size-24"
      />
      <span className={`font-display text-sm font-bold ${item.ink}`}>{item.label}</span>
    </motion.div>
  );
}

export function HomeHero() {
  return (
    <section className="mx-auto max-w-6xl px-4 pt-12 pb-16 sm:px-6 lg:pt-20 lg:pb-24">
      <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr]">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-6"
        >
          <h1 className="font-display text-4xl leading-[1.06] font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
            Listas cheias de cor, arte 2D e foco de verdade.
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Transforme tarefas soltas em listas vibrantes com 15 ilustrações SVG animadas,
            prioridades fáceis de bater o olho e reordenação suave por arraste ou teclado.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link to="/lists" className={buttonVariants({ variant: 'primary', size: 'lg' })}>
              <span>Abrir minhas listas</span>
              <ArrowRight className="size-4" />
            </Link>
            <a href="#demo" className={buttonVariants({ variant: 'outline', size: 'lg' })}>
              <span>Explorar demonstração</span>
              <ArrowDown className="size-4" />
            </a>
          </div>
        </motion.div>

        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
          {HERO_GALLERY.map((item, index) => (
            <HeroArtTile key={item.id} item={item} index={index} />
          ))}
        </div>
      </div>
    </section>
  );
}
