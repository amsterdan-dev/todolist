import { describe, expect, it } from 'vite-plus/test';

import { buildRobotsTxt, buildSecurityHeaders, resolveAppEnv } from './security-headers';

describe('security headers and staging robots controls', () => {
  it('resolves runtime APP_ENV safely defaulting to development', () => {
    expect(resolveAppEnv('production')).toBe('production');
    expect(resolveAppEnv('staging')).toBe('staging');
    expect(resolveAppEnv('unknown')).toBe('development');
    expect(resolveAppEnv(undefined)).toBe('development');
  });

  it('adds base headers, HSTS only for HTTPS, and X-Robots-Tag only in staging', () => {
    const devHeaders = buildSecurityHeaders({
      appEnv: 'development',
      appUrl: 'http://localhost:3000',
    });
    expect(devHeaders['X-Content-Type-Options']).toBe('nosniff');
    expect(devHeaders['X-Frame-Options']).toBe('DENY');
    expect(devHeaders['Strict-Transport-Security']).toBeUndefined();
    expect(devHeaders['X-Robots-Tag']).toBeUndefined();

    const stagingHeaders = buildSecurityHeaders({
      appEnv: 'staging',
      appUrl: 'https://staging.example.com',
    });
    expect(stagingHeaders['Strict-Transport-Security']).toContain('max-age=31536000');
    expect(stagingHeaders['X-Robots-Tag']).toBe('noindex, nofollow');

    const prodHeaders = buildSecurityHeaders({
      appEnv: 'production',
      appUrl: 'https://app.example.com',
    });
    expect(prodHeaders['Strict-Transport-Security']).toContain('max-age=31536000');
    expect(prodHeaders['X-Robots-Tag']).toBeUndefined();
  });

  it('blocks all crawlers in staging robots.txt and allows Home in production', () => {
    expect(buildRobotsTxt('staging')).toBe('User-agent: *\nDisallow: /\n');
    expect(buildRobotsTxt('production')).toContain('Allow: /');
    expect(buildRobotsTxt('production')).toContain('Disallow: /lists');
  });
});
