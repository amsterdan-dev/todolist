// Package authuc implements pure application use cases for the auth Bounded Context.
package authuc

import (
	"context"
	"time"

	authdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/auth/domain"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

// IdentityGateway is the consumer-driven ACL port satisfied structurally by authfirebase.IdentityGateway.
type IdentityGateway interface {
	VerifyIDToken(ctx context.Context, idToken string) (authdomain.VerifiedIdentity, error)
	CreateSessionCookie(ctx context.Context, idToken string, ttl time.Duration) (string, error)
	VerifySessionCookie(ctx context.Context, sessionCookie string) (domainid.UserID, error)
	RevokeSessions(ctx context.Context, userID domainid.UserID) error
	ExtractSubjectBestEffort(ctx context.Context, sessionCookie string) (domainid.UserID, bool)
}
