package tasksdomain

import (
	"context"
	"time"

	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

// ListOrderingState captures locked task count and next append position for a single list.
type ListOrderingState struct {
	Count        int
	NextPosition Position
}

// TaskFilter holds optional filters for listing tasks within a list.
type TaskFilter struct {
	Status   *Status
	Priority *Priority
}

// TaskRepository is the write/read repository port for TodoTask aggregates owned by tasksdomain.
type TaskRepository interface {
	LockListOrdering(ctx context.Context, listID domainid.ListID) (ListOrderingState, error)
	LockListTaskIDs(ctx context.Context, listID domainid.ListID) ([]domainid.TaskID, error)
	Create(ctx context.Context, task *TodoTask) (*TodoTask, error)
	FindByID(ctx context.Context, id domainid.TaskID) (*TodoTask, error)
	FindByList(ctx context.Context, listID domainid.ListID, filter TaskFilter) ([]*TodoTask, error)
	Update(ctx context.Context, task *TodoTask) (*TodoTask, error)
	SaveOrder(ctx context.Context, listID domainid.ListID, plan []ReorderEntry, updatedAt time.Time) error
	Delete(ctx context.Context, id domainid.TaskID) error
}
