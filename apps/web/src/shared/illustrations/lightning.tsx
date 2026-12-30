import { motion } from 'motion/react';

import type { IllustrationProps } from './types';

export function LightningIllustration({ isHovered = false, className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 160 120" className={className} fill="none" aria-hidden="true">
      <rect width="160" height="120" rx="16" fill="#181326" />
      <motion.g
        animate={isHovered ? { scale: 1.15, opacity: 1 } : { scale: 0.92, opacity: 0.65 }}
        transition={{ type: 'spring', stiffness: 260, damping: 14 }}
        style={{ originX: '80px', originY: '60px' }}
      >
        <circle cx="40" cy="36" r="6" fill="#38BDF8" />
        <circle cx="124" cy="40" r="8" fill="#FF4757" />
        <circle cx="118" cy="88" r="6" fill="#34D399" />
        <circle cx="44" cy="86" r="5" fill="#A78BFA" />
      </motion.g>
      <motion.path
        d="M88 18L52 66H78L70 104L110 54H84L88 18Z"
        fill="#FFCF33"
        stroke="#FFFFFF"
        strokeWidth="3"
        strokeLinejoin="round"
        animate={isHovered ? { scale: 1.1, rotate: -4 } : { scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 300, damping: 14 }}
        style={{ originX: '80px', originY: '60px' }}
      />
    </svg>
  );
}
