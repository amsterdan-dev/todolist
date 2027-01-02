import net from 'node:net';

export const UNKNOWN_CLIENT_IP_BUCKET = '0.0.0.0';

function parseRightmostForwardedIp(rawHeader: string | null): string | null {
  if (!rawHeader) {
    return null;
  }
  const candidate = rawHeader.slice(rawHeader.lastIndexOf(',') + 1).trim();
  return net.isIP(candidate) === 0 ? null : candidate;
}

/**
 * Extracts the real client IP strictly from the rightmost X-Forwarded-For entry
 * when TRUST_EDGE_PROXY is enabled. Fails closed to a reserved bucket instead of
 * walking left into attacker-controlled entries.
 */
export function extractClientIP(headers: Headers, trustEdgeProxy: boolean): string | null {
  if (!trustEdgeProxy) {
    return null;
  }
  return parseRightmostForwardedIp(headers.get('x-forwarded-for')) ?? UNKNOWN_CLIENT_IP_BUCKET;
}
