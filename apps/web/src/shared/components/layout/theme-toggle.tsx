import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '../ui/button';

export type ResolvedTheme = 'light' | 'dark';

export interface ThemeToggleProps {
  readonly initialPreference?: 'light' | 'dark' | 'system';
}

function readDomTheme(initialPreference: 'light' | 'dark' | 'system'): ResolvedTheme {
  if (initialPreference === 'dark') {
    return 'dark';
  }
  if (initialPreference === 'light') {
    return 'light';
  }
  if (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')) {
    return 'dark';
  }
  return 'light';
}

function persistThemeCookie(next: ResolvedTheme): void {
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `theme=${next}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}

export function ThemeToggle({ initialPreference = 'system' }: ThemeToggleProps) {
  const [theme, setTheme] = useState<ResolvedTheme>(() => readDomTheme(initialPreference));

  useEffect(() => {
    setTheme(readDomTheme(initialPreference));
  }, [initialPreference]);

  function handleToggle() {
    const next: ResolvedTheme = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.classList.toggle('dark', next === 'dark');
    persistThemeCookie(next);
    setTheme(next);
  }

  return (
    <Button
      type="button"
      variant="secondary"
      size="icon"
      onClick={handleToggle}
      aria-label={theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'}
      title={theme === 'dark' ? 'Tema claro' : 'Tema escuro'}
    >
      {theme === 'dark' ? (
        <Sun className="size-4 text-amber-400" aria-hidden="true" />
      ) : (
        <Moon className="size-4 text-blue-600" aria-hidden="true" />
      )}
    </Button>
  );
}
