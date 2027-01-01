package authfirebase

import (
	"context"
	"time"

	fbauth "firebase.google.com/go/v4/auth"

	authdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/auth/domain"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

const firebaseVerifyTimeout = 6 * time.Second

type firebaseClient interface {
	VerifyIDTokenAndCheckRevoked(ctx context.Context, idToken string) (*fbauth.Token, error)
	SessionCookie(ctx context.Context, idToken string, expiresIn time.Duration) (string, error)
	VerifySessionCookieAndCheckRevoked(ctx context.Context, sessionCookie string) (*fbauth.Token, error)
	RevokeRefreshTokens(ctx context.Context, uid string) error
}

// IdentityGateway translates Firebase Admin Auth SDK responses into pure authdomain types.
type IdentityGateway struct {
	client  firebaseClient
	timeout time.Duration
}

// NewIdentityGateway constructs an IdentityGateway over the given firebaseClient implementation.
func NewIdentityGateway(client firebaseClient) *IdentityGateway {
	return &IdentityGateway{
		client:  client,
		timeout: firebaseVerifyTimeout,
	}
}

// VerifyIDToken validates a short-lived Firebase ID token (checking revocation) and translates claims into VerifiedIdentity.
func (g *IdentityGateway) VerifyIDToken(ctx context.Context, idToken string) (authdomain.VerifiedIdentity, error) {
	callCtx, cancel := context.WithTimeout(ctx, g.timeout)
	defer cancel()

	token, err := g.client.VerifyIDTokenAndCheckRevoked(callCtx, idToken)
	if err != nil {
		return authdomain.VerifiedIdentity{}, mapVerifyIDTokenError(err)
	}
	return tokenToVerifiedIdentity(token)
}

// CreateSessionCookie exchanges a verified Firebase ID token for a Firebase Session Cookie with the given TTL.
func (g *IdentityGateway) CreateSessionCookie(ctx context.Context, idToken string, ttl time.Duration) (string, error) {
	callCtx, cancel := context.WithTimeout(ctx, g.timeout)
	defer cancel()

	cookie, err := g.client.SessionCookie(callCtx, idToken, ttl)
	if err != nil {
		return "", mapSessionCookieMintError(err)
	}
	if cookie == "" {
		return "", domainerr.Unavailable(codeUpstreamUnavailable, "empty session cookie returned by identity provider")
	}
	return cookie, nil
}

// VerifySessionCookie verifies the HttpOnly session cookie (checking revocation) within a 6s timeout.
func (g *IdentityGateway) VerifySessionCookie(ctx context.Context, sessionCookie string) (domainid.UserID, error) {
	callCtx, cancel := context.WithTimeout(ctx, g.timeout)
	defer cancel()

	token, err := g.client.VerifySessionCookieAndCheckRevoked(callCtx, sessionCookie)
	if err != nil {
		return domainid.UserID{}, mapVerifySessionError(err)
	}
	if token == nil {
		return domainid.UserID{}, domainerr.Unauthenticated(authdomain.CodeUnauthorized, "missing session token payload")
	}
	uid, err := domainid.ParseUserID(token.UID)
	if err != nil {
		return domainid.UserID{}, domainerr.Unauthenticated(authdomain.CodeUnauthorized, "invalid user identifier in session")
	}
	return uid, nil
}

// RevokeSessions revokes Firebase refresh tokens for userID across all devices.
func (g *IdentityGateway) RevokeSessions(ctx context.Context, userID domainid.UserID) error {
	callCtx, cancel := context.WithTimeout(ctx, g.timeout)
	defer cancel()

	if err := g.client.RevokeRefreshTokens(callCtx, userID.String()); err != nil {
		return mapVerifySessionError(err)
	}
	return nil
}

// ExtractSubjectBestEffort attempts to resolve the UserID from a session cookie for best-effort sign-out revocation.
func (g *IdentityGateway) ExtractSubjectBestEffort(ctx context.Context, sessionCookie string) (domainid.UserID, bool) {
	uid, err := g.VerifySessionCookie(ctx, sessionCookie)
	if err != nil {
		return domainid.UserID{}, false
	}
	return uid, true
}

func tokenToVerifiedIdentity(token *fbauth.Token) (authdomain.VerifiedIdentity, error) {
	if token == nil {
		return authdomain.VerifiedIdentity{}, domainerr.Unauthenticated(authdomain.CodeInvalidAuthToken, "missing token payload")
	}
	uid, err := domainid.ParseUserID(token.UID)
	if err != nil {
		return authdomain.VerifiedIdentity{}, domainerr.Unauthenticated(authdomain.CodeInvalidAuthToken, "invalid subject in token")
	}

	email := stringClaim(token.Claims, "email")
	name := stringClaim(token.Claims, "name")
	emailVerified := boolClaim(token.Claims, "email_verified")
	provider := authdomain.AuthProvider(token.Firebase.SignInProvider)
	var authTime time.Time
	if token.AuthTime > 0 {
		authTime = time.Unix(token.AuthTime, 0).UTC()
	}

	return authdomain.NewVerifiedIdentity(authdomain.VerifiedIdentityParams{
		UserID:        uid,
		Email:         email,
		ClaimName:     name,
		EmailVerified: emailVerified,
		Provider:      provider,
		AuthTime:      authTime,
	})
}

func stringClaim(claims map[string]any, key string) string {
	if claims == nil {
		return ""
	}
	raw, ok := claims[key].(string)
	if !ok {
		return ""
	}
	return raw
}

func boolClaim(claims map[string]any, key string) bool {
	if claims == nil {
		return false
	}
	raw, ok := claims[key].(bool)
	if !ok {
		return false
	}
	return raw
}
