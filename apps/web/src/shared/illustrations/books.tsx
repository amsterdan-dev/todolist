import { motion } from 'motion/react';

import type { IllustrationProps } from './types';

export function BooksIllustration({ isHovered = false, className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 160 120" className={className} fill="none" aria-hidden="true">
      <rect width="160" height="120" rx="16" fill="#FFE8EE" />
      <rect x="28" y="78" width="104" height="22" rx="6" fill="#2563EB" />
      <rect x="38" y="84" width="60" height="4" rx="2" fill="#93C5FD" />
      <rect x="36" y="56" width="96" height="20" rx="6" fill="#10B981" />
      <rect x="46" y="62" width="48" height="4" rx="2" fill="#A7F3D0" />
      <motion.g
        animate={isHovered ? { y: -7, rotate: -4 } : { y: 0, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 240, damping: 14 }}
        style={{ originX: '80px', originY: '46px' }}
      >
        <rect x="32" y="34" width="92" height="20" rx="6" fill="#FF4757" />
        <rect x="44" y="40" width="52" height="4" rx="2" fill="#FFE0E6" />
        <motion.path
          d="M104 34V18L111 23L118 18V34Z"
          fill="#FFCF33"
          animate={isHovered ? { y: -4 } : { y: 0 }}
        />
      </motion.g>
    </svg>
  );
}
