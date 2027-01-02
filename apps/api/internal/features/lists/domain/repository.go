package listsdomain

import (
	"context"
	"time"

	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

// OwnerOrderingState holds the locked list count and next position for an owner inside a transaction.
type OwnerOrderingState struct {
	Count        int
	NextPosition Position
}

// ListRepository defines persistence operations for the TodoList aggregate.
type ListRepository interface {
	LockOwnerOrdering(ctx context.Context, userID domainid.UserID) (OwnerOrderingState, error)
	LockOwnerListIDs(ctx context.Context, userID domainid.UserID) ([]domainid.ListID, error)
	Create(ctx context.Context, list *TodoList) (*TodoList, error)
	FindByIDAndOwner(ctx context.Context, id domainid.ListID, userID domainid.UserID) (*TodoList, error)
	FindAllByOwner(ctx context.Context, userID domainid.UserID) ([]*TodoList, error)
	Update(ctx context.Context, list *TodoList) (*TodoList, error)
	SaveOrder(ctx context.Context, userID domainid.UserID, plan []ReorderEntry, updatedAt time.Time) error
	Delete(ctx context.Context, id domainid.ListID, userID domainid.UserID) error
	ExistsForOwner(ctx context.Context, id domainid.ListID, userID domainid.UserID) (bool, error)
}
