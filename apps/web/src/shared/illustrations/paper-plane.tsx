import * as m from 'motion/react-m';
import type { IllustrationProps } from './types';

export function PaperPlaneIllustration({
  hovered = false,
  className = 'size-full',
}: IllustrationProps) {
  return (
    <svg viewBox="0 0 240 160" fill="none" aria-hidden="true" className={className}>
      <rect width="240" height="160" fill="#CCFBF1" />
      <path
        d="M24 134C54 114 82 126 108 104"
        stroke="#0D9488"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray="8 10"
      />
      <circle cx="48" cy="40" r="12" fill="#FDE047" />
      <circle cx="204" cy="126" r="9" fill="#F43F5E" />
      <m.g
        animate={hovered ? { x: 14, y: -12, rotate: -5 } : { x: 0, y: 0, rotate: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: '132px 78px' }}
      >
        <path
          d="M58 84L188 38L142 122L116 96L58 84Z"
          fill="#FFFDF7"
          stroke="#0F766E"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <path d="M188 38L116 96L122 118L138 102L188 38Z" fill="#2563EB" />
      </m.g>
    </svg>
  );
}
