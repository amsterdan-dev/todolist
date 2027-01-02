import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

const TimezoneContext = createContext<string | null>(null);

export interface TimezoneProviderProps {
  readonly initialTimezone: string | null;
  readonly children: ReactNode;
}

function writeTimezoneCookie(tz: string): void {
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `tz=${encodeURIComponent(tz)}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}

export function TimezoneProvider({ initialTimezone, children }: TimezoneProviderProps) {
  const [timezone, setTimezone] = useState<string | null>(initialTimezone);

  useEffect(() => {
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!detected) {
      return;
    }
    if (detected !== timezone) {
      writeTimezoneCookie(detected);
      setTimezone(detected);
    }
  }, [timezone]);

  return <TimezoneContext.Provider value={timezone}>{children}</TimezoneContext.Provider>;
}

export function useTimezone(): string | null {
  return useContext(TimezoneContext);
}
