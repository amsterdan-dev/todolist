import { motion } from 'motion/react';

import type { IllustrationProps } from './types';

export function PaperPlaneIllustration({ isHovered = false, className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 160 120" className={className} fill="none" aria-hidden="true">
      <rect width="160" height="120" rx="16" fill="#CCFBF1" />
      <path
        d="M18 96C40 88 52 72 68 68"
        stroke="#0D9488"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeDasharray="6 6"
      />
      <motion.g
        animate={isHovered ? { x: 10, y: -8, rotate: -5 } : { x: 0, y: 0, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 230, damping: 14 }}
        style={{ originX: '92px', originY: '54px' }}
      >
        <path
          d="M38 56L128 28L96 88L76 66L38 56Z"
          fill="#FFFFFF"
          stroke="#0F766E"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M128 28L76 66L82 86L96 74"
          fill="#2DD4BF"
          stroke="#0F766E"
          strokeWidth="3"
          strokeLinejoin="round"
        />
      </motion.g>
      <circle cx="32" cy="30" r="8" fill="#FFCF33" />
    </svg>
  );
}
