export type AppRuntimeEnv = 'development' | 'staging' | 'production';

export function resolveAppEnv(rawValue = process.env.APP_ENV): AppRuntimeEnv {
  if (rawValue === 'staging' || rawValue === 'production') {
    return rawValue;
  }
  return 'development';
}

export function buildSecurityHeaders(options?: {
  appEnv?: AppRuntimeEnv;
  appUrl?: string;
}): Record<string, string> {
  const appEnv = options?.appEnv ?? resolveAppEnv();
  const appUrl = options?.appUrl ?? process.env.APP_URL ?? '';
  const headers: Record<string, string> = {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  };

  if (appUrl.startsWith('https://')) {
    headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
  }
  if (appEnv === 'staging') {
    headers['X-Robots-Tag'] = 'noindex, nofollow';
  }
  return headers;
}

export function buildRobotsTxt(appEnv = resolveAppEnv()): string {
  if (appEnv === 'staging') {
    return 'User-agent: *\nDisallow: /\n';
  }
  return 'User-agent: *\nAllow: /\nDisallow: /lists\nDisallow: /api/\nDisallow: /rpc/\n';
}
