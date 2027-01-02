export const DEFAULT_AUTHENTICATED_PATH = '/lists';
const SYNTHETIC_ORIGIN = 'https://app.invalid';

function hasControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

function isAllowedAuthenticatedPath(pathname: string): boolean {
  return pathname === '/lists' || pathname.startsWith('/lists/');
}

/**
 * Validates post-login redirect targets strictly via WHATWG URL parsing,
 * blocking open redirects, backslashes (`/\evil.com`), protocol-relative URLs,
 * control characters, and paths outside `/lists` or `/lists/...`.
 */
export function parseSafeRedirectPath(raw: string | null | undefined): string {
  if (!raw) {
    return DEFAULT_AUTHENTICATED_PATH;
  }
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.includes('\\') ||
    hasControlChar(trimmed)
  ) {
    return DEFAULT_AUTHENTICATED_PATH;
  }
  const parsed = new URL(trimmed, SYNTHETIC_ORIGIN);
  if (parsed.origin !== SYNTHETIC_ORIGIN || !isAllowedAuthenticatedPath(parsed.pathname)) {
    return DEFAULT_AUTHENTICATED_PATH;
  }
  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}
