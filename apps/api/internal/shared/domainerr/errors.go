// Package domainerr defines semantic domain errors without HTTP or infrastructure coupling.
package domainerr

import "errors"

// Code is a stable UPPER_SNAKE_CASE identifier for a domain or edge error.
type Code string

// Kind classifies a domain error semantically without embedding HTTP status codes.
type Kind uint8

const (
	// KindInvalidInput represents a domain validation or invariant violation.
	KindInvalidInput Kind = iota + 1
	// KindUnauthenticated represents missing, invalid, or expired credentials.
	KindUnauthenticated
	// KindForbidden represents an authenticated actor lacking permission.
	KindForbidden
	// KindNotFound represents an entity not found (or hidden for anti-enumeration).
	KindNotFound
	// KindUnavailable represents a transient upstream or backing service failure.
	KindUnavailable
)

// Shared base domain error codes emitted by the Shared Kernel.
const (
	CodeInvalidID       Code = "INVALID_ID"
	CodeInvalidUserID   Code = "INVALID_USER_ID"
	CodeInvalidPosition Code = "INVALID_POSITION"
)

// BaseErrorCodes returns a copy of all domain error codes owned by the Shared Kernel.
func BaseErrorCodes() []Code {
	return []Code{
		CodeInvalidID,
		CodeInvalidUserID,
		CodeInvalidPosition,
	}
}

// Error is a structured semantic error emitted by domain and usecase layers.
type Error struct {
	Code    Code
	Kind    Kind
	Message string
}

// Error implements the error interface.
func (e *Error) Error() string {
	if e.Message == "" {
		return string(e.Code)
	}
	return string(e.Code) + ": " + e.Message
}

// Is allows matching domain errors with errors.Is by Code and Kind.
func (e *Error) Is(target error) bool {
	var other *Error
	if !errors.As(target, &other) {
		return false
	}
	return e.Code == other.Code && e.Kind == other.Kind
}

// InvalidInput constructs a KindInvalidInput domain error.
func InvalidInput(code Code, message string) *Error {
	return &Error{Code: code, Kind: KindInvalidInput, Message: message}
}

// Unauthenticated constructs a KindUnauthenticated domain error.
func Unauthenticated(code Code, message string) *Error {
	return &Error{Code: code, Kind: KindUnauthenticated, Message: message}
}

// Forbidden constructs a KindForbidden domain error.
func Forbidden(code Code, message string) *Error {
	return &Error{Code: code, Kind: KindForbidden, Message: message}
}

// NotFound constructs a KindNotFound domain error.
func NotFound(code Code, message string) *Error {
	return &Error{Code: code, Kind: KindNotFound, Message: message}
}

// Unavailable constructs a KindUnavailable domain error.
func Unavailable(code Code, message string) *Error {
	return &Error{Code: code, Kind: KindUnavailable, Message: message}
}
