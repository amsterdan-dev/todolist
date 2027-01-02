// Package listsdomain defines the pure DDD model for the lists Bounded Context.
package listsdomain

import (
	"errors"

	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
)

// Domain error codes owned by the lists Bounded Context.
const (
	CodeInvalidListTitle        domainerr.Code = "INVALID_LIST_TITLE"
	CodeInvalidListColor        domainerr.Code = "INVALID_LIST_COLOR"
	CodeInvalidListIllustration domainerr.Code = "INVALID_LIST_ILLUSTRATION"
	CodeListLimitReached        domainerr.Code = "LIST_LIMIT_REACHED"
	CodeListNotFound            domainerr.Code = "LIST_NOT_FOUND"
	CodeInvalidListReorder      domainerr.Code = "INVALID_LIST_REORDER"
)

// ErrListNotFound is a repository sentinel translated by usecases to LIST_NOT_FOUND.
var ErrListNotFound = errors.New("todo list not found")

// ErrorCodes returns a fresh defensive copy of all error codes owned by lists.
func ErrorCodes() []domainerr.Code {
	return []domainerr.Code{
		CodeInvalidListTitle,
		CodeInvalidListColor,
		CodeInvalidListIllustration,
		CodeListLimitReached,
		CodeListNotFound,
		CodeInvalidListReorder,
	}
}
