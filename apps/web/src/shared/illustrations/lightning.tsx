import * as m from 'motion/react-m';
import type { IllustrationProps } from './types';

export function LightningIllustration({
  hovered = false,
  className = 'size-full',
}: IllustrationProps) {
  return (
    <svg viewBox="0 0 240 160" fill="none" aria-hidden="true" className={className}>
      <rect width="240" height="160" fill="#1E1B4B" />
      <circle cx="120" cy="80" r="56" fill="#312E81" />
      <m.g
        animate={hovered ? { scale: 1.12, rotate: -4 } : { scale: 1, rotate: 0 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: '120px 80px' }}
      >
        <path d="M132 22L82 88H116L106 138L160 70H124L132 22Z" fill="#FDE047" />
        <path d="M132 22L124 70H160L106 138L128 84H98L132 22Z" fill="#F59E0B" />
      </m.g>
      <m.g
        animate={hovered ? { scale: 1.2, opacity: 1 } : { scale: 0.92, opacity: 0.75 }}
        transition={{ duration: 0.3 }}
        style={{ transformOrigin: '120px 80px' }}
      >
        <rect
          x="46"
          y="42"
          width="16"
          height="5"
          rx="2.5"
          transform="rotate(-24 46 42)"
          fill="#F43F5E"
        />
        <rect
          x="176"
          y="108"
          width="18"
          height="5"
          rx="2.5"
          transform="rotate(-24 176 108)"
          fill="#34D399"
        />
        <circle cx="182" cy="44" r="6" fill="#60A5FA" />
        <circle cx="56" cy="118" r="5" fill="#FDE047" />
      </m.g>
    </svg>
  );
}
