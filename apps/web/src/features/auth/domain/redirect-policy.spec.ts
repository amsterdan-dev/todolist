import { describe, expect, it } from 'vite-plus/test';
import { DEFAULT_AUTHENTICATED_PATH, parseSafeRedirectPath } from './redirect-policy';

describe('parseSafeRedirectPath (WHATWG URL anti-open-redirect)', () => {
  it('allows only /lists and /lists/... preserving query and hash', () => {
    expect(parseSafeRedirectPath('/lists')).toBe('/lists');
    expect(parseSafeRedirectPath('/lists/item//')).toBe('/lists/item//');
    expect(
      parseSafeRedirectPath('  /lists/01900000-0000-7000-8000-000000000001?status=pending#top  '),
    ).toBe('/lists/01900000-0000-7000-8000-000000000001?status=pending#top');
  });

  it('rejects external URLs, protocol-relative URLs, backslashes, controls, and non-list paths', () => {
    for (const unsafe of [
      null,
      undefined,
      '',
      '   ',
      'https://evil.com/lists',
      'https://app.invalid/lists/123',
      '//evil.com/lists',
      '//app.invalid/lists/123',
      '/\\evil.com/lists',
      '/lists/a\\b',
      '/lists\\..\\admin',
      '/lists/a\x00b',
      '/lists/a\x09b',
      '/lists/a\x1fb',
      '/lists/a\x7fb',
      '/sign-in',
      '/lists-evil',
      '/',
      '/api/lists',
      'javascript:alert(1)',
    ]) {
      expect(parseSafeRedirectPath(unsafe)).toBe(DEFAULT_AUTHENTICATED_PATH);
    }
  });
});
