import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';
import { ListIllustration, PALETTE_OVERLAY_BG } from '@/shared/illustrations';
import type { IllustrationKey, PaletteColor } from '@/shared/kernel';

export interface CoverTransitionState {
  readonly illustration: IllustrationKey;
  readonly color: PaletteColor;
  readonly title: string;
}

export interface CoverTransitionOverlayProps {
  readonly active: CoverTransitionState | null;
  readonly mode?: 'fullscreen' | 'container';
  readonly durationMs?: number;
  readonly onCovered?: () => void;
}

const DEFAULT_DURATION_MS = 260;

export function CoverTransitionOverlay({
  active,
  mode = 'fullscreen',
  durationMs = DEFAULT_DURATION_MS,
  onCovered,
}: CoverTransitionOverlayProps) {
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!active || !onCovered) {
      return;
    }
    const delay = prefersReducedMotion ? 0 : durationMs;
    const timer = window.setTimeout(onCovered, delay);
    return () => window.clearTimeout(timer);
  }, [active, durationMs, onCovered, prefersReducedMotion]);

  if (!active) {
    return null;
  }

  const positionClass = mode === 'fullscreen' ? 'fixed inset-0 z-50' : 'absolute inset-0 z-40';

  const overlayNode = (
    <m.div
      role="status"
      aria-live="polite"
      aria-label={`Abrindo lista ${active.title}`}
      data-testid="cover-transition-overlay"
      data-mode={mode}
      initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0.25, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{
        duration: prefersReducedMotion ? 0.01 : durationMs / 1000,
        ease: [0.22, 1, 0.36, 1],
      }}
      className={`${positionClass} flex flex-col items-center justify-center overflow-hidden p-8 text-white ${PALETTE_OVERLAY_BG[active.color]}`}
    >
      <div className="w-full max-w-md overflow-hidden rounded-3xl shadow-2xl ring-4 ring-white/25">
        <ListIllustration
          illustration={active.illustration}
          hovered
          className="aspect-[3/2] w-full"
        />
      </div>
      <p className="mt-6 font-[var(--font-display)] text-2xl font-extrabold tracking-tight text-white">
        {active.title}
      </p>
    </m.div>
  );

  if (mode === 'fullscreen' && typeof document !== 'undefined') {
    return createPortal(overlayNode, document.body);
  }
  return overlayNode;
}
