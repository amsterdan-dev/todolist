import type { ListIllustration } from '@todolist/contracts';
import type { ComponentType } from 'react';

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

export interface IllustrationMeta {
  label: string;
  backdrop: string;
  Component: ComponentType<IllustrationProps>;
}

export const ILLUSTRATION_REGISTRY: Record<ListIllustration, IllustrationMeta> = {
  sunburst: { label: 'Sol Radiante', backdrop: '#FFF3C4', Component: SunburstIllustration },
  botanical: { label: 'Botânica', backdrop: '#DDF9EE', Component: BotanicalIllustration },
  wave: { label: 'Ondas', backdrop: '#E0F2FE', Component: WaveIllustration },
  mountain: { label: 'Montanhas', backdrop: '#EDE9FE', Component: MountainIllustration },
  rocket: { label: 'Foguete', backdrop: '#1E1638', Component: RocketIllustration },
  books: { label: 'Livros', backdrop: '#FFE8EE', Component: BooksIllustration },
  coffee: { label: 'Café', backdrop: '#FEF3C7', Component: CoffeeIllustration },
  music: { label: 'Música', backdrop: '#F3E8FF', Component: MusicIllustration },
  palette: { label: 'Paleta', backdrop: '#FFEDD5', Component: PaletteIllustration },
  compass: { label: 'Bússola', backdrop: '#E0E7FF', Component: CompassIllustration },
  lightning: { label: 'Energia', backdrop: '#181326', Component: LightningIllustration },
  garden: { label: 'Jardim', backdrop: '#ECFCCB', Component: GardenIllustration },
  city: { label: 'Cidade', backdrop: '#DBEAFE', Component: CityIllustration },
  'paper-plane': {
    label: 'Avião de Papel',
    backdrop: '#CCFBF1',
    Component: PaperPlaneIllustration,
  },
  stars: { label: 'Cosmos', backdrop: '#261647', Component: StarsIllustration },
};
