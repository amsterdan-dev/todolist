import * as m from 'motion/react-m';
import type { IllustrationProps } from './types';

export function SunburstIllustration({
  hovered = false,
  className = 'size-full',
}: IllustrationProps) {
  return (
    <svg viewBox="0 0 240 160" fill="none" aria-hidden="true" className={className}>
      <rect width="240" height="160" fill="#FEF3C7" />
      <path d="M0 122C42 104 88 108 124 124C162 140 202 134 240 116V160H0V122Z" fill="#FB923C" />
      <path d="M0 138C56 124 114 146 174 134C202 128 224 130 240 136V160H0V138Z" fill="#F43F5E" />
      <m.g
        animate={hovered ? { scale: 1.08, rotate: 12 } : { scale: 1, rotate: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: '120px 74px' }}
      >
        <circle cx="120" cy="74" r="40" fill="#FDE047" />
        <circle cx="120" cy="74" r="28" fill="#F59E0B" />
        <circle cx="120" cy="22" r="6" fill="#F43F5E" />
        <circle cx="170" cy="54" r="5" fill="#2563EB" />
        <circle cx="70" cy="54" r="5" fill="#059669" />
        <circle cx="164" cy="100" r="6" fill="#7C3AED" />
        <circle cx="76" cy="100" r="5" fill="#F59E0B" />
      </m.g>
      <m.g
        animate={hovered ? { x: 8, y: -3 } : { x: 0, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
        <rect x="24" y="34" width="44" height="14" rx="7" fill="#FFFDF7" />
        <rect x="176" y="28" width="38" height="12" rx="6" fill="#FFFDF7" />
      </m.g>
    </svg>
  );
}
