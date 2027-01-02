package tasksuc

import (
	"time"

	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

// TaskOutput is the application-layer DTO returned to HTTP adapters for a TodoTask.
type TaskOutput struct {
	ID          string
	ListID      string
	Title       string
	Description *string
	Status      string
	Priority    string
	DueDate     *string
	CompletedAt *time.Time
	Position    int
	CreatedAt   time.Time
	UpdatedAt   time.Time
}

// CreateTaskInput carries validated user/list identity and raw payload fields to CreateTask.
type CreateTaskInput struct {
	UserID      domainid.UserID
	ListID      domainid.ListID
	Title       string
	Description *string
	Priority    string
	DueDate     *string
}

// ListTasksInput carries list scoping and optional filter criteria for ListTasksByList.
type ListTasksInput struct {
	UserID   domainid.UserID
	ListID   domainid.ListID
	Status   string
	Priority string
}

// UpdateTaskInput carries full PUT replacement fields for UpdateTask.
type UpdateTaskInput struct {
	UserID      domainid.UserID
	TaskID      domainid.TaskID
	Title       string
	Description *string
	Priority    string
	DueDate     *string
}

// ReorderTasksInput carries the complete ordered task ID sequence for a list.
type ReorderTasksInput struct {
	UserID         domainid.UserID
	ListID         domainid.ListID
	OrderedTaskIDs []string
}
