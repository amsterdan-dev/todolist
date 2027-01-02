import * as m from 'motion/react-m';
import type { IllustrationProps } from './types';

export function MusicIllustration({ hovered = false, className = 'size-full' }: IllustrationProps) {
  return (
    <svg viewBox="0 0 240 160" fill="none" aria-hidden="true" className={className}>
      <rect width="240" height="160" fill="#FCE7F3" />
      <m.g
        animate={hovered ? { rotate: 35 } : { rotate: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: '96px 86px' }}
      >
        <circle cx="96" cy="86" r="48" fill="#1E1B4B" />
        <circle cx="96" cy="86" r="36" stroke="#4338CA" strokeWidth="3" />
        <circle cx="96" cy="86" r="24" fill="#F43F5E" />
        <circle cx="96" cy="86" r="8" fill="#FFFDF7" />
        <circle cx="114" cy="68" r="4" fill="#FDE047" />
      </m.g>
      <m.g
        animate={hovered ? { y: -8, x: 4, rotate: 6 } : { y: 0, x: 0, rotate: 0 }}
        transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: '182px 72px' }}
      >
        <path
          d="M168 96V48L204 40V88"
          stroke="#2563EB"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M168 62L204 54" stroke="#2563EB" strokeWidth="6" strokeLinecap="round" />
        <circle cx="160" cy="98" r="10" fill="#2563EB" />
        <circle cx="196" cy="90" r="10" fill="#7C3AED" />
      </m.g>
      <circle cx="182" cy="126" r="7" fill="#F59E0B" />
      <circle cx="34" cy="36" r="6" fill="#059669" />
    </svg>
  );
}
