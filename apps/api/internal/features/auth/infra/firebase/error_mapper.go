package authfirebase

import (
	"context"
	"errors"
	"net"
	"strings"

	fbauth "firebase.google.com/go/v4/auth"

	authdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/auth/domain"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
)

const codeUpstreamUnavailable domainerr.Code = "UPSTREAM_UNAVAILABLE"

func mapVerifyIDTokenError(err error) error {
	if isTransientFirebaseError(err) {
		return domainerr.Unavailable(codeUpstreamUnavailable, "authentication service is temporarily unavailable")
	}
	return domainerr.Unauthenticated(authdomain.CodeInvalidAuthToken, "invalid or revoked authentication token")
}

func mapVerifySessionError(err error) error {
	if isTransientFirebaseError(err) {
		return domainerr.Unavailable(codeUpstreamUnavailable, "authentication service is temporarily unavailable")
	}
	return domainerr.Unauthenticated(authdomain.CodeUnauthorized, "invalid, expired, or revoked session")
}

func mapSessionCookieMintError(err error) error {
	if isTransientFirebaseError(err) {
		return domainerr.Unavailable(codeUpstreamUnavailable, "authentication service is temporarily unavailable")
	}
	return domainerr.Unauthenticated(authdomain.CodeInvalidAuthToken, "unable to mint session cookie for token")
}

func isTransientFirebaseError(err error) bool {
	if err == nil {
		return false
	}
	if errors.Is(err, context.DeadlineExceeded) || errors.Is(err, context.Canceled) {
		return true
	}
	var netErr net.Error
	if errors.As(err, &netErr) {
		return true
	}
	if fbauth.IsCertificateFetchFailed(err) {
		return true
	}
	return isTransientMessage(err)
}

func isTransientMessage(err error) bool {
	lower := strings.ToLower(err.Error())
	return strings.Contains(lower, "connection refused") ||
		strings.Contains(lower, "unexpected eof") ||
		strings.Contains(lower, "503") ||
		strings.Contains(lower, "502") ||
		strings.Contains(lower, "504")
}
