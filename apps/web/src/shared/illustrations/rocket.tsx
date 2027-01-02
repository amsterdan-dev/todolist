import * as m from 'motion/react-m';
import type { IllustrationProps } from './types';

export function RocketIllustration({
  hovered = false,
  className = 'size-full',
}: IllustrationProps) {
  return (
    <svg viewBox="0 0 240 160" fill="none" aria-hidden="true" className={className}>
      <rect width="240" height="160" fill="#1E1B4B" />
      <circle cx="38" cy="34" r="3.5" fill="#FDE047" />
      <circle cx="204" cy="40" r="4" fill="#60A5FA" />
      <circle cx="62" cy="118" r="3" fill="#F43F5E" />
      <circle cx="192" cy="114" r="3.5" fill="#34D399" />
      <circle cx="176" cy="68" r="14" fill="#4338CA" />
      <m.g
        animate={hovered ? { x: 10, y: -12, rotate: 4 } : { x: 0, y: 0, rotate: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: '120px 84px' }}
      >
        <path d="M88 124C94 106 108 102 114 114C102 126 94 132 84 134L88 124Z" fill="#F59E0B" />
        <path d="M92 120C96 110 104 108 108 114C100 122 96 126 90 127L92 120Z" fill="#FDE047" />
        <path d="M96 96L78 100L90 78L104 84L96 96Z" fill="#F43F5E" />
        <path d="M124 124L120 142L142 130L136 116L124 124Z" fill="#F43F5E" />
        <path
          d="M158 36C136 40 112 58 96 86L134 124C162 108 180 84 184 62L158 36Z"
          fill="#FFFDF7"
        />
        <path d="M158 36C168 34 176 36 184 44C186 52 186 58 184 62L158 36Z" fill="#F43F5E" />
        <circle cx="142" cy="78" r="11" fill="#2563EB" />
        <circle cx="142" cy="78" r="6" fill="#93C5FD" />
      </m.g>
    </svg>
  );
}
