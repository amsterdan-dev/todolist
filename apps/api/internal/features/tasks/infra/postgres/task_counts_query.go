package taskspg

import (
	"context"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/amsterdan-dev/todolist/apps/api/internal/features/tasks/infra/postgres/sqlcgen"
	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/db"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

// TaskCounts holds aggregated total and completed task counts for a single list.
type TaskCounts struct {
	Total     int
	Completed int
}

// TaskCountsQuery executes a single grouped CQRS read strictly against the tasks table.
type TaskCountsQuery struct {
	pool *pgxpool.Pool
}

// NewTaskCountsQuery constructs TaskCountsQuery.
func NewTaskCountsQuery(pool *pgxpool.Pool) *TaskCountsQuery {
	return &TaskCountsQuery{pool: pool}
}

// CountByListIDs returns total and completed task counts per listID in one batch query.
func (q *TaskCountsQuery) CountByListIDs(
	ctx context.Context,
	listIDs []domainid.ListID,
) (map[domainid.ListID]TaskCounts, error) {
	result := make(map[domainid.ListID]TaskCounts, len(listIDs))
	if len(listIDs) == 0 {
		return result, nil
	}
	rawIDs := make([]uuid.UUID, 0, len(listIDs))
	for _, id := range listIDs {
		rawIDs = append(rawIDs, id.UUID())
	}
	queries := sqlcgen.New(db.ConnFromContext(ctx, q.pool))
	rows, err := queries.CountTasksByListIDs(ctx, rawIDs)
	if err != nil {
		return nil, db.TranslateError(err)
	}
	for _, row := range rows {
		id, parseErr := domainid.ListIDFromUUID(row.ListID)
		if parseErr != nil {
			return nil, parseErr
		}
		result[id] = TaskCounts{
			Total:     int(row.TotalTasks),
			Completed: int(row.CompletedTasks),
		}
	}
	return result, nil
}
