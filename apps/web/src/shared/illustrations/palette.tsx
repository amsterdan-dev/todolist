import * as m from 'motion/react-m';
import type { IllustrationProps } from './types';

export function PaletteIllustration({
  hovered = false,
  className = 'size-full',
}: IllustrationProps) {
  return (
    <svg viewBox="0 0 240 160" fill="none" aria-hidden="true" className={className}>
      <rect width="240" height="160" fill="#FEF9C3" />
      <m.g
        animate={hovered ? { rotate: -5, scale: 1.04 } : { rotate: 0, scale: 1 }}
        transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: '112px 86px' }}
      >
        <path
          d="M112 34C74 34 44 60 44 92C44 122 70 136 96 134C108 133 114 124 114 116C114 108 122 104 130 106C158 112 184 94 184 72C184 50 152 34 112 34Z"
          fill="#FFFDF7"
          stroke="#161421"
          strokeWidth="4"
        />
        <circle cx="80" cy="76" r="10" fill="#F43F5E" />
        <circle cx="106" cy="58" r="10" fill="#F59E0B" />
        <circle cx="138" cy="60" r="10" fill="#059669" />
        <circle cx="156" cy="82" r="10" fill="#2563EB" />
        <circle cx="76" cy="106" r="9" fill="#7C3AED" />
      </m.g>
      <m.g
        animate={hovered ? { x: 8, y: -8, rotate: 10 } : { x: 0, y: 0, rotate: 0 }}
        transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: '176px 104px' }}
      >
        <path d="M148 132L198 62L208 70L158 140L148 132Z" fill="#EA580C" />
        <path d="M198 62C204 52 216 48 220 56C222 64 214 70 208 70L198 62Z" fill="#2563EB" />
      </m.g>
    </svg>
  );
}
