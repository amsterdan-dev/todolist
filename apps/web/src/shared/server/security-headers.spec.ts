import { describe, expect, it } from 'vite-plus/test';
import {
  applySecurityHeaders,
  buildCspHeader,
  buildRobotsTxt,
  generateCspNonce,
  isAuthRoute,
  resolveCanonicalHost,
} from './security-headers';

describe('security-headers', () => {
  it('generates distinct base64 nonces and detects auth routes', () => {
    const a = generateCspNonce();
    const b = generateCspNonce();
    expect(a.length).toBeGreaterThanOrEqual(20);
    expect(a).not.toBe(b);
    expect(isAuthRoute('/sign-in')).toBe(true);
    expect(isAuthRoute('/sign-up')).toBe(true);
    expect(isAuthRoute('/')).toBe(false);
    expect(isAuthRoute('/lists')).toBe(false);
  });

  it('scopes exact CSP directives strictly by route and APP_ENV', () => {
    expect(
      buildCspHeader({
        appEnv: 'production',
        pathname: '/',
        nonce: 'abc123',
        firebaseAuthDomain: 'demo.firebaseapp.com',
      }),
    ).toBe(
      [
        "default-src 'self'",
        "script-src 'self' 'nonce-abc123'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data:",
        "font-src 'self'",
        "connect-src 'self'",
        "frame-src 'none'",
        "object-src 'none'",
        "base-uri 'self'",
        "frame-ancestors 'none'",
        "form-action 'self'",
      ].join('; '),
    );

    expect(
      buildCspHeader({
        appEnv: 'development',
        pathname: '/lists',
        nonce: 'dev1',
      }),
    ).toBe(
      [
        "default-src 'self'",
        "script-src 'self' 'nonce-dev1'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data:",
        "font-src 'self'",
        "connect-src 'self' ws://localhost:3000",
        "frame-src 'none'",
        "object-src 'none'",
        "base-uri 'self'",
        "frame-ancestors 'none'",
        "form-action 'self'",
      ].join('; '),
    );

    expect(
      buildCspHeader({
        appEnv: 'production',
        pathname: '/sign-in',
        nonce: 'auth1',
        firebaseAuthDomain: ' demo.firebaseapp.com ',
      }),
    ).toBe(
      [
        "default-src 'self'",
        "script-src 'self' 'nonce-auth1' https://apis.google.com https://www.gstatic.com",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data:",
        "font-src 'self'",
        "connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://apis.google.com",
        'frame-src https://accounts.google.com https://demo.firebaseapp.com',
        "object-src 'none'",
        "base-uri 'self'",
        "frame-ancestors 'none'",
        "form-action 'self'",
      ].join('; '),
    );

    expect(
      buildCspHeader({
        appEnv: 'development',
        pathname: '/sign-up',
        nonce: 'auth2',
        firebaseAuthDomain: '   ',
      }),
    ).toBe(
      [
        "default-src 'self'",
        "script-src 'self' 'nonce-auth2' https://apis.google.com https://www.gstatic.com",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data:",
        "font-src 'self'",
        "connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://apis.google.com http://localhost:9099 http://127.0.0.1:9099 ws://localhost:3000",
        'frame-src https://accounts.google.com http://localhost:9099 http://127.0.0.1:9099',
        "object-src 'none'",
        "base-uri 'self'",
        "frame-ancestors 'none'",
        "form-action 'self'",
      ].join('; '),
    );
  });

  it('applies full security header set, HSTS outside dev, and X-Robots-Tag only in staging', () => {
    const devHeaders = new Headers();
    applySecurityHeaders(devHeaders, { appEnv: 'development', pathname: '/', nonce: 'n1' });
    expect(devHeaders.get('Cross-Origin-Opener-Policy')).toBe('same-origin-allow-popups');
    expect(devHeaders.get('X-Content-Type-Options')).toBe('nosniff');
    expect(devHeaders.get('X-Frame-Options')).toBe('DENY');
    expect(devHeaders.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(devHeaders.get('Permissions-Policy')).toBe('camera=(), microphone=(), geolocation=()');
    expect(devHeaders.get('Strict-Transport-Security')).toBeNull();
    expect(devHeaders.get('X-Robots-Tag')).toBeNull();

    const stagingHeaders = new Headers();
    applySecurityHeaders(stagingHeaders, { appEnv: 'staging', pathname: '/', nonce: 'n2' });
    expect(stagingHeaders.get('Strict-Transport-Security')).toBe(
      'max-age=31536000; includeSubDomains',
    );
    expect(stagingHeaders.get('X-Robots-Tag')).toBe('noindex, nofollow, noarchive');

    const prodHeaders = new Headers();
    applySecurityHeaders(prodHeaders, { appEnv: 'production', pathname: '/', nonce: 'n3' });
    expect(prodHeaders.get('Strict-Transport-Security')).toBe(
      'max-age=31536000; includeSubDomains',
    );
    expect(prodHeaders.get('X-Robots-Tag')).toBeNull();
  });

  it('builds robots.txt per environment and resolves legacy .a.run.app canonical redirects', () => {
    expect(buildRobotsTxt('staging')).toBe('User-agent: *\nDisallow: /\n');
    expect(buildRobotsTxt('production')).toBe(
      'User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /lists\n',
    );

    expect(
      resolveCanonicalHost(
        'GET',
        'app-123.us-east1.run.app',
        'https://app-123.us-east1.run.app/',
        'https://app-123.us-east1.run.app',
      ),
    ).toEqual({ action: 'allow' });

    expect(
      resolveCanonicalHost(
        'GET',
        null,
        'https://app-123.us-east1.run.app/',
        'https://app-123.us-east1.run.app',
      ),
    ).toEqual({ action: 'allow' });

    expect(
      resolveCanonicalHost(
        'GET',
        '  WEB-XYZ-UE.A.RUN.APP:443  ',
        'https://web-xyz-ue.a.run.app/lists?filter=open',
        'https://web-123.us-east1.run.app',
      ),
    ).toEqual({
      action: 'redirect',
      location: 'https://web-123.us-east1.run.app/lists?filter=open',
    });

    expect(
      resolveCanonicalHost(
        'HEAD',
        '  web-xyz-ue.a.run.app  ',
        'https://web-xyz-ue.a.run.app/',
        'https://web-123.us-east1.run.app',
      ),
    ).toEqual({
      action: 'redirect',
      location: 'https://web-123.us-east1.run.app/',
    });

    expect(
      resolveCanonicalHost(
        'POST',
        'web-xyz-ue.a.run.app',
        'https://web-xyz-ue.a.run.app/api/auth/session',
        'https://web-123.us-east1.run.app',
      ),
    ).toEqual({ action: 'reject' });
  });
});
