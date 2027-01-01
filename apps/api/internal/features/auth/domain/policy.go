package authdomain

import (
	"strings"
	"time"

	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
)

const (
	// MaxAuthAge is the maximum age allowed for an ID token's auth_time when minting a session cookie.
	MaxAuthAge = 5 * time.Minute
	// MaxFutureAuthSkew allows slight clock drift between Firebase Auth servers and Cloud Run.
	MaxFutureAuthSkew = time.Minute
	// SessionTTL is the fixed 7-day lifetime of the HttpOnly Firebase Session Cookie.
	SessionTTL = 7 * 24 * time.Hour
)

// ValidateForSession enforces freshness and provider-specific verification policies before creating a session.
func ValidateForSession(identity VerifiedIdentity, now time.Time) error {
	nowUTC := now.UTC()
	authTime := identity.AuthTime()
	if authTime.IsZero() || nowUTC.Sub(authTime) > MaxAuthAge || authTime.Sub(nowUTC) > MaxFutureAuthSkew {
		return domainerr.Unauthenticated(CodeInvalidAuthToken, "authentication token is expired or too old")
	}
	if strings.TrimSpace(identity.Email()) == "" {
		return domainerr.Unauthenticated(CodeInvalidAuthToken, "account must provide an email address")
	}
	if identity.Provider() == ProviderGoogle && !identity.EmailVerified() {
		return domainerr.Forbidden(CodeEmailNotVerified, "Google account email address must be verified")
	}
	return nil
}

// ResolveDisplayName deterministically chooses the user's display name:
// trimmed requestedName -> provider claimName -> email local-part, safely truncated to 80 UTF-8 runes.
func ResolveDisplayName(requestedName string, identity VerifiedIdentity, email Email) (DisplayName, error) {
	if trimmed := strings.TrimSpace(requestedName); trimmed != "" {
		return NewDisplayName(trimmed)
	}
	if trimmed := strings.TrimSpace(identity.ClaimName()); trimmed != "" {
		return NewDisplayName(truncateRunes(trimmed, MaxDisplayNameRunes))
	}
	return NewDisplayName(truncateRunes(email.LocalPart(), MaxDisplayNameRunes))
}

func truncateRunes(s string, maxRunes int) string {
	runes := []rune(s)
	if len(runes) <= maxRunes {
		return s
	}
	return string(runes[:maxRunes])
}
