import type { ListSummaryOutput } from '@todolist/contracts';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect } from 'react';

import { ListIllustrationArt } from '../../illustrations/index';
import { cn } from '../../lib/cn';
import { LIST_COLOR_PALETTE } from '../../lib/list-palette';

export interface ListCoverTransitionProps {
  activeList: ListSummaryOutput | null;
  contained?: boolean;
  onComplete: (listId: string) => void;
}

export function ListCoverTransition({
  activeList,
  contained = false,
  onComplete,
}: ListCoverTransitionProps) {
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!activeList) {
      return undefined;
    }
    const delayMs = prefersReducedMotion ? 90 : 380;
    const timer = window.setTimeout(() => {
      onComplete(activeList.id);
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [activeList, onComplete, prefersReducedMotion]);

  const palette = activeList ? LIST_COLOR_PALETTE[activeList.color] : null;

  return (
    <AnimatePresence>
      {activeList && palette ? (
        <motion.div
          key={activeList.id}
          role="status"
          aria-live="polite"
          aria-label={`Abrindo lista ${activeList.title}`}
          initial={{ opacity: 0, scale: prefersReducedMotion ? 1 : 0.88 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{
            duration: prefersReducedMotion ? 0.08 : 0.34,
            ease: [0.22, 1, 0.36, 1],
          }}
          style={{ backgroundColor: palette.coverBg }}
          className={cn(
            'z-50 flex flex-col items-center justify-center gap-6 overflow-hidden p-8 text-white',
            contained ? 'absolute inset-0 rounded-2xl' : 'fixed inset-0',
          )}
        >
          <motion.div
            initial={{
              scale: prefersReducedMotion ? 1 : 0.55,
              rotate: prefersReducedMotion ? 0 : -8,
            }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{
              duration: prefersReducedMotion ? 0.08 : 0.36,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="flex size-56 items-center justify-center rounded-[2.5rem] bg-white/18 p-6 shadow-2xl ring-2 ring-white/30 backdrop-blur-xs sm:size-72"
          >
            <ListIllustrationArt
              illustration={activeList.illustration}
              isHovered
              className="size-full drop-shadow-xl"
            />
          </motion.div>
          <motion.p
            initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReducedMotion ? 0.06 : 0.25, delay: 0.06 }}
            className="font-display text-center text-3xl font-extrabold tracking-tight sm:text-4xl"
          >
            {activeList.title}
          </motion.p>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
