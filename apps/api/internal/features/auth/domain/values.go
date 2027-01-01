package authdomain

import (
	"strings"
	"time"
	"unicode/utf8"

	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

const (
	// MaxEmailLength is the RFC 5321 maximum length of an email address.
	MaxEmailLength = 320
	// MaxDisplayNameRunes is the maximum UTF-8 rune count of a user display name.
	MaxDisplayNameRunes = 80
)

// Email is a validated, trimmed email address value object.
type Email struct {
	value string
}

// ParseEmail validates and constructs an Email value object.
func ParseEmail(raw string) (Email, error) {
	trimmed := strings.TrimSpace(raw)
	if !isValidEmailString(trimmed) {
		return Email{}, domainerr.InvalidInput(CodeInvalidEmail, "email address is invalid")
	}
	return Email{value: trimmed}, nil
}

func isValidEmailString(trimmed string) bool {
	if trimmed == "" || len(trimmed) > MaxEmailLength || strings.ContainsAny(trimmed, " \t\r\n") {
		return false
	}
	at := strings.IndexByte(trimmed, '@')
	if at <= 0 || at != strings.LastIndexByte(trimmed, '@') {
		return false
	}
	domain := trimmed[at+1:]
	dot := strings.IndexByte(domain, '.')
	return dot > 0 && !strings.HasSuffix(domain, ".")
}

// String returns the canonical email string.
func (e Email) String() string {
	return e.value
}

// LocalPart returns the substring before '@'.
func (e Email) LocalPart() string {
	if local, _, found := strings.Cut(e.value, "@"); found {
		return local
	}
	return e.value
}

// DisplayName is a validated user display name (1..80 UTF-8 runes).
type DisplayName struct {
	value string
}

// NewDisplayName trims and validates a user display name.
func NewDisplayName(raw string) (DisplayName, error) {
	trimmed := strings.TrimSpace(raw)
	runes := utf8.RuneCountInString(trimmed)
	if runes == 0 || runes > MaxDisplayNameRunes {
		return DisplayName{}, domainerr.InvalidInput(
			CodeInvalidDisplayName,
			"display name must be between 1 and 80 characters",
		)
	}
	return DisplayName{value: trimmed}, nil
}

// String returns the trimmed display name.
func (n DisplayName) String() string {
	return n.value
}

// AuthProvider identifies the Firebase sign-in method used to authenticate the user.
type AuthProvider string

const (
	// ProviderPassword is email + password authentication.
	ProviderPassword AuthProvider = "password"
	// ProviderGoogle is Google OAuth authentication.
	ProviderGoogle AuthProvider = "google.com"
	// ProviderGitHub is GitHub OAuth authentication.
	ProviderGitHub AuthProvider = "github.com"
)

// ParseAuthProvider validates an external provider identifier into a closed AuthProvider enum.
func ParseAuthProvider(raw string) (AuthProvider, error) {
	p := AuthProvider(strings.TrimSpace(raw))
	switch p {
	case ProviderPassword, ProviderGoogle, ProviderGitHub:
		return p, nil
	default:
		return "", domainerr.Unauthenticated(CodeInvalidAuthToken, "unsupported authentication provider")
	}
}

// VerifiedIdentity is the immutable identity VO produced by the IdentityGateway ACL.
type VerifiedIdentity struct {
	userID        domainid.UserID
	email         string
	claimName     string
	emailVerified bool
	provider      AuthProvider
	authTime      time.Time
}

// VerifiedIdentityParams bundles inputs for NewVerifiedIdentity.
type VerifiedIdentityParams struct {
	UserID        domainid.UserID
	Email         string
	ClaimName     string
	EmailVerified bool
	Provider      AuthProvider
	AuthTime      time.Time
}

// NewVerifiedIdentity constructs an immutable VerifiedIdentity value object.
func NewVerifiedIdentity(params VerifiedIdentityParams) (VerifiedIdentity, error) {
	if params.UserID.IsZero() {
		return VerifiedIdentity{}, domainerr.Unauthenticated(CodeInvalidAuthToken, "missing subject in verified identity")
	}
	provider, err := ParseAuthProvider(string(params.Provider))
	if err != nil {
		return VerifiedIdentity{}, err
	}
	return VerifiedIdentity{
		userID:        params.UserID,
		email:         strings.TrimSpace(params.Email),
		claimName:     strings.TrimSpace(params.ClaimName),
		emailVerified: params.EmailVerified,
		provider:      provider,
		authTime:      params.AuthTime.UTC(),
	}, nil
}

// UserID returns the authenticated user identifier.
func (v VerifiedIdentity) UserID() domainid.UserID { return v.userID }

// Email returns the raw email claim from the identity provider.
func (v VerifiedIdentity) Email() string { return v.email }

// ClaimName returns the display name claim from the identity provider.
func (v VerifiedIdentity) ClaimName() string { return v.claimName }

// EmailVerified reports whether the provider verified the email address.
func (v VerifiedIdentity) EmailVerified() bool { return v.emailVerified }

// Provider returns the authentication provider.
func (v VerifiedIdentity) Provider() AuthProvider { return v.provider }

// AuthTime returns the UTC authentication timestamp.
func (v VerifiedIdentity) AuthTime() time.Time { return v.authTime }
