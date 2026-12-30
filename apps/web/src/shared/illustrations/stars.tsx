import { motion } from 'motion/react';

import type { IllustrationProps } from './types';

export function StarsIllustration({ isHovered = false, className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 160 120" className={className} fill="none" aria-hidden="true">
      <rect width="160" height="120" rx="16" fill="#261647" />
      <motion.g
        animate={isHovered ? { rotate: -10, scale: 1.08 } : { rotate: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 210, damping: 14 }}
        style={{ originX: '80px', originY: '62px' }}
      >
        <circle cx="80" cy="62" r="24" fill="#FF7B54" />
        <ellipse
          cx="80"
          cy="62"
          rx="46"
          ry="12"
          transform="rotate(-18 80 62)"
          stroke="#FFCF33"
          strokeWidth="5"
        />
      </motion.g>
      <motion.path
        d="M34 26L37 33L44 36L37 39L34 46L31 39L24 36L31 33L34 26Z"
        fill="#34D399"
        animate={isHovered ? { scale: 1.3, rotate: 20 } : { scale: 1, rotate: 0 }}
        style={{ originX: '34px', originY: '36px' }}
      />
      <motion.path
        d="M128 24L130 29L135 31L130 33L128 38L126 33L121 31L126 29L128 24Z"
        fill="#38BDF8"
        animate={isHovered ? { scale: 1.35, rotate: -20 } : { scale: 1, rotate: 0 }}
        style={{ originX: '128px', originY: '31px' }}
      />
      <circle cx="122" cy="94" r="4" fill="#F472B6" />
    </svg>
  );
}
