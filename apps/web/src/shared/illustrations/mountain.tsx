import * as m from 'motion/react-m';
import type { IllustrationProps } from './types';

export function MountainIllustration({
  hovered = false,
  className = 'size-full',
}: IllustrationProps) {
  return (
    <svg viewBox="0 0 240 160" fill="none" aria-hidden="true" className={className}>
      <rect width="240" height="160" fill="#FFE4E6" />
      <m.circle
        cx="176"
        cy="46"
        r="22"
        fill="#F59E0B"
        animate={hovered ? { y: -8, scale: 1.08 } : { y: 0, scale: 1 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      />
      <m.g
        animate={hovered ? { x: 10 } : { x: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      >
        <rect x="24" y="30" width="54" height="16" rx="8" fill="#FFFDF7" />
        <rect x="44" y="22" width="32" height="14" rx="7" fill="#FFFDF7" />
      </m.g>
      <path d="M98 160L170 58L242 160H98Z" fill="#7C3AED" />
      <path d="M170 58L190 86L176 92L164 82L152 90L170 58Z" fill="#FFFDF7" />
      <path d="M-8 160L76 44L162 160H-8Z" fill="#2563EB" />
      <path d="M76 44L102 80L86 88L72 76L56 86L76 44Z" fill="#FFFDF7" />
      <path d="M0 134C48 122 96 142 152 132C186 126 216 130 240 138V160H0V134Z" fill="#059669" />
    </svg>
  );
}
