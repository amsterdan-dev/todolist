package app

import (
	"context"

	listsuc "github.com/amsterdan-dev/todolist/apps/api/internal/features/lists/usecase"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

// zeroTaskCountsReader is a temporary stub returning empty task counts until Subetapa 3.1
// wires taskspg.TaskCountsQuery without modifying a single line inside internal/features/lists/.
type zeroTaskCountsReader struct{}

func (zeroTaskCountsReader) CountByListIDs(
	_ context.Context,
	_ []domainid.ListID,
) (map[domainid.ListID]listsuc.TaskCounts, error) {
	return map[domainid.ListID]listsuc.TaskCounts{}, nil
}
