package app

import (
	"context"

	listsuc "github.com/amsterdan-dev/todolist/apps/api/internal/features/lists/usecase"
	taskspg "github.com/amsterdan-dev/todolist/apps/api/internal/features/tasks/infra/postgres"
	tasksuc "github.com/amsterdan-dev/todolist/apps/api/internal/features/tasks/usecase"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

// Compile-time assertions proving cross-context ports stay decoupled and satisfied only in the Composition Root.
var (
	_ listsuc.TaskCountsReader     = (*taskCountsAdapter)(nil)
	_ tasksuc.ListOwnershipChecker = (*listsuc.CheckListOwnership)(nil)
)

type taskCountsSource interface {
	CountByListIDs(ctx context.Context, listIDs []domainid.ListID) (map[domainid.ListID]taskspg.TaskCounts, error)
}

type taskCountsAdapter struct {
	source taskCountsSource
}

// NewTaskCountsAdapter adapts taskspg.TaskCountsQuery to listsuc.TaskCountsReader without coupling features.
func NewTaskCountsAdapter(source taskCountsSource) listsuc.TaskCountsReader {
	return &taskCountsAdapter{source: source}
}

func (a *taskCountsAdapter) CountByListIDs(
	ctx context.Context,
	listIDs []domainid.ListID,
) (map[domainid.ListID]listsuc.TaskCounts, error) {
	if a.source == nil {
		return map[domainid.ListID]listsuc.TaskCounts{}, nil
	}
	raw, err := a.source.CountByListIDs(ctx, listIDs)
	if err != nil {
		return nil, err
	}
	out := make(map[domainid.ListID]listsuc.TaskCounts, len(raw))
	for id, c := range raw {
		out[id] = listsuc.TaskCounts{
			Total:     c.Total,
			Completed: c.Completed,
		}
	}
	return out, nil
}
