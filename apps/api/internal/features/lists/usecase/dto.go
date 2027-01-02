package listsuc

import (
	"time"

	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

// CreateListInput carries untrusted creation parameters for CreateList.
type CreateListInput struct {
	UserID       domainid.UserID
	Title        string
	Color        string
	Illustration string
}

// UpdateListInput carries untrusted update parameters for UpdateList.
type UpdateListInput struct {
	UserID       domainid.UserID
	ListID       domainid.ListID
	Title        string
	Color        string
	Illustration string
}

// ReorderListsInput carries the requested dense list ordering for ReorderLists.
type ReorderListsInput struct {
	UserID         domainid.UserID
	OrderedListIDs []string
}

// ListOutput is the explicit application-boundary DTO for a TodoList.
type ListOutput struct {
	ID           string
	Title        string
	Color        string
	Illustration string
	Position     int
	CreatedAt    time.Time
	UpdatedAt    time.Time
}

// ListSummaryOutput enriches ListOutput with CQRS task progress counts.
type ListSummaryOutput struct {
	ListOutput
	TotalTasks     int
	CompletedTasks int
}
