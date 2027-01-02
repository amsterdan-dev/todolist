import type { ComponentType } from 'react';
import type { IllustrationKey, PaletteColor } from '@/shared/kernel';
import { BooksIllustration } from './books';
import { BotanicalIllustration } from './botanical';
import { CityIllustration } from './city';
import { CoffeeIllustration } from './coffee';
import { CompassIllustration } from './compass';
import { GardenIllustration } from './garden';
import { LightningIllustration } from './lightning';
import { MountainIllustration } from './mountain';
import { MusicIllustration } from './music';
import { PaletteIllustration } from './palette';
import { PaperPlaneIllustration } from './paper-plane';
import { RocketIllustration } from './rocket';
import { StarsIllustration } from './stars';
import { SunburstIllustration } from './sunburst';
import type { IllustrationProps } from './types';
import { WaveIllustration } from './wave';

export const ILLUSTRATION_COMPONENTS: Readonly<
  Record<IllustrationKey, ComponentType<IllustrationProps>>
> = {
  sunburst: SunburstIllustration,
  botanical: BotanicalIllustration,
  wave: WaveIllustration,
  mountain: MountainIllustration,
  rocket: RocketIllustration,
  books: BooksIllustration,
  coffee: CoffeeIllustration,
  music: MusicIllustration,
  palette: PaletteIllustration,
  compass: CompassIllustration,
  lightning: LightningIllustration,
  garden: GardenIllustration,
  city: CityIllustration,
  'paper-plane': PaperPlaneIllustration,
  stars: StarsIllustration,
};

export const ILLUSTRATION_LABELS: Readonly<Record<IllustrationKey, string>> = {
  sunburst: 'Sol vibrante',
  botanical: 'Botânica',
  wave: 'Ondas',
  mountain: 'Montanha',
  rocket: 'Foguete',
  books: 'Livros',
  coffee: 'Café',
  music: 'Música',
  palette: 'Paleta',
  compass: 'Bússola',
  lightning: 'Energia',
  garden: 'Jardim',
  city: 'Cidade',
  'paper-plane': 'Avião de papel',
  stars: 'Estrelas',
};

export const PALETTE_OVERLAY_BG: Readonly<Record<PaletteColor, string>> = {
  slate: 'bg-slate-900',
  blue: 'bg-blue-700',
  emerald: 'bg-emerald-700',
  amber: 'bg-amber-600',
  rose: 'bg-rose-700',
  violet: 'bg-violet-700',
};

export interface ListIllustrationProps extends IllustrationProps {
  readonly illustration: IllustrationKey;
}

export function ListIllustration({ illustration, hovered, className }: ListIllustrationProps) {
  const Component = ILLUSTRATION_COMPONENTS[illustration];
  return <Component hovered={hovered} className={className} />;
}
