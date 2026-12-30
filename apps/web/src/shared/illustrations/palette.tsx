import { motion } from 'motion/react';

import type { IllustrationProps } from './types';

export function PaletteIllustration({ isHovered = false, className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 160 120" className={className} fill="none" aria-hidden="true">
      <rect width="160" height="120" rx="16" fill="#FFEDD5" />
      <motion.g
        animate={isHovered ? { rotate: -6, scale: 1.05 } : { rotate: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 220, damping: 14 }}
        style={{ originX: '80px', originY: '62px' }}
      >
        <path
          d="M80 22C48 22 26 42 26 66C26 88 46 102 72 102C84 102 90 95 88 86C86 78 92 74 100 74H112C125 74 134 65 134 54C134 34 110 22 80 22Z"
          fill="#FFFFFF"
          stroke="#181326"
          strokeWidth="3.5"
        />
        <circle cx="56" cy="54" r="8" fill="#FF4757" />
        <circle cx="76" cy="40" r="8" fill="#FFCF33" />
        <circle cx="100" cy="44" r="8" fill="#10B981" />
        <circle cx="114" cy="60" r="7" fill="#2563EB" />
        <circle cx="58" cy="78" r="8" fill="#7C3AED" />
      </motion.g>
    </svg>
  );
}
