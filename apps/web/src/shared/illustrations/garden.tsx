import { motion } from 'motion/react';

import type { IllustrationProps } from './types';

export function GardenIllustration({ isHovered = false, className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 160 120" className={className} fill="none" aria-hidden="true">
      <rect width="160" height="120" rx="16" fill="#ECFCCB" />
      <path d="M52 104V62" stroke="#16A34A" strokeWidth="5" strokeLinecap="round" />
      <path d="M80 104V48" stroke="#15803D" strokeWidth="5" strokeLinecap="round" />
      <path d="M108 104V64" stroke="#16A34A" strokeWidth="5" strokeLinecap="round" />
      <motion.g
        animate={isHovered ? { y: -6, scale: 1.1 } : { y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 250, damping: 14 }}
        style={{ originX: '52px', originY: '54px' }}
      >
        <circle cx="52" cy="54" r="14" fill="#FF4757" />
        <circle cx="52" cy="54" r="6" fill="#FFCF33" />
      </motion.g>
      <motion.g
        animate={isHovered ? { y: -8, scale: 1.12 } : { y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 240, damping: 13 }}
        style={{ originX: '80px', originY: '42px' }}
      >
        <circle cx="80" cy="42" r="16" fill="#7C3AED" />
        <circle cx="80" cy="42" r="7" fill="#FFFFFF" />
      </motion.g>
      <motion.g
        animate={isHovered ? { y: -6, scale: 1.1 } : { y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 250, damping: 14 }}
        style={{ originX: '108px', originY: '58px' }}
      >
        <circle cx="108" cy="58" r="13" fill="#2563EB" />
        <circle cx="108" cy="58" r="5" fill="#FFCF33" />
      </motion.g>
      <rect x="24" y="98" width="112" height="10" rx="5" fill="#65A30D" />
    </svg>
  );
}
