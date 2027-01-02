import * as m from 'motion/react-m';
import type { IllustrationProps } from './types';

export function StarsIllustration({ hovered = false, className = 'size-full' }: IllustrationProps) {
  return (
    <svg viewBox="0 0 240 160" fill="none" aria-hidden="true" className={className}>
      <rect width="240" height="160" fill="#17153B" />
      <path
        d="M68 42C52 46 42 62 46 80C50 96 66 106 84 102C70 98 60 86 60 70C60 58 63 48 68 42Z"
        fill="#FDE047"
      />
      <m.path
        d="M142 30L150 56L176 64L150 72L142 98L134 72L108 64L134 56L142 30Z"
        fill="#F59E0B"
        animate={hovered ? { rotate: 24, scale: 1.14 } : { rotate: 0, scale: 1 }}
        transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: '142px 64px' }}
      />
      <m.path
        d="M186 84L191 98L205 103L191 108L186 122L181 108L167 103L181 98L186 84Z"
        fill="#F43F5E"
        animate={hovered ? { rotate: -30, scale: 1.18 } : { rotate: 0, scale: 1 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: '186px 103px' }}
      />
      <m.path
        d="M96 102L100 112L110 116L100 120L96 130L92 120L82 116L92 112L96 102Z"
        fill="#60A5FA"
        animate={hovered ? { scale: 1.25 } : { scale: 1 }}
        transition={{ duration: 0.35 }}
        style={{ transformOrigin: '96px 116px' }}
      />
      <circle cx="196" cy="42" r="4" fill="#34D399" />
      <circle cx="44" cy="124" r="3.5" fill="#C4B5FD" />
    </svg>
  );
}
