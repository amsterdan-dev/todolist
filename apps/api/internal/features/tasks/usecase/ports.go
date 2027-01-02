// Package tasksuc implements pure application use cases and DTOs for the Tasks Bounded Context.
package tasksuc

import (
	"context"

	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

// ListOwnershipChecker is the consumer-defined cross-context port satisfied by listsuc.CheckListOwnership
// via the Composition Root, keeping internal/features/tasks 100% decoupled from internal/features/lists.
type ListOwnershipChecker interface {
	EnsureOwned(ctx context.Context, listID domainid.ListID, userID domainid.UserID) error
}
