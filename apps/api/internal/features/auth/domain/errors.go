// Package authdomain defines the pure DDD model for the auth Bounded Context.
package authdomain

import (
	"errors"

	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
)

// Domain error codes owned by the auth Bounded Context.
const (
	CodeInvalidEmail       domainerr.Code = "INVALID_EMAIL"
	CodeInvalidDisplayName domainerr.Code = "INVALID_DISPLAY_NAME"
	CodeInvalidAuthToken   domainerr.Code = "INVALID_AUTH_TOKEN" //nolint:gosec // G101: domain error code constant, not a credential
	CodeEmailNotVerified   domainerr.Code = "EMAIL_NOT_VERIFIED"
	CodeUnauthorized       domainerr.Code = "UNAUTHORIZED"
)

// ErrUserNotFound is a repository sentinel translated by usecases to UNAUTHORIZED.
var ErrUserNotFound = errors.New("auth user not found")

// ErrorCodes returns a fresh copy of all domain error codes owned by auth.
func ErrorCodes() []domainerr.Code {
	return []domainerr.Code{
		CodeInvalidEmail,
		CodeInvalidDisplayName,
		CodeInvalidAuthToken,
		CodeEmailNotVerified,
		CodeUnauthorized,
	}
}
