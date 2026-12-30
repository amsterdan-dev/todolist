import { motion } from 'motion/react';

import type { IllustrationProps } from './types';

export function CompassIllustration({ isHovered = false, className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 160 120" className={className} fill="none" aria-hidden="true">
      <rect width="160" height="120" rx="16" fill="#E0E7FF" />
      <circle cx="80" cy="60" r="40" fill="#FFFFFF" stroke="#2563EB" strokeWidth="5" />
      <circle cx="80" cy="28" r="3" fill="#2563EB" />
      <circle cx="112" cy="60" r="3" fill="#2563EB" />
      <circle cx="80" cy="92" r="3" fill="#2563EB" />
      <circle cx="48" cy="60" r="3" fill="#2563EB" />
      <motion.g
        animate={isHovered ? { rotate: 48 } : { rotate: 0 }}
        transition={{ type: 'spring', stiffness: 180, damping: 12 }}
        style={{ originX: '80px', originY: '60px' }}
      >
        <path d="M80 30L90 60H70L80 30Z" fill="#FF4757" />
        <path d="M80 90L70 60H90L80 90Z" fill="#181326" />
        <circle cx="80" cy="60" r="6" fill="#FFCF33" />
      </motion.g>
    </svg>
  );
}
