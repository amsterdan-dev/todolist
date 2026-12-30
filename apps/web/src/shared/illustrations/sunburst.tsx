import { motion } from 'motion/react';

import type { IllustrationProps } from './types';

export function SunburstIllustration({ isHovered = false, className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 160 120" className={className} fill="none" aria-hidden="true">
      <rect width="160" height="120" rx="16" fill="#FFF3C4" />
      <motion.g
        animate={isHovered ? { rotate: 24, scale: 1.07 } : { rotate: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 220, damping: 16 }}
        style={{ originX: '80px', originY: '60px' }}
      >
        <circle cx="80" cy="24" r="10" fill="#FF7B54" />
        <circle cx="116" cy="60" r="10" fill="#FF4757" />
        <circle cx="80" cy="96" r="10" fill="#FF7B54" />
        <circle cx="44" cy="60" r="10" fill="#FF4757" />
        <circle cx="105" cy="35" r="8" fill="#FFB830" />
        <circle cx="105" cy="85" r="8" fill="#FFB830" />
        <circle cx="55" cy="85" r="8" fill="#FFB830" />
        <circle cx="55" cy="35" r="8" fill="#FFB830" />
      </motion.g>
      <motion.circle
        cx="80"
        cy="60"
        r="24"
        fill="#FFCF33"
        stroke="#FF4757"
        strokeWidth="4"
        animate={isHovered ? { scale: 1.12 } : { scale: 1 }}
        transition={{ type: 'spring', stiffness: 280, damping: 14 }}
        style={{ originX: '80px', originY: '60px' }}
      />
      <circle cx="80" cy="60" r="9" fill="#FF4757" />
    </svg>
  );
}
