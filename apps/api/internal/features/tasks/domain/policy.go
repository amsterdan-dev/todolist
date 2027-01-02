package tasksdomain

import (
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

// MaxTasksPerList is the maximum number of tasks inside a single list (coherent across create and reorder).
const MaxTasksPerList = 500

// ReorderEntry pairs a TaskID with its target dense position (0..N-1).
type ReorderEntry struct {
	ID       domainid.TaskID
	Position Position
}

// EnsureWithinLimit rejects creating another task once existingCount reaches MaxTasksPerList.
func EnsureWithinLimit(existingCount int) error {
	if existingCount >= MaxTasksPerList {
		return domainerr.InvalidInput(CodeTaskLimitReached, "maximum of 500 tasks per list reached")
	}
	return nil
}

// BuildReorderPlan validates that requested is an exact bijection of existing (1..500 unique IDs)
// and returns dense zero-based target positions.
func BuildReorderPlan(existing, requested []domainid.TaskID) ([]ReorderEntry, error) {
	if len(requested) == 0 || len(requested) > MaxTasksPerList || len(requested) != len(existing) {
		return nil, domainerr.InvalidInput(
			CodeInvalidTaskReorder,
			"orderedTaskIds must contain every existing task ID in the list exactly once",
		)
	}

	existingSet := make(map[domainid.TaskID]struct{}, len(existing))
	for _, id := range existing {
		existingSet[id] = struct{}{}
	}

	seen := make(map[domainid.TaskID]struct{}, len(requested))
	plan := make([]ReorderEntry, 0, len(requested))
	for idx, id := range requested {
		if _, exists := existingSet[id]; !exists {
			return nil, domainerr.InvalidInput(
				CodeInvalidTaskReorder,
				"orderedTaskIds contains an unknown or foreign task ID",
			)
		}
		if _, dup := seen[id]; dup {
			return nil, domainerr.InvalidInput(
				CodeInvalidTaskReorder,
				"orderedTaskIds must not contain duplicate IDs",
			)
		}
		seen[id] = struct{}{}
		pos, _ := NewPosition(idx)
		plan = append(plan, ReorderEntry{ID: id, Position: pos})
	}
	return plan, nil
}
