import * as m from 'motion/react-m';
import type { IllustrationProps } from './types';

export function CoffeeIllustration({
  hovered = false,
  className = 'size-full',
}: IllustrationProps) {
  return (
    <svg viewBox="0 0 240 160" fill="none" aria-hidden="true" className={className}>
      <rect width="240" height="160" fill="#FEF3C7" />
      <rect x="48" y="132" width="144" height="10" rx="5" fill="#92400E" />
      <m.g
        animate={hovered ? { y: -8, opacity: 1 } : { y: 0, opacity: 0.85 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      >
        <path
          d="M98 62C92 50 106 44 100 32"
          stroke="#D97706"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <path
          d="M120 58C114 46 128 38 122 26"
          stroke="#F43F5E"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <path
          d="M142 62C136 50 150 44 144 32"
          stroke="#D97706"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
      </m.g>
      <m.g
        animate={hovered ? { rotate: -3, y: -3 } : { rotate: 0, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: '120px 104px' }}
      >
        <path
          d="M162 84H174C184 84 190 92 190 100C190 108 184 116 174 116H162"
          stroke="#EA580C"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <path
          d="M74 74H166V106C166 120 154 132 140 132H100C86 132 74 120 74 106V74Z"
          fill="#EA580C"
        />
        <rect x="74" y="88" width="92" height="16" fill="#FFFDF7" />
        <circle cx="120" cy="96" r="5" fill="#F59E0B" />
      </m.g>
    </svg>
  );
}
