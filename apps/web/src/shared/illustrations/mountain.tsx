import { motion } from 'motion/react';

import type { IllustrationProps } from './types';

export function MountainIllustration({ isHovered = false, className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 160 120" className={className} fill="none" aria-hidden="true">
      <rect width="160" height="120" rx="16" fill="#EDE9FE" />
      <motion.circle
        cx="118"
        cy="34"
        r="14"
        fill="#FF7B54"
        animate={isHovered ? { y: -6, scale: 1.12 } : { y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 200, damping: 16 }}
      />
      <motion.g
        animate={isHovered ? { x: 8 } : { x: 0 }}
        transition={{ type: 'spring', stiffness: 150, damping: 16 }}
      >
        <rect x="24" y="24" width="34" height="12" rx="6" fill="#FFFFFF" />
        <circle cx="36" cy="24" r="7" fill="#FFFFFF" />
      </motion.g>
      <path d="M12 120L60 44L108 120H12Z" fill="#7C3AED" />
      <path d="M60 44L47 65L60 60L73 65L60 44Z" fill="#FFFFFF" />
      <motion.path
        d="M62 120L104 58L148 120H62Z"
        fill="#2563EB"
        animate={isHovered ? { y: -3 } : { y: 0 }}
        transition={{ type: 'spring', stiffness: 220, damping: 16 }}
      />
      <path d="M104 58L93 74L104 70L115 74L104 58Z" fill="#E0F2FE" />
    </svg>
  );
}
