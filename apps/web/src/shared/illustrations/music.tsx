import { motion } from 'motion/react';

import type { IllustrationProps } from './types';

export function MusicIllustration({ isHovered = false, className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 160 120" className={className} fill="none" aria-hidden="true">
      <rect width="160" height="120" rx="16" fill="#F3E8FF" />
      <motion.g
        animate={isHovered ? { rotate: 40 } : { rotate: 0 }}
        transition={{ type: 'spring', stiffness: 160, damping: 14 }}
        style={{ originX: '62px', originY: '66px' }}
      >
        <circle cx="62" cy="66" r="34" fill="#181326" />
        <circle cx="62" cy="66" r="24" stroke="#3B315E" strokeWidth="2.5" />
        <circle cx="62" cy="66" r="13" fill="#FF4757" />
        <circle cx="62" cy="66" r="4" fill="#FFFDF7" />
      </motion.g>
      <motion.g
        animate={isHovered ? { y: -8, rotate: 6 } : { y: 0, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 12 }}
        style={{ originX: '116px', originY: '54px' }}
      >
        <path
          d="M108 76V34L134 26V68"
          stroke="#7C3AED"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="101" cy="78" r="9" fill="#FFCF33" />
        <circle cx="127" cy="70" r="9" fill="#10B981" />
      </motion.g>
    </svg>
  );
}
