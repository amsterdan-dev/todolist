import type { ListIllustration } from '@todolist/contracts';

import { ILLUSTRATION_REGISTRY } from './registry';

export interface ListIllustrationArtProps {
  illustration: ListIllustration;
  isHovered?: boolean;
  className?: string;
}

export function ListIllustrationArt({
  illustration,
  isHovered = false,
  className,
}: ListIllustrationArtProps) {
  const entry = ILLUSTRATION_REGISTRY[illustration];
  const IllustrationComponent = entry.Component;
  return <IllustrationComponent isHovered={isHovered} className={className} />;
}
