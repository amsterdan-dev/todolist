import * as m from 'motion/react-m';
import type { IllustrationProps } from './types';

export function BooksIllustration({ hovered = false, className = 'size-full' }: IllustrationProps) {
  return (
    <svg viewBox="0 0 240 160" fill="none" aria-hidden="true" className={className}>
      <rect width="240" height="160" fill="#EDE9FE" />
      <rect x="44" y="114" width="152" height="24" rx="6" fill="#2563EB" />
      <rect x="56" y="121" width="96" height="4" rx="2" fill="#93C5FD" />
      <rect x="170" y="114" width="12" height="24" fill="#1D4ED8" />
      <m.g
        animate={hovered ? { x: 8, y: -3 } : { x: 0, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
        <rect x="54" y="88" width="136" height="24" rx="6" fill="#059669" />
        <rect x="66" y="95" width="76" height="4" rx="2" fill="#A7F3D0" />
        <rect x="164" y="88" width="12" height="24" fill="#047857" />
      </m.g>
      <m.g
        animate={hovered ? { x: -7, y: -7, rotate: -2 } : { x: 0, y: 0, rotate: 0 }}
        transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: '120px 72px' }}
      >
        <rect x="62" y="62" width="122" height="24" rx="6" fill="#F43F5E" />
        <rect x="74" y="69" width="64" height="4" rx="2" fill="#FECDD3" />
        <path d="M150 62V96L158 90L166 96V62H150Z" fill="#F59E0B" />
      </m.g>
      <m.circle
        cx="192"
        cy="42"
        r="10"
        fill="#F59E0B"
        animate={hovered ? { scale: 1.25, y: -4 } : { scale: 1, y: 0 }}
        transition={{ duration: 0.35 }}
      />
      <circle cx="48" cy="48" r="6" fill="#7C3AED" />
    </svg>
  );
}
