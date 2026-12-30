import { motion } from 'motion/react';

import type { IllustrationProps } from './types';

export function WaveIllustration({ isHovered = false, className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 160 120" className={className} fill="none" aria-hidden="true">
      <rect width="160" height="120" rx="16" fill="#E0F2FE" />
      <motion.circle
        cx="124"
        cy="32"
        r="14"
        fill="#FFCF33"
        animate={isHovered ? { y: -5, scale: 1.1 } : { y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 220, damping: 16 }}
      />
      <motion.path
        d="M-12 72C14 54 38 54 64 72C90 90 114 90 140 72C154 62 164 62 176 72V124H-12V72Z"
        fill="#38BDF8"
        animate={isHovered ? { x: 8 } : { x: 0 }}
        transition={{ type: 'spring', stiffness: 160, damping: 16 }}
      />
      <motion.path
        d="M-12 88C16 70 42 70 70 88C98 106 124 106 152 88C162 82 170 82 178 88V124H-12V88Z"
        fill="#2563EB"
        animate={isHovered ? { x: -10 } : { x: 0 }}
        transition={{ type: 'spring', stiffness: 180, damping: 16 }}
      />
      <motion.path
        d="M28 52C34 44 46 44 52 52"
        stroke="#0284C7"
        strokeWidth="3.5"
        strokeLinecap="round"
        animate={isHovered ? { y: -4 } : { y: 0 }}
      />
    </svg>
  );
}
