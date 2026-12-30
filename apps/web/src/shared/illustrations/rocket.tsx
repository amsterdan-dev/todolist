import { motion } from 'motion/react';

import type { IllustrationProps } from './types';

export function RocketIllustration({ isHovered = false, className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 160 120" className={className} fill="none" aria-hidden="true">
      <rect width="160" height="120" rx="16" fill="#1E1638" />
      <circle cx="28" cy="28" r="3" fill="#FFCF33" />
      <circle cx="132" cy="30" r="4" fill="#34D399" />
      <circle cx="122" cy="92" r="3" fill="#F472B6" />
      <motion.g
        animate={isHovered ? { x: 8, y: -9, rotate: 4 } : { x: 0, y: 0, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 240, damping: 14 }}
        style={{ originX: '80px', originY: '62px' }}
      >
        <motion.path
          d="M62 78L44 96L58 88L52 104L74 86Z"
          fill="#FFCF33"
          animate={isHovered ? { scale: 1.25 } : { scale: 0.9 }}
          style={{ originX: '64px', originY: '84px' }}
        />
        <path d="M60 72L48 64L62 52Z" fill="#FF4757" />
        <path d="M74 86L82 98L94 84Z" fill="#FF4757" />
        <path d="M62 76C72 52 92 34 114 26C106 48 88 68 64 78Z" fill="#FFFFFF" />
        <path d="M96 34C102 31 108 28 114 26C112 32 109 38 106 44Z" fill="#FF4757" />
        <circle cx="88" cy="52" r="8" fill="#38BDF8" stroke="#1E1638" strokeWidth="3" />
      </motion.g>
    </svg>
  );
}
