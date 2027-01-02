import * as m from 'motion/react-m';
import type { IllustrationProps } from './types';

export function CompassIllustration({
  hovered = false,
  className = 'size-full',
}: IllustrationProps) {
  return (
    <svg viewBox="0 0 240 160" fill="none" aria-hidden="true" className={className}>
      <rect width="240" height="160" fill="#E0E7FF" />
      <circle cx="120" cy="82" r="54" fill="#2563EB" />
      <circle cx="120" cy="82" r="44" fill="#FFFDF7" />
      <circle cx="120" cy="46" r="4" fill="#F43F5E" />
      <circle cx="120" cy="118" r="4" fill="#1E1B4B" />
      <circle cx="84" cy="82" r="4" fill="#1E1B4B" />
      <circle cx="156" cy="82" r="4" fill="#1E1B4B" />
      <m.g
        animate={hovered ? { rotate: 42 } : { rotate: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: '120px 82px' }}
      >
        <path d="M120 48L131 82H109L120 48Z" fill="#F43F5E" />
        <path d="M120 116L131 82H109L120 116Z" fill="#1E1B4B" />
        <circle cx="120" cy="82" r="7" fill="#F59E0B" />
      </m.g>
      <circle cx="44" cy="42" r="8" fill="#F59E0B" />
      <circle cx="198" cy="122" r="9" fill="#059669" />
    </svg>
  );
}
