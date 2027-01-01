// Package authctx carries the authenticated UserID through context.Context across HTTP and platform boundaries.
package authctx

import (
	"context"

	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

type userIDKey struct{}

// WithUserID stores an authenticated UserID inside ctx.
func WithUserID(ctx context.Context, id domainid.UserID) context.Context {
	return context.WithValue(ctx, userIDKey{}, id)
}

// UserID extracts the authenticated UserID from ctx, reporting false if missing or zero.
func UserID(ctx context.Context) (domainid.UserID, bool) {
	if ctx == nil {
		return domainid.UserID{}, false
	}
	id, ok := ctx.Value(userIDKey{}).(domainid.UserID)
	if !ok || id.IsZero() {
		return domainid.UserID{}, false
	}
	return id, true
}

// MustUserID returns the authenticated UserID from ctx or panics if absent.
func MustUserID(ctx context.Context) domainid.UserID {
	id, ok := UserID(ctx)
	if !ok {
		panic("authctx: authenticated user ID not found in context")
	}
	return id
}
