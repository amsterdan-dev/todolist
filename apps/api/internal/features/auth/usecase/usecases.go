package authuc

import (
	"context"
	"errors"
	"strings"
	"time"

	authdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/auth/domain"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/clock"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

// CreateSession exchanges a fresh Firebase ID token for a persisted User and 7-day Session Cookie.
type CreateSession struct {
	users   authdomain.UserRepository
	gateway IdentityGateway
	clk     clock.Clock
}

// NewCreateSession constructs the CreateSession use case.
func NewCreateSession(users authdomain.UserRepository, gateway IdentityGateway, clk clock.Clock) *CreateSession {
	return &CreateSession{users: users, gateway: gateway, clk: clk}
}

// Execute validates the ID token, applies domain policies, upserts the user, and mints a session cookie.
func (uc *CreateSession) Execute(ctx context.Context, input CreateSessionInput) (SessionOutput, error) {
	idToken := strings.TrimSpace(input.IDToken)
	if idToken == "" {
		return SessionOutput{}, domainerr.Unauthenticated(authdomain.CodeInvalidAuthToken, "idToken is required")
	}

	identity, err := uc.gateway.VerifyIDToken(ctx, idToken)
	if err != nil {
		return SessionOutput{}, err
	}
	now := uc.clk.Now()
	if err := authdomain.ValidateForSession(identity, now); err != nil {
		return SessionOutput{}, err
	}

	user, err := buildUserForUpsert(input.Name, identity, now)
	if err != nil {
		return SessionOutput{}, err
	}
	saved, err := uc.users.Upsert(ctx, user)
	if err != nil {
		return SessionOutput{}, err
	}
	cookieValue, err := uc.gateway.CreateSessionCookie(ctx, idToken, authdomain.SessionTTL)
	if err != nil {
		return SessionOutput{}, err
	}
	return SessionOutput{
		User:          toUserOutput(saved),
		SessionCookie: cookieValue,
		MaxAgeSeconds: int(authdomain.SessionTTL.Seconds()),
	}, nil
}

func buildUserForUpsert(requestedName string, identity authdomain.VerifiedIdentity, now time.Time) (*authdomain.User, error) {
	email, err := authdomain.ParseEmail(identity.Email())
	if err != nil {
		return nil, err
	}
	displayName, err := authdomain.ResolveDisplayName(requestedName, identity, email)
	if err != nil {
		return nil, err
	}
	return authdomain.NewUser(identity.UserID(), email, displayName, now)
}

// GetCurrentUser returns the persisted profile for an authenticated user ID.
type GetCurrentUser struct {
	users authdomain.UserRepository
}

// NewGetCurrentUser constructs the GetCurrentUser use case.
func NewGetCurrentUser(users authdomain.UserRepository) *GetCurrentUser {
	return &GetCurrentUser{users: users}
}

// Execute fetches the authenticated user or returns UNAUTHORIZED when absent.
func (uc *GetCurrentUser) Execute(ctx context.Context, userID domainid.UserID) (UserOutput, error) {
	if userID.IsZero() {
		return UserOutput{}, domainerr.Unauthenticated(authdomain.CodeUnauthorized, "authentication required")
	}
	user, err := uc.users.FindByID(ctx, userID)
	if err != nil {
		if errors.Is(err, authdomain.ErrUserNotFound) {
			return UserOutput{}, domainerr.Unauthenticated(authdomain.CodeUnauthorized, "authenticated user not found")
		}
		return UserOutput{}, err
	}
	return toUserOutput(user), nil
}

// AuthenticateSession validates a session cookie and returns the authenticated UserID.
type AuthenticateSession struct {
	gateway IdentityGateway
}

// NewAuthenticateSession constructs the AuthenticateSession use case.
func NewAuthenticateSession(gateway IdentityGateway) *AuthenticateSession {
	return &AuthenticateSession{gateway: gateway}
}

// Execute validates sessionCookie via IdentityGateway.
func (uc *AuthenticateSession) Execute(ctx context.Context, sessionCookie string) (domainid.UserID, error) {
	trimmed := strings.TrimSpace(sessionCookie)
	if trimmed == "" {
		return domainid.UserID{}, domainerr.Unauthenticated(authdomain.CodeUnauthorized, "session cookie is required")
	}
	return uc.gateway.VerifySessionCookie(ctx, trimmed)
}

// SignOut performs idempotent sign-out with best-effort Firebase refresh token revocation.
type SignOut struct {
	gateway IdentityGateway
}

// NewSignOut constructs the SignOut use case.
func NewSignOut(gateway IdentityGateway) *SignOut {
	return &SignOut{gateway: gateway}
}

// Execute revokes sessions best-effort when a valid subject can be extracted, always returning nil.
func (uc *SignOut) Execute(ctx context.Context, sessionCookie string) error {
	trimmed := strings.TrimSpace(sessionCookie)
	if trimmed == "" {
		return nil
	}
	if uid, ok := uc.gateway.ExtractSubjectBestEffort(ctx, trimmed); ok {
		_ = uc.gateway.RevokeSessions(ctx, uid)
	}
	return nil
}

func toUserOutput(user *authdomain.User) UserOutput {
	return UserOutput{
		ID:    user.ID().String(),
		Name:  user.DisplayName().String(),
		Email: user.Email().String(),
	}
}
