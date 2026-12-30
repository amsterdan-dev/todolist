import { z } from 'zod';

const appEnvSchema = z.enum(['development', 'staging', 'production']);

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    APP_ENV: appEnvSchema.default('development'),
    HOST: z.string().min(1).default('::'),
    PORT: z.coerce.number().int().min(1).max(65_535).default(3001),
    LOG_LEVEL: z.string().default('info'),
    DATABASE_URL: z.string().min(1),
    APP_URL: z.url(),
    BETTER_AUTH_SECRET: z.string().min(32),
    GOOGLE_CLIENT_ID: z.string().optional().default(''),
    GOOGLE_CLIENT_SECRET: z.string().optional().default(''),
    GITHUB_CLIENT_ID: z.string().optional().default(''),
    GITHUB_CLIENT_SECRET: z.string().optional().default(''),
    ALLOW_DB_SEED: z.string().optional().default('false'),
  })
  .refine(
    (data) => Boolean(data.GOOGLE_CLIENT_ID) === Boolean(data.GOOGLE_CLIENT_SECRET),
    'GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be set together',
  )
  .refine(
    (data) => Boolean(data.GITHUB_CLIENT_ID) === Boolean(data.GITHUB_CLIENT_SECRET),
    'GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET must be set together',
  );

export type ApiEnv = z.infer<typeof envSchema>;

export function parseApiEnv(source: Record<string, string | undefined> = process.env): ApiEnv {
  return envSchema.parse(source);
}
