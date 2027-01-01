package httpapi

import (
	"net"
	"net/http"
	"net/netip"
	"strings"
)

const (
	// HeaderClientIP carries the trusted client IP forwarded by the Same-Origin BFF proxy.
	HeaderClientIP = "X-Client-IP"

	ipv6RateLimitPrefixBits = 64
	unknownClientBucket     = "unknown"
)

// NormalizeClientIP parses a raw IP (or host:port), unmaps IPv4-in-IPv6 addresses,
// and masks IPv6 addresses to their /64 prefix to prevent per-host rate-limit bypass.
func NormalizeClientIP(raw string) (string, bool) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return "", false
	}
	host := trimmed
	if parsedHost, _, err := net.SplitHostPort(trimmed); err == nil {
		host = parsedHost
	}
	host = strings.TrimPrefix(host, "[")
	host = strings.TrimSuffix(host, "]")

	addr, err := netip.ParseAddr(host)
	if err != nil {
		return "", false
	}
	addr = addr.Unmap()
	if addr.Is6() {
		return netip.PrefixFrom(addr, ipv6RateLimitPrefixBits).Masked().String(), true
	}
	return addr.String(), true
}

// ResolveClientIP determines the rate-limit bucket key for a request without relying on chi/middleware.RealIP.
func ResolveClientIP(r *http.Request, trustEdgeProxy bool) string {
	if trustEdgeProxy {
		if normalized, ok := NormalizeClientIP(r.Header.Get(HeaderClientIP)); ok {
			return normalized
		}
	}
	if normalized, ok := NormalizeClientIP(r.RemoteAddr); ok {
		return normalized
	}
	return unknownClientBucket
}
