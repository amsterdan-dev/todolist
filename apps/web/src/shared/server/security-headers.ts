import crypto from 'node:crypto';
import type { AppEnv } from './env';

const AUTH_ROUTES = new Set(['/sign-in', '/sign-up']);
const LEGACY_CLOUD_RUN_SUFFIX = '.a.run.app';
const SAFE_REDIRECT_METHODS = new Set(['GET', 'HEAD']);

export interface SecurityHeaderOptions {
  readonly appEnv: AppEnv;
  readonly pathname: string;
  readonly nonce: string;
  readonly firebaseAuthDomain?: string;
}

export type CanonicalHostResult =
  | { readonly action: 'allow' }
  | { readonly action: 'redirect'; readonly location: string }
  | { readonly action: 'reject' };

export function generateCspNonce(): string {
  return crypto.randomBytes(16).toString('base64');
}

export function isAuthRoute(pathname: string): boolean {
  return AUTH_ROUTES.has(pathname);
}

function buildAuthConnectSources(appEnv: AppEnv): string[] {
  const sources = [
    "'self'",
    'https://identitytoolkit.googleapis.com',
    'https://securetoken.googleapis.com',
    'https://apis.google.com',
  ];
  if (appEnv === 'development') {
    sources.push('http://localhost:9099', 'http://127.0.0.1:9099', 'ws://localhost:3000');
  }
  return sources;
}

function buildAuthFrameSources(appEnv: AppEnv, authDomain?: string): string[] {
  const sources = ['https://accounts.google.com'];
  if (authDomain && authDomain.trim() !== '') {
    sources.push(`https://${authDomain.trim()}`);
  }
  if (appEnv === 'development') {
    sources.push('http://localhost:9099', 'http://127.0.0.1:9099');
  }
  return sources;
}

export function buildCspHeader(opts: SecurityHeaderOptions): string {
  const onAuthPage = isAuthRoute(opts.pathname);
  const scriptSrc = onAuthPage
    ? `'self' 'nonce-${opts.nonce}' https://apis.google.com https://www.gstatic.com`
    : `'self' 'nonce-${opts.nonce}'`;
  const connectSrc = onAuthPage
    ? buildAuthConnectSources(opts.appEnv).join(' ')
    : opts.appEnv === 'development'
      ? "'self' ws://localhost:3000"
      : "'self'";
  const frameSrc = onAuthPage
    ? buildAuthFrameSources(opts.appEnv, opts.firebaseAuthDomain).join(' ')
    : "'none'";

  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src ${connectSrc}`,
    `frame-src ${frameSrc}`,
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    "form-action 'self'",
  ].join('; ');
}

export function applySecurityHeaders(headers: Headers, opts: SecurityHeaderOptions): void {
  headers.set('Content-Security-Policy', buildCspHeader(opts));
  headers.set('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (opts.appEnv !== 'development') {
    headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  if (opts.appEnv === 'staging') {
    headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  }
}

export function buildRobotsTxt(appEnv: AppEnv): string {
  if (appEnv === 'staging') {
    return 'User-agent: *\nDisallow: /\n';
  }
  return 'User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /lists\n';
}

export function resolveCanonicalHost(
  method: string,
  hostHeader: string | null,
  rawUrl: string,
  canonicalAppUrl: string,
): CanonicalHostResult {
  if (!hostHeader) {
    return { action: 'allow' };
  }
  const trimmed = hostHeader.trim().toLowerCase();
  const colonIdx = trimmed.indexOf(':');
  const host = colonIdx >= 0 ? trimmed.slice(0, colonIdx) : trimmed;
  if (!host.endsWith(LEGACY_CLOUD_RUN_SUFFIX)) {
    return { action: 'allow' };
  }
  if (!SAFE_REDIRECT_METHODS.has(method.toUpperCase())) {
    return { action: 'reject' };
  }
  const canonical = new URL(canonicalAppUrl);
  const incoming = new URL(rawUrl, canonical.origin);
  const dest = new URL(`${incoming.pathname}${incoming.search}`, canonical.origin);
  return { action: 'redirect', location: dest.toString() };
}
