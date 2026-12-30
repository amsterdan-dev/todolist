import { motion } from 'motion/react';

import type { IllustrationProps } from './types';

export function CityIllustration({ isHovered = false, className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 160 120" className={className} fill="none" aria-hidden="true">
      <rect width="160" height="120" rx="16" fill="#DBEAFE" />
      <motion.circle
        cx="126"
        cy="28"
        r="12"
        fill="#FFCF33"
        animate={isHovered ? { y: -5, scale: 1.12 } : { y: 0, scale: 1 }}
      />
      <rect x="20" y="54" width="32" height="66" rx="4" fill="#FF4757" />
      <motion.rect
        x="58"
        y="30"
        width="38"
        height="90"
        rx="5"
        fill="#2563EB"
        animate={isHovered ? { y: -4 } : { y: 0 }}
        transition={{ type: 'spring', stiffness: 220, damping: 15 }}
      />
      <rect x="102" y="48" width="36" height="72" rx="4" fill="#7C3AED" />
      <motion.g animate={isHovered ? { opacity: 1 } : { opacity: 0.72 }}>
        <rect x="28" y="64" width="7" height="8" rx="1.5" fill="#FFCF33" />
        <rect x="39" y="64" width="7" height="8" rx="1.5" fill="#FFFFFF" />
        <rect x="28" y="80" width="7" height="8" rx="1.5" fill="#FFFFFF" />
        <rect x="66" y="42" width="8" height="9" rx="1.5" fill="#FFCF33" />
        <rect x="80" y="42" width="8" height="9" rx="1.5" fill="#FFFFFF" />
        <rect x="66" y="58" width="8" height="9" rx="1.5" fill="#FFFFFF" />
        <rect x="80" y="58" width="8" height="9" rx="1.5" fill="#FFCF33" />
        <rect x="110" y="58" width="8" height="8" rx="1.5" fill="#34D399" />
        <rect x="122" y="74" width="8" height="8" rx="1.5" fill="#FFCF33" />
      </motion.g>
    </svg>
  );
}
