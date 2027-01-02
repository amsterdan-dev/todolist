export type AppEnv = 'development' | 'staging' | 'production';

export interface FirebasePublicConfig {
  readonly apiKey: string;
  readonly authDomain: string;
  readonly projectId: string;
  readonly emulatorUrl: string | null;
}

export interface ServerRuntimeEnv {
  readonly appEnv: AppEnv;
  readonly appUrl: string;
  readonly appOrigin: string;
  readonly apiInternalUrl: string;
  readonly apiBaseOrigin: string;
  readonly trustEdgeProxy: boolean;
  readonly cloudRunIamAuth: boolean;
  readonly firebase: FirebasePublicConfig;
}

const DEFAULT_APP_URL = 'http://localhost:3000';
const DEFAULT_API_URL = 'http://api:8080';

function parseAppEnv(raw: string | undefined): AppEnv {
  const normalized = (raw ?? 'development').trim().toLowerCase();
  if (normalized === 'development' || normalized === 'staging' || normalized === 'production') {
    return normalized;
  }
  throw new Error(`Invalid APP_ENV value: ${raw}`);
}

function parseBool(raw: string | undefined): boolean {
  return raw?.trim().toLowerCase() === 'true';
}

function parseValidUrl(raw: string, label: string): URL {
  try {
    return new URL(raw);
  } catch {
    throw new Error(`Invalid ${label} URL: ${raw}`);
  }
}

function resolveEmulatorUrl(appEnv: AppEnv, raw: string | undefined): string | null {
  const trimmed = raw?.trim() ?? '';
  if (trimmed === '') {
    return null;
  }
  if (appEnv === 'production') {
    throw new Error('FIREBASE_AUTH_EMULATOR_PUBLIC_URL is forbidden in production');
  }
  return trimmed;
}

export function loadServerEnv(
  source: Record<string, string | undefined> = process.env,
): ServerRuntimeEnv {
  const appEnv = parseAppEnv(source.APP_ENV);
  const appUrlRaw = source.APP_URL?.trim() || DEFAULT_APP_URL;
  const apiUrlRaw = source.API_INTERNAL_URL?.trim() || DEFAULT_API_URL;
  const appParsed = parseValidUrl(appUrlRaw, 'APP_URL');
  const apiParsed = parseValidUrl(apiUrlRaw, 'API_INTERNAL_URL');

  if (appEnv !== 'development' && appParsed.protocol !== 'https:') {
    throw new Error('APP_URL must use https:// outside development');
  }

  return {
    appEnv,
    appUrl: appParsed.toString().replace(/\/$/, ''),
    appOrigin: appParsed.origin,
    apiInternalUrl: apiParsed.toString().replace(/\/$/, ''),
    apiBaseOrigin: apiParsed.origin,
    trustEdgeProxy: parseBool(source.TRUST_EDGE_PROXY),
    cloudRunIamAuth: parseBool(source.CLOUD_RUN_IAM_AUTH),
    firebase: {
      apiKey: source.FIREBASE_PUBLIC_API_KEY?.trim() ?? '',
      authDomain: source.FIREBASE_PUBLIC_AUTH_DOMAIN?.trim() ?? '',
      projectId: source.FIREBASE_PUBLIC_PROJECT_ID?.trim() ?? '',
      emulatorUrl: resolveEmulatorUrl(appEnv, source.FIREBASE_AUTH_EMULATOR_PUBLIC_URL),
    },
  };
}
