package authdomain

import (
	"time"

	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

// User is the Aggregate Root of the auth Bounded Context.
type User struct {
	id          domainid.UserID
	email       Email
	displayName DisplayName
	createdAt   time.Time
	updatedAt   time.Time
}

// UserSnapshot carries raw persisted attributes for RehydrateUser.
type UserSnapshot struct {
	ID          domainid.UserID
	Email       Email
	DisplayName DisplayName
	CreatedAt   time.Time
	UpdatedAt   time.Time
}

// NewUser creates a new User aggregate at timestamp now (normalized to UTC).
func NewUser(id domainid.UserID, email Email, displayName DisplayName, now time.Time) (*User, error) {
	if id.IsZero() {
		return nil, domainerr.InvalidInput(domainerr.CodeInvalidUserID, "user ID must not be zero")
	}
	if email.String() == "" {
		return nil, domainerr.InvalidInput(CodeInvalidEmail, "email must not be empty")
	}
	if displayName.String() == "" {
		return nil, domainerr.InvalidInput(CodeInvalidDisplayName, "display name must not be empty")
	}
	ts := now.UTC()
	return &User{
		id:          id,
		email:       email,
		displayName: displayName,
		createdAt:   ts,
		updatedAt:   ts,
	}, nil
}

// RehydrateUser reconstructs an existing User aggregate from persisted storage without inventing defaults.
func RehydrateUser(snap UserSnapshot) (*User, error) {
	if snap.ID.IsZero() {
		return nil, domainerr.InvalidInput(domainerr.CodeInvalidUserID, "user ID must not be zero")
	}
	if snap.Email.String() == "" {
		return nil, domainerr.InvalidInput(CodeInvalidEmail, "email must not be empty")
	}
	if snap.DisplayName.String() == "" {
		return nil, domainerr.InvalidInput(CodeInvalidDisplayName, "display name must not be empty")
	}
	return &User{
		id:          snap.ID,
		email:       snap.Email,
		displayName: snap.DisplayName,
		createdAt:   snap.CreatedAt.UTC(),
		updatedAt:   snap.UpdatedAt.UTC(),
	}, nil
}

// SyncProfile updates email and optionally refreshes displayName when explicitly requested.
func (u *User) SyncProfile(email Email, requestedName string, now time.Time) error {
	if email.String() == "" {
		return domainerr.InvalidInput(CodeInvalidEmail, "email must not be empty")
	}
	u.email = email
	if requestedName != "" {
		parsed, err := NewDisplayName(requestedName)
		if err != nil {
			return err
		}
		u.displayName = parsed
	}
	u.updatedAt = now.UTC()
	return nil
}

// ID returns the user's immutable UserID.
func (u *User) ID() domainid.UserID { return u.id }

// Email returns the user's validated Email VO.
func (u *User) Email() Email { return u.email }

// DisplayName returns the user's validated DisplayName VO.
func (u *User) DisplayName() DisplayName { return u.displayName }

// CreatedAt returns the UTC creation timestamp.
func (u *User) CreatedAt() time.Time { return u.createdAt }

// UpdatedAt returns the UTC last-update timestamp.
func (u *User) UpdatedAt() time.Time { return u.updatedAt }
