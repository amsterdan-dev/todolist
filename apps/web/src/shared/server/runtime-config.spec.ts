import { describe, expect, it } from 'vite-plus/test';
import {
  parseThemeCookie,
  parseTimezoneCookie,
  resolveRuntimeConfig,
} from './runtime-config-parser';

describe('runtime-config-parser', () => {
  it('validates theme allowlist and falls back to system for unknown values', () => {
    expect(parseThemeCookie('light')).toBe('light');
    expect(parseThemeCookie(' DARK ')).toBe('dark');
    expect(parseThemeCookie('system')).toBe('system');
    expect(parseThemeCookie('neon-evil')).toBe('system');
    expect(parseThemeCookie(undefined)).toBe('system');
  });

  it('validates IANA timezones via Intl and falls back to null on invalid or empty values', () => {
    expect(parseTimezoneCookie('America/Sao_Paulo')).toBe('America/Sao_Paulo');
    expect(parseTimezoneCookie('  Europe/Lisbon  ')).toBe('Europe/Lisbon');
    expect(parseTimezoneCookie('')).toBeNull();
    expect(parseTimezoneCookie('   ')).toBeNull();
    expect(parseTimezoneCookie(undefined)).toBeNull();
    expect(parseTimezoneCookie('Invalid/Zone')).toBeNull();
    expect(parseTimezoneCookie('A'.repeat(65))).toBeNull();
  });

  it('resolves complete runtime config from env and cookies without VITE_* variables', () => {
    const cfg = resolveRuntimeConfig(
      {
        APP_ENV: 'staging',
        APP_URL: 'https://staging.example.com',
        FIREBASE_PUBLIC_API_KEY: 'api-key',
        FIREBASE_PUBLIC_AUTH_DOMAIN: 'proj.firebaseapp.com',
        FIREBASE_PUBLIC_PROJECT_ID: 'proj-id',
      },
      { tz: 'America/New_York', theme: 'light' },
    );
    expect(cfg).toEqual({
      appEnv: 'staging',
      tz: 'America/New_York',
      theme: 'light',
      firebase: {
        apiKey: 'api-key',
        authDomain: 'proj.firebaseapp.com',
        projectId: 'proj-id',
        emulatorUrl: null,
      },
    });
  });
});
