package authdomain

import (
	"context"

	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

// UserRepository is the Write-Side Aggregate Repository port for User.
type UserRepository interface {
	FindByID(ctx context.Context, id domainid.UserID) (*User, error)
	Upsert(ctx context.Context, user *User) (*User, error)
}
