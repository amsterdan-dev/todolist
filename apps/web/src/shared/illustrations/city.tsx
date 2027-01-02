import * as m from 'motion/react-m';
import type { IllustrationProps } from './types';

export function CityIllustration({ hovered = false, className = 'size-full' }: IllustrationProps) {
  return (
    <svg viewBox="0 0 240 160" fill="none" aria-hidden="true" className={className}>
      <rect width="240" height="160" fill="#E0F2FE" />
      <circle cx="192" cy="36" r="16" fill="#F59E0B" />
      <m.g
        animate={hovered ? { x: 10 } : { x: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      >
        <rect x="26" y="24" width="46" height="14" rx="7" fill="#FFFDF7" />
        <rect x="112" y="18" width="38" height="12" rx="6" fill="#FFFDF7" />
      </m.g>
      <m.g
        animate={hovered ? { y: -4 } : { y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
        <rect x="26" y="72" width="42" height="88" rx="4" fill="#2563EB" />
        <rect x="36" y="84" width="9" height="10" rx="2" fill="#FDE047" />
        <rect x="51" y="84" width="9" height="10" rx="2" fill="#93C5FD" />
        <rect x="36" y="102" width="9" height="10" rx="2" fill="#93C5FD" />
        <rect x="51" y="102" width="9" height="10" rx="2" fill="#FDE047" />
      </m.g>
      <m.g
        animate={hovered ? { y: -7 } : { y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      >
        <rect x="76" y="46" width="52" height="114" rx="4" fill="#F43F5E" />
        <rect x="88" y="60" width="10" height="12" rx="2" fill="#FFFDF7" />
        <rect x="106" y="60" width="10" height="12" rx="2" fill="#FDE047" />
        <rect x="88" y="80" width="10" height="12" rx="2" fill="#FDE047" />
        <rect x="106" y="80" width="10" height="12" rx="2" fill="#FFFDF7" />
        <rect x="88" y="100" width="10" height="12" rx="2" fill="#FFFDF7" />
        <rect x="106" y="100" width="10" height="12" rx="2" fill="#FFFDF7" />
      </m.g>
      <rect x="136" y="66" width="46" height="94" rx="4" fill="#7C3AED" />
      <rect x="148" y="80" width="9" height="10" rx="2" fill="#FDE047" />
      <rect x="163" y="80" width="9" height="10" rx="2" fill="#DDD6FE" />
      <rect x="148" y="98" width="9" height="10" rx="2" fill="#DDD6FE" />
      <rect x="163" y="98" width="9" height="10" rx="2" fill="#FDE047" />
      <rect x="188" y="92" width="32" height="68" rx="4" fill="#059669" />
      <rect x="198" y="104" width="12" height="10" rx="2" fill="#A7F3D0" />
    </svg>
  );
}
