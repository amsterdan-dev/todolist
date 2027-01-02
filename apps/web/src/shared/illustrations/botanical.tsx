import * as m from 'motion/react-m';
import type { IllustrationProps } from './types';

export function BotanicalIllustration({
  hovered = false,
  className = 'size-full',
}: IllustrationProps) {
  return (
    <svg viewBox="0 0 240 160" fill="none" aria-hidden="true" className={className}>
      <rect width="240" height="160" fill="#D1FAE5" />
      <circle cx="192" cy="36" r="20" fill="#FDE047" />
      <m.g
        animate={hovered ? { rotate: -6, y: -4 } : { rotate: 0, y: 0 }}
        transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: '78px 148px' }}
      >
        <path d="M78 152C76 112 52 72 34 52C68 48 96 76 92 152H78Z" fill="#059669" />
        <path
          d="M84 148C84 102 64 74 44 58"
          stroke="#A7F3D0"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </m.g>
      <m.g
        animate={hovered ? { rotate: 7, y: -5 } : { rotate: 0, y: 0 }}
        transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: '154px 150px' }}
      >
        <path d="M152 152C156 106 184 72 208 58C204 98 182 132 164 152H152Z" fill="#0D9488" />
        <path
          d="M158 146C166 110 182 84 198 68"
          stroke="#99F6E4"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </m.g>
      <m.g
        animate={hovered ? { scale: 1.06, y: -6 } : { scale: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: '120px 140px' }}
      >
        <path d="M116 154V70" stroke="#047857" strokeWidth="6" strokeLinecap="round" />
        <path d="M116 112C92 104 82 82 94 64C112 72 120 92 116 112Z" fill="#10B981" />
        <path d="M118 98C144 90 156 68 142 48C124 58 116 78 118 98Z" fill="#34D399" />
        <circle cx="116" cy="52" r="18" fill="#F43F5E" />
        <circle cx="116" cy="52" r="8" fill="#FDE047" />
      </m.g>
      <rect x="0" y="144" width="240" height="16" fill="#065F46" />
    </svg>
  );
}
