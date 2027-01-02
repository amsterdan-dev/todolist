import { describe, expect, it } from 'vite-plus/test';
import { extractClientIP, UNKNOWN_CLIENT_IP_BUCKET } from './client-ip';

describe('extractClientIP', () => {
  it('returns null when TRUST_EDGE_PROXY is false', () => {
    const headers = new Headers({ 'x-forwarded-for': '203.0.113.10' });
    expect(extractClientIP(headers, false)).toBeNull();
  });

  it('returns strictly the rightmost valid IPv4 or IPv6 entry when TRUST_EDGE_PROXY is true', () => {
    expect(
      extractClientIP(new Headers({ 'x-forwarded-for': '198.51.100.1, 203.0.113.77' }), true),
    ).toBe('203.0.113.77');
    expect(
      extractClientIP(new Headers({ 'x-forwarded-for': '198.51.100.1, 2001:db8::42 ' }), true),
    ).toBe('2001:db8::42');
  });

  it('fails closed to reserved bucket without walking left when rightmost is missing or invalid', () => {
    expect(extractClientIP(new Headers(), true)).toBe(UNKNOWN_CLIENT_IP_BUCKET);
    expect(extractClientIP(new Headers({ 'x-forwarded-for': '203.0.113.10, ' }), true)).toBe(
      UNKNOWN_CLIENT_IP_BUCKET,
    );
    expect(
      extractClientIP(new Headers({ 'x-forwarded-for': '203.0.113.10, not-an-ip' }), true),
    ).toBe(UNKNOWN_CLIENT_IP_BUCKET);
  });
});
