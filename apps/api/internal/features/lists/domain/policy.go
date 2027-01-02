package listsdomain

import (
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

// MaxListsPerUser is the maximum number of lists a single user can own (coherent across create and reorder).
const MaxListsPerUser = 200

// ReorderEntry pairs a ListID with its target dense position (0..N-1).
type ReorderEntry struct {
	ID       domainid.ListID
	Position Position
}

// EnsureWithinLimit rejects creating another list once existingCount reaches MaxListsPerUser.
func EnsureWithinLimit(existingCount int) error {
	if existingCount >= MaxListsPerUser {
		return domainerr.InvalidInput(CodeListLimitReached, "maximum of 200 lists per user reached")
	}
	return nil
}

// BuildReorderPlan validates that requested is an exact bijection of existing (1..200 unique IDs)
// and returns dense zero-based target positions.
func BuildReorderPlan(existing, requested []domainid.ListID) ([]ReorderEntry, error) {
	if len(requested) == 0 || len(requested) > MaxListsPerUser || len(requested) != len(existing) {
		return nil, domainerr.InvalidInput(
			CodeInvalidListReorder,
			"orderedListIds must contain every existing list ID exactly once",
		)
	}

	existingSet := make(map[domainid.ListID]struct{}, len(existing))
	for _, id := range existing {
		existingSet[id] = struct{}{}
	}

	seen := make(map[domainid.ListID]struct{}, len(requested))
	plan := make([]ReorderEntry, 0, len(requested))
	for idx, id := range requested {
		if _, exists := existingSet[id]; !exists {
			return nil, domainerr.InvalidInput(
				CodeInvalidListReorder,
				"orderedListIds contains an unknown or unauthorized list ID",
			)
		}
		if _, dup := seen[id]; dup {
			return nil, domainerr.InvalidInput(
				CodeInvalidListReorder,
				"orderedListIds must not contain duplicate IDs",
			)
		}
		seen[id] = struct{}{}
		pos, _ := NewPosition(idx)
		plan = append(plan, ReorderEntry{ID: id, Position: pos})
	}
	return plan, nil
}
