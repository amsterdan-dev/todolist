import * as m from 'motion/react-m';
import type { IllustrationProps } from './types';

export function WaveIllustration({ hovered = false, className = 'size-full' }: IllustrationProps) {
  return (
    <svg viewBox="0 0 240 160" fill="none" aria-hidden="true" className={className}>
      <rect width="240" height="160" fill="#DBEAFE" />
      <circle cx="186" cy="40" r="22" fill="#F59E0B" />
      <m.g
        animate={hovered ? { x: -10 } : { x: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      >
        <path
          d="M-20 94C18 70 58 70 96 94C134 118 174 118 212 94C230 82 248 82 264 94V160H-20V94Z"
          fill="#3B82F6"
        />
      </m.g>
      <m.g
        animate={hovered ? { y: -7, rotate: 6 } : { y: 0, rotate: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: '92px 86px' }}
      >
        <rect x="82" y="66" width="20" height="28" rx="10" fill="#F43F5E" />
        <rect x="82" y="76" width="20" height="7" fill="#FFFDF7" />
        <circle cx="92" cy="58" r="5" fill="#FDE047" />
      </m.g>
      <m.g
        animate={hovered ? { x: 10 } : { x: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      >
        <path
          d="M-20 116C20 94 62 94 102 116C142 138 184 138 224 116C240 108 252 108 264 116V160H-20V116Z"
          fill="#1D4ED8"
        />
        <path
          d="M18 112C34 104 52 104 68 112"
          stroke="#BFDBFE"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M150 132C168 124 186 124 204 132"
          stroke="#93C5FD"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </m.g>
    </svg>
  );
}
