package listsuc

import (
	"context"
	"errors"

	listsdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/lists/domain"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/clock"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/tx"
)

// CreateList creates a new TodoList atomically under an owner ordering lock.
type CreateList struct {
	lists listsdomain.ListRepository
	txMgr tx.Transactor
	clk   clock.Clock
}

// NewCreateList constructs CreateList.
func NewCreateList(lists listsdomain.ListRepository, txMgr tx.Transactor, clk clock.Clock) *CreateList {
	return &CreateList{lists: lists, txMgr: txMgr, clk: clk}
}

// Execute validates inputs, locks owner ordering, checks the 200-list cap, and persists the new list.
func (u *CreateList) Execute(ctx context.Context, input CreateListInput) (ListOutput, error) {
	title, err := listsdomain.NewTitle(input.Title)
	if err != nil {
		return ListOutput{}, err
	}
	color, err := listsdomain.ParseColorOrDefault(input.Color)
	if err != nil {
		return ListOutput{}, err
	}
	illustration, err := listsdomain.ParseIllustrationOrDefault(input.Illustration)
	if err != nil {
		return ListOutput{}, err
	}
	listID, err := domainid.NewListID()
	if err != nil {
		return ListOutput{}, err
	}

	var created *listsdomain.TodoList
	err = u.txMgr.WithinTx(ctx, func(txCtx context.Context) error {
		state, lockErr := u.lists.LockOwnerOrdering(txCtx, input.UserID)
		if lockErr != nil {
			return lockErr
		}
		if limitErr := listsdomain.EnsureWithinLimit(state.Count); limitErr != nil {
			return limitErr
		}
		list, newErr := listsdomain.NewTodoList(listsdomain.TodoListParams{
			ID:           listID,
			UserID:       input.UserID,
			Title:        title,
			Color:        color,
			Illustration: illustration,
			Position:     state.NextPosition,
			Now:          u.clk.Now(),
		})
		if newErr != nil {
			return newErr
		}
		created, lockErr = u.lists.Create(txCtx, list)
		return lockErr
	})
	if err != nil {
		return ListOutput{}, err
	}
	return toListOutput(created), nil
}

// ListUserLists returns all lists owned by a user enriched with CQRS task counts.
type ListUserLists struct {
	lists  listsdomain.ListRepository
	counts TaskCountsReader
}

// NewListUserLists constructs ListUserLists.
func NewListUserLists(lists listsdomain.ListRepository, counts TaskCountsReader) *ListUserLists {
	return &ListUserLists{lists: lists, counts: counts}
}

// Execute fetches all lists for userID and enriches them via TaskCountsReader in a single batch query.
func (u *ListUserLists) Execute(ctx context.Context, userID domainid.UserID) ([]ListSummaryOutput, error) {
	items, err := u.lists.FindAllByOwner(ctx, userID)
	if err != nil {
		return nil, err
	}
	out := make([]ListSummaryOutput, 0, len(items))
	if len(items) == 0 {
		return out, nil
	}
	ids := make([]domainid.ListID, 0, len(items))
	for _, item := range items {
		ids = append(ids, item.ID())
	}
	countsByID, err := u.counts.CountByListIDs(ctx, ids)
	if err != nil {
		return nil, err
	}
	for _, item := range items {
		c := countsByID[item.ID()]
		out = append(out, ListSummaryOutput{
			ListOutput:     toListOutput(item),
			TotalTasks:     c.Total,
			CompletedTasks: c.Completed,
		})
	}
	return out, nil
}

// GetListByID returns a single owner-scoped TodoList enriched with task counts.
type GetListByID struct {
	lists  listsdomain.ListRepository
	counts TaskCountsReader
}

// NewGetListByID constructs GetListByID.
func NewGetListByID(lists listsdomain.ListRepository, counts TaskCountsReader) *GetListByID {
	return &GetListByID{lists: lists, counts: counts}
}

// Execute loads listID for userID or returns LIST_NOT_FOUND (anti-enumeration 404).
func (u *GetListByID) Execute(
	ctx context.Context,
	userID domainid.UserID,
	listID domainid.ListID,
) (ListSummaryOutput, error) {
	item, err := u.lists.FindByIDAndOwner(ctx, listID, userID)
	if err != nil {
		if errors.Is(err, listsdomain.ErrListNotFound) {
			return ListSummaryOutput{}, domainerr.NotFound(listsdomain.CodeListNotFound, "list not found")
		}
		return ListSummaryOutput{}, err
	}
	countsByID, err := u.counts.CountByListIDs(ctx, []domainid.ListID{item.ID()})
	if err != nil {
		return ListSummaryOutput{}, err
	}
	c := countsByID[item.ID()]
	return ListSummaryOutput{
		ListOutput:     toListOutput(item),
		TotalTasks:     c.Total,
		CompletedTasks: c.Completed,
	}, nil
}

// UpdateList updates all editable metadata fields of an owner-scoped TodoList.
type UpdateList struct {
	lists listsdomain.ListRepository
	clk   clock.Clock
}

