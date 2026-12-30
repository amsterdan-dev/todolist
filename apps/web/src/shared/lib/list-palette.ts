import type { ListColor } from '@todolist/contracts';

export interface ListPaletteStyle {
  label: string;
  cardBg: string;
  cardBorder: string;
  accentBg: string;
  accentText: string;
  coverBg: string;
  swatchBg: string;
}

export const LIST_COLOR_PALETTE: Record<ListColor, ListPaletteStyle> = {
  slate: {
    label: 'Grafite',
    cardBg: 'bg-[#f1eff7] dark:bg-[#231f33]',
    cardBorder: 'border-[#d6d1e6] dark:border-[#3e3759]',
    accentBg: 'bg-[#3d3556] dark:bg-[#c8bfe6]',
    accentText: 'text-[#28223d] dark:text-[#e5e0f5]',
    coverBg: '#3d3556',
    swatchBg: 'bg-[#3d3556]',
  },
  blue: {
    label: 'Azul Cobalto',
    cardBg: 'bg-[#e7f0ff] dark:bg-[#142342]',
    cardBorder: 'border-[#b9d4ff] dark:border-[#24437a]',
    accentBg: 'bg-[#2563eb] dark:bg-[#60a5fa]',
    accentText: 'text-[#153a8a] dark:text-[#bfdbfe]',
    coverBg: '#2563eb',
    swatchBg: 'bg-[#2563eb]',
  },
  emerald: {
    label: 'Esmeralda',
    cardBg: 'bg-[#e2f9f0] dark:bg-[#0e3026]',
    cardBorder: 'border-[#a6ebcf] dark:border-[#1c5947]',
    accentBg: 'bg-[#059669] dark:bg-[#34d399]',
    accentText: 'text-[#065f46] dark:text-[#a7f3d0]',
    coverBg: '#059669',
    swatchBg: 'bg-[#059669]',
  },
  amber: {
    label: 'Âmbar Solar',
    cardBg: 'bg-[#fff4d4] dark:bg-[#38270a]',
    cardBorder: 'border-[#fbd67b] dark:border-[#694810]',
    accentBg: 'bg-[#d97706] dark:bg-[#fbbf24]',
    accentText: 'text-[#7c3f00] dark:text-[#fde68a]',
    coverBg: '#d97706',
    swatchBg: 'bg-[#d97706]',
  },
  rose: {
    label: 'Rosa Coral',
    cardBg: 'bg-[#ffe6ec] dark:bg-[#3d1422]',
    cardBorder: 'border-[#ffb8ca] dark:border-[#70223d]',
    accentBg: 'bg-[#e11d48] dark:bg-[#fb7185]',
    accentText: 'text-[#881337] dark:text-[#fecdd3]',
    coverBg: '#e11d48',
    swatchBg: 'bg-[#e11d48]',
  },
  violet: {
    label: 'Violeta',
    cardBg: 'bg-[#efe8ff] dark:bg-[#261647]',
    cardBorder: 'border-[#cbb7ff] dark:border-[#4b2d87]',
    accentBg: 'bg-[#7c3aed] dark:bg-[#a78bfa]',
    accentText: 'text-[#4c1d95] dark:text-[#ddd6fe]',
    coverBg: '#7c3aed',
    swatchBg: 'bg-[#7c3aed]',
  },
};
