import { motion } from 'motion/react';

import type { IllustrationProps } from './types';

export function CoffeeIllustration({ isHovered = false, className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 160 120" className={className} fill="none" aria-hidden="true">
      <rect width="160" height="120" rx="16" fill="#FEF3C7" />
      <motion.g
        animate={isHovered ? { y: -7, opacity: 1 } : { y: 0, opacity: 0.75 }}
        transition={{ type: 'spring', stiffness: 180, damping: 14 }}
      >
        <path
          d="M62 38C58 31 66 25 62 18"
          stroke="#D97706"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path
          d="M78 36C74 28 82 22 78 14"
          stroke="#FF4757"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path
          d="M94 38C90 31 98 25 94 18"
          stroke="#D97706"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      </motion.g>
      <motion.g
        animate={isHovered ? { rotate: -3, y: -2 } : { rotate: 0, y: 0 }}
        transition={{ type: 'spring', stiffness: 220, damping: 16 }}
        style={{ originX: '80px', originY: '74px' }}
      >
        <path
          d="M106 54H116C123 54 127 59 127 65C127 71 123 76 116 76H106"
          stroke="#2563EB"
          strokeWidth="7"
        />
        <rect x="48" y="46" width="60" height="44" rx="12" fill="#2563EB" />
        <rect x="58" y="56" width="14" height="22" rx="7" fill="#60A5FA" />
      </motion.g>
      <rect x="34" y="92" width="92" height="10" rx="5" fill="#FF4757" />
    </svg>
  );
}
