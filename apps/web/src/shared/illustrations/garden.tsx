import * as m from 'motion/react-m';
import type { IllustrationProps } from './types';

export function GardenIllustration({
  hovered = false,
  className = 'size-full',
}: IllustrationProps) {
  return (
    <svg viewBox="0 0 240 160" fill="none" aria-hidden="true" className={className}>
      <rect width="240" height="160" fill="#ECFCCB" />
      <rect x="0" y="132" width="240" height="28" fill="#65A30D" />
      <m.g
        animate={hovered ? { y: -6, rotate: -4 } : { y: 0, rotate: 0 }}
        transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: '72px 116px' }}
      >
        <path d="M72 114V66" stroke="#15803D" strokeWidth="5" strokeLinecap="round" />
        <circle cx="72" cy="56" r="14" fill="#F43F5E" />
        <circle cx="72" cy="56" r="6" fill="#FDE047" />
        <path d="M52 104H92L86 134H58L52 104Z" fill="#EA580C" />
      </m.g>
      <m.g
        animate={hovered ? { y: -8, rotate: 4 } : { y: 0, rotate: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: '166px 116px' }}
      >
        <path d="M166 114V58" stroke="#047857" strokeWidth="5" strokeLinecap="round" />
        <circle cx="166" cy="48" r="16" fill="#F59E0B" />
        <circle cx="166" cy="48" r="7" fill="#78350F" />
        <path d="M146 104H186L180 134H152L146 104Z" fill="#2563EB" />
      </m.g>
      <m.g
        animate={hovered ? { scale: 1.08, y: -4 } : { scale: 1, y: 0 }}
        transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: '120px 116px' }}
      >
        <path d="M120 112V74" stroke="#059669" strokeWidth="5" strokeLinecap="round" />
        <circle cx="120" cy="66" r="12" fill="#7C3AED" />
        <circle cx="120" cy="66" r="5" fill="#FFFDF7" />
        <path d="M102 108H138L134 134H106L102 108Z" fill="#D97706" />
      </m.g>
    </svg>
  );
}