// NewUpdateList constructs UpdateList.
func NewUpdateList(lists listsdomain.ListRepository, clk clock.Clock) *UpdateList {
	return &UpdateList{lists: lists, clk: clk}
}

// Execute validates inputs, loads the list, mutates details, and persists the update.
func (u *UpdateList) Execute(ctx context.Context, input UpdateListInput) (ListOutput, error) {
	title, err := listsdomain.NewTitle(input.Title)
	if err != nil {
		return ListOutput{}, err
	}
	color, err := listsdomain.ParseColor(input.Color)
	if err != nil {
		return ListOutput{}, err
	}
	illustration, err := listsdomain.ParseIllustration(input.Illustration)
	if err != nil {
		return ListOutput{}, err
	}
	item, err := u.lists.FindByIDAndOwner(ctx, input.ListID, input.UserID)
	if err != nil {
		if errors.Is(err, listsdomain.ErrListNotFound) {
			return ListOutput{}, domainerr.NotFound(listsdomain.CodeListNotFound, "list not found")
		}
		return ListOutput{}, err
	}
	if err := item.UpdateDetails(title, color, illustration, u.clk.Now()); err != nil {
		return ListOutput{}, err
	}
	updated, err := u.lists.Update(ctx, item)
	if err != nil {
		if errors.Is(err, listsdomain.ErrListNotFound) {
			return ListOutput{}, domainerr.NotFound(listsdomain.CodeListNotFound, "list not found")
		}
		return ListOutput{}, err
	}
	return toListOutput(updated), nil
}

// ReorderLists atomically reorders all lists owned by a user.
type ReorderLists struct {
	lists listsdomain.ListRepository
	txMgr tx.Transactor
	clk   clock.Clock
}

// NewReorderLists constructs ReorderLists.
func NewReorderLists(lists listsdomain.ListRepository, txMgr tx.Transactor, clk clock.Clock) *ReorderLists {
	return &ReorderLists{lists: lists, txMgr: txMgr, clk: clk}
}

// Execute validates list IDs, locks owner list IDs inside a transaction, builds a bijection plan, and saves order.
func (u *ReorderLists) Execute(ctx context.Context, input ReorderListsInput) error {
	if len(input.OrderedListIDs) == 0 || len(input.OrderedListIDs) > listsdomain.MaxListsPerUser {
		return domainerr.InvalidInput(
			listsdomain.CodeInvalidListReorder,
			"orderedListIds must contain between 1 and 200 list IDs",
		)
	}
	requested := make([]domainid.ListID, 0, len(input.OrderedListIDs))
	for _, raw := range input.OrderedListIDs {
		id, err := domainid.ParseListID(raw)
		if err != nil {
			return err
		}
		requested = append(requested, id)
	}

	return u.txMgr.WithinTx(ctx, func(txCtx context.Context) error {
		existing, err := u.lists.LockOwnerListIDs(txCtx, input.UserID)
		if err != nil {
			return err
		}
		plan, err := listsdomain.BuildReorderPlan(existing, requested)
		if err != nil {
			return err
		}
		return u.lists.SaveOrder(txCtx, input.UserID, plan, u.clk.Now())
	})
}

// DeleteList permanently removes an owner-scoped TodoList (cascading its tasks).
type DeleteList struct {
	lists listsdomain.ListRepository
}

// NewDeleteList constructs DeleteList.
func NewDeleteList(lists listsdomain.ListRepository) *DeleteList {
	return &DeleteList{lists: lists}
}

// Execute deletes listID for userID or returns LIST_NOT_FOUND.
func (u *DeleteList) Execute(ctx context.Context, userID domainid.UserID, listID domainid.ListID) error {
	err := u.lists.Delete(ctx, listID, userID)
	if err != nil {
		if errors.Is(err, listsdomain.ErrListNotFound) {
			return domainerr.NotFound(listsdomain.CodeListNotFound, "list not found")
		}
		return err
	}
	return nil
}

// CheckListOwnership verifies whether userID owns listID (reused by tasksuc via Composition Root).
type CheckListOwnership struct {
	lists listsdomain.ListRepository
}

// NewCheckListOwnership constructs CheckListOwnership.
func NewCheckListOwnership(lists listsdomain.ListRepository) *CheckListOwnership {
	return &CheckListOwnership{lists: lists}
}

// EnsureOwned returns LIST_NOT_FOUND unless listID belongs to userID.
func (u *CheckListOwnership) EnsureOwned(
	ctx context.Context,
	listID domainid.ListID,
	userID domainid.UserID,
) error {
	owned, err := u.lists.ExistsForOwner(ctx, listID, userID)
	if err != nil {
		return err
	}
	if !owned {
		return domainerr.NotFound(listsdomain.CodeListNotFound, "list not found")
	}
	return nil
}

func toListOutput(l *listsdomain.TodoList) ListOutput {
	return ListOutput{
		ID:           l.ID().String(),
		Title:        l.Title().String(),
		Color:        string(l.Color()),
		Illustration: string(l.Illustration()),
		Position:     l.Position().Int(),
		CreatedAt:    l.CreatedAt(),
		UpdatedAt:    l.UpdatedAt(),
	}
}
