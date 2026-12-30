import { Monitor, Moon, Sun } from 'lucide-react';
import { useState } from 'react';

import { applyThemePreference, parseThemePreference, THEME_STORAGE_KEY } from '../../lib/theme';
import type { ThemePreference } from '../../lib/theme';
import { Button } from '../ui/button';

const CYCLE_ORDER: ThemePreference[] = ['light', 'dark', 'system'];

const LABELS: Record<ThemePreference, string> = {
  light: 'Tema claro',
  dark: 'Tema escuro',
  system: 'Tema do sistema',
};

function readInitialPreference(): ThemePreference {
  if (typeof window === 'undefined') {
    return 'system';
  }
  return parseThemePreference(window.localStorage.getItem(THEME_STORAGE_KEY));
}

export function ThemeToggle() {
  const [preference, setPreference] = useState<ThemePreference>(readInitialPreference);

  function handleCycle() {
    const nextIndex = (CYCLE_ORDER.indexOf(preference) + 1) % CYCLE_ORDER.length;
    const next = CYCLE_ORDER[nextIndex] ?? 'system';
    setPreference(next);
    applyThemePreference(next);
  }

  return (
    <Button
      variant="outline"
      size="icon"
      onClick={handleCycle}
      aria-label={LABELS[preference]}
      title={LABELS[preference]}
    >
      {preference === 'light' ? <Sun className="size-4 text-amber-500" /> : null}
      {preference === 'dark' ? <Moon className="size-4 text-violet-400" /> : null}
      {preference === 'system' ? <Monitor className="size-4 text-secondary" /> : null}
    </Button>
  );
}
