// Package domainid defines immutable strongly-typed domain identifiers.
package domainid

import (
	"strings"
	"unicode/utf8"

	"github.com/google/uuid"

	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
)

// MaxUserIDLength is the maximum length (in UTF-8 runes) accepted for a Firebase UID.
const MaxUserIDLength = 128

// UserID is an immutable identifier for an authenticated user.
type UserID struct {
	value string
}

// ParseUserID validates and constructs a UserID from a raw string.
func ParseUserID(raw string) (UserID, error) {
	trimmed := strings.TrimSpace(raw)
	runeCount := utf8.RuneCountInString(trimmed)
	if runeCount == 0 || runeCount > MaxUserIDLength {
		return UserID{}, domainerr.InvalidInput(
			domainerr.CodeInvalidUserID,
			"user ID must be between 1 and 128 characters",
		)
	}
	return UserID{value: trimmed}, nil
}

// String returns the underlying user identifier string.
func (id UserID) String() string {
	return id.value
}

// IsZero reports whether the UserID is unset.
func (id UserID) IsZero() bool {
	return id.value == ""
}

// Equal reports whether two UserID values represent the same user.
func (id UserID) Equal(other UserID) bool {
	return id.value == other.value
}

// ListID is an immutable UUIDv7-backed identifier for a TodoList aggregate.
type ListID struct {
	value uuid.UUID
}

// NewListID generates a new time-ordered UUIDv7 ListID.
func NewListID() (ListID, error) {
	u, err := uuid.NewV7()
	if err != nil {
		return ListID{}, err
	}
	return ListID{value: u}, nil
}

// ParseListID parses a UUID string into a non-nil ListID.
func ParseListID(raw string) (ListID, error) {
	u, err := uuid.Parse(strings.TrimSpace(raw))
	if err != nil {
		return ListID{}, domainerr.InvalidInput(
			domainerr.CodeInvalidID,
			"list ID must be a valid UUID",
		)
	}
	return ListIDFromUUID(u)
}

// ListIDFromUUID validates and wraps an existing non-nil UUID as a ListID.
func ListIDFromUUID(u uuid.UUID) (ListID, error) {
	if u == uuid.Nil {
		return ListID{}, domainerr.InvalidInput(
			domainerr.CodeInvalidID,
			"list ID must not be the nil UUID",
		)
	}
	return ListID{value: u}, nil
}

// UUID returns the underlying uuid.UUID value.
func (id ListID) UUID() uuid.UUID {
	return id.value
}

// String returns the canonical UUID string, or "" if the ListID is zero.
func (id ListID) String() string {
	if id.IsZero() {
		return ""
	}
	return id.value.String()
}

// IsZero reports whether the ListID is unset.
func (id ListID) IsZero() bool {
	return id.value == uuid.Nil
}

// Equal reports whether two ListID values are identical.
func (id ListID) Equal(other ListID) bool {
	return id.value == other.value
}

// TaskID is an immutable UUIDv7-backed identifier for a TodoTask aggregate.
type TaskID struct {
	value uuid.UUID
}

// NewTaskID generates a new time-ordered UUIDv7 TaskID.
func NewTaskID() (TaskID, error) {
	u, err := uuid.NewV7()
	if err != nil {
		return TaskID{}, err
	}
	return TaskID{value: u}, nil
}

// ParseTaskID parses a UUID string into a non-nil TaskID.
func ParseTaskID(raw string) (TaskID, error) {
	u, err := uuid.Parse(strings.TrimSpace(raw))
	if err != nil {
		return TaskID{}, domainerr.InvalidInput(
			domainerr.CodeInvalidID,
			"task ID must be a valid UUID",
		)
	}
	return TaskIDFromUUID(u)
}

// TaskIDFromUUID validates and wraps an existing non-nil UUID as a TaskID.
func TaskIDFromUUID(u uuid.UUID) (TaskID, error) {
	if u == uuid.Nil {
		return TaskID{}, domainerr.InvalidInput(
			domainerr.CodeInvalidID,
			"task ID must not be the nil UUID",
		)
	}
	return TaskID{value: u}, nil
}

// UUID returns the underlying uuid.UUID value.
func (id TaskID) UUID() uuid.UUID {
	return id.value
}

// String returns the canonical UUID string, or "" if the TaskID is zero.
func (id TaskID) String() string {
	if id.IsZero() {
		return ""
	}
	return id.value.String()
}

// IsZero reports whether the TaskID is unset.
func (id TaskID) IsZero() bool {
	return id.value == uuid.Nil
}

// Equal reports whether two TaskID values are identical.
func (id TaskID) Equal(other TaskID) bool {
	return id.value == other.value
}
