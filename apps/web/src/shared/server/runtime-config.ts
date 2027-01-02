import { createServerFn } from '@tanstack/react-start';
import { getCookie } from '@tanstack/react-start/server';
import { resolveRuntimeConfig, type RuntimeConfig } from './runtime-config-parser';

export type { RuntimeConfig, ThemePreference } from './runtime-config-parser';

export const getRuntimeConfigServerFn = createServerFn({ method: 'GET' }).handler(
  (): RuntimeConfig =>
    resolveRuntimeConfig(process.env, {
      tz: getCookie('tz'),
      theme: getCookie('theme'),
    }),
);
