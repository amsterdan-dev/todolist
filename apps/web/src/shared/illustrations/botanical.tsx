import { motion } from 'motion/react';

import type { IllustrationProps } from './types';

export function BotanicalIllustration({ isHovered = false, className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 160 120" className={className} fill="none" aria-hidden="true">
      <rect width="160" height="120" rx="16" fill="#DDF9EE" />
      <motion.g
        animate={isHovered ? { rotate: -8, x: -3 } : { rotate: 0, x: 0 }}
        transition={{ type: 'spring', stiffness: 210, damping: 15 }}
        style={{ originX: '76px', originY: '108px' }}
      >
        <path d="M76 108C45 96 34 62 50 32C78 40 90 72 76 108Z" fill="#059669" />
        <path d="M76 108L55 46" stroke="#A7F3D0" strokeWidth="3" strokeLinecap="round" />
      </motion.g>
      <motion.g
        animate={isHovered ? { rotate: 9, x: 4 } : { rotate: 0, x: 0 }}
        transition={{ type: 'spring', stiffness: 210, damping: 15 }}
        style={{ originX: '84px', originY: '108px' }}
      >
        <path d="M84 108C118 98 130 62 112 28C82 38 72 72 84 108Z" fill="#10B981" />
        <path d="M84 108L108 42" stroke="#D1FAE5" strokeWidth="3" strokeLinecap="round" />
      </motion.g>
      <motion.circle
        cx="80"
        cy="30"
        r="9"
        fill="#FF4757"
        animate={isHovered ? { y: -5, scale: 1.15 } : { y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 300, damping: 14 }}
      />
      <circle cx="122" cy="86" r="6" fill="#FFCF33" />
    </svg>
  );
}
