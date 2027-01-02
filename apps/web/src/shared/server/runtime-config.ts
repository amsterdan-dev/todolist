import { createServerFn } from '@tanstack/react-start';
import { getCookie } from '@tanstack/react-start/server';
import { z } from 'zod';
import { loadServerEnv, type FirebasePublicConfig } from './env';

export type ThemePreference = 'light' | 'dark' | 'system';

export interface RuntimeConfig {
  readonly appEnv: 'development' | 'staging' | 'production';
  readonly tz: string;
  readonly theme: ThemePreference;
  readonly firebase: FirebasePublicConfig;
}

const DEFAULT_TIMEZONE = 'UTC';
const themeSchema = z.enum(['light', 'dark', 'system']);

export function parseThemeCookie(raw: string | undefined): ThemePreference {
  const parsed = themeSchema.safeParse(raw?.trim().toLowerCase());
  return parsed.success ? parsed.data : 'system';
}

export function parseTimezoneCookie(raw: string | undefined): string {
  if (!raw) {
    return DEFAULT_TIMEZONE;
  }
  const candidate = raw.trim();
  try {
    Intl.DateTimeFormat('en-US', { timeZone: candidate });
    return candidate;
  } catch {
    return DEFAULT_TIMEZONE;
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

export function loadRuntimeConfigFromCookies(): RuntimeConfig {
  return resolveRuntimeConfig(process.env, {
    tz: getCookie('tz'),
    theme: getCookie('theme'),
  });
}

export const getRuntimeConfigServerFn = createServerFn({ method: 'GET' }).handler(
  loadRuntimeConfigFromCookies,
);
