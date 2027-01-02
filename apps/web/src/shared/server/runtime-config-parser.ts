import { z } from 'zod';
import { loadServerEnv, type FirebasePublicConfig } from './env';

export type ThemePreference = 'light' | 'dark' | 'system';

export interface RuntimeConfig {
  readonly appEnv: 'development' | 'staging' | 'production';
  readonly tz: string | null;
  readonly theme: ThemePreference;
  readonly firebase: FirebasePublicConfig;
}

const themeSchema = z.enum(['light', 'dark', 'system']);

export function parseThemeCookie(raw: string | undefined): ThemePreference {
  const parsed = themeSchema.safeParse(raw?.trim().toLowerCase());
  return parsed.success ? parsed.data : 'system';
}

export function parseTimezoneCookie(raw: string | undefined): string | null {
  if (!raw) {
    return null;
  }
  const candidate = raw.trim();
  if (candidate === '') {
    return null;
  }
  try {
    Intl.DateTimeFormat('en-US', { timeZone: candidate });
    return candidate;
  } catch {
    return null;
  }
}

export function resolveRuntimeConfig(
  envSource: Record<string, string | undefined>,
  cookies: { readonly tz?: string; readonly theme?: string },
): RuntimeConfig {
  const env = loadServerEnv(envSource);
  return {
    appEnv: env.appEnv,
    tz: parseTimezoneCookie(cookies.tz),
    theme: parseThemeCookie(cookies.theme),
    firebase: env.firebase,
  };
}
