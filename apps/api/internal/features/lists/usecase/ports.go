// Package listsuc implements pure application use cases for the lists Bounded Context.
package listsuc

import (
	"context"

	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

// TaskCounts aggregates total and completed task counts for a single list.
type TaskCounts struct {
	Total     int
	Completed int
}

// TaskCountsReader is the CQRS read-model port consumed by listsuc to enrich list summaries
// without cross-feature imports or cross-table SQL joins.
type TaskCountsReader interface {
	CountByListIDs(ctx context.Context, listIDs []domainid.ListID) (map[domainid.ListID]TaskCounts, error)
}
