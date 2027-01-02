// Package listspg implements PostgreSQL persistence for the lists Bounded Context using isolated sqlcgen.
package listspg

import (
	"context"
	"errors"
	"math"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	listsdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/lists/domain"
	"github.com/amsterdan-dev/todolist/apps/api/internal/features/lists/infra/postgres/sqlcgen"
	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/db"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

// ListRepository persists listsdomain.TodoList aggregates strictly against the lists table.
type ListRepository struct {
	pool *pgxpool.Pool
}

// NewListRepository constructs a PostgreSQL-backed ListRepository.
func NewListRepository(pool *pgxpool.Pool) *ListRepository {
	return &ListRepository{pool: pool}
}

// LockOwnerOrdering acquires a transaction-scoped advisory lock per owner and returns count + next position.
func (r *ListRepository) LockOwnerOrdering(
	ctx context.Context,
	userID domainid.UserID,
) (listsdomain.OwnerOrderingState, error) {
	tx, err := db.RequireTx(ctx)
	if err != nil {
		return listsdomain.OwnerOrderingState{}, err
	}
	q := sqlcgen.New(tx)
	if err := q.LockOwnerListsOrdering(ctx, userID.String()); err != nil {
		return listsdomain.OwnerOrderingState{}, db.TranslateError(err)
	}
	row, err := q.CountAndMaxPositionByOwner(ctx, userID.String())
	if err != nil {
		return listsdomain.OwnerOrderingState{}, db.TranslateError(err)
	}
	nextPos, err := listsdomain.NewPosition(int(row.MaxPosition) + 1)
	if err != nil {
		return listsdomain.OwnerOrderingState{}, err
	}
	return listsdomain.OwnerOrderingState{
		Count:        int(row.ListCount),
		NextPosition: nextPos,
	}, nil
}

// LockOwnerListIDs acquires the owner advisory lock and returns all persisted list IDs in order.
func (r *ListRepository) LockOwnerListIDs(
	ctx context.Context,
	userID domainid.UserID,
) ([]domainid.ListID, error) {
	tx, err := db.RequireTx(ctx)
	if err != nil {
		return nil, err
	}
	q := sqlcgen.New(tx)
	if err := q.LockOwnerListsOrdering(ctx, userID.String()); err != nil {
		return nil, db.TranslateError(err)
	}
	rows, err := q.ListIDsByOwner(ctx, userID.String())
	if err != nil {
		return nil, db.TranslateError(err)
	}
	ids := make([]domainid.ListID, 0, len(rows))
	for _, rawID := range rows {
		id, parseErr := domainid.ListIDFromUUID(rawID)
		if parseErr != nil {
			return nil, parseErr
		}
		ids = append(ids, id)
	}
	return ids, nil
}

// Create inserts a new TodoList row and returns the rehydrated aggregate.
func (r *ListRepository) Create(ctx context.Context, list *listsdomain.TodoList) (*listsdomain.TodoList, error) {
	pos, err := toInt32Position(list.Position())
	if err != nil {
		return nil, err
	}
	q := sqlcgen.New(db.ConnFromContext(ctx, r.pool))
	row, err := q.InsertList(ctx, sqlcgen.InsertListParams{
		ID:           list.ID().UUID(),
		UserID:       list.UserID().String(),
		Title:        list.Title().String(),
		Color:        string(list.Color()),
		Illustration: string(list.Illustration()),
		Position:     pos,
		CreatedAt:    list.CreatedAt(),
		UpdatedAt:    list.UpdatedAt(),
	})
	if err != nil {
		return nil, db.TranslateError(err)
	}
	return rehydrateListRow(row)
}

// FindByIDAndOwner loads a single TodoList owned by userID or returns listsdomain.ErrListNotFound.
func (r *ListRepository) FindByIDAndOwner(
	ctx context.Context,
	id domainid.ListID,
	userID domainid.UserID,
) (*listsdomain.TodoList, error) {
	q := sqlcgen.New(db.ConnFromContext(ctx, r.pool))
	row, err := q.FindListByIDAndOwner(ctx, sqlcgen.FindListByIDAndOwnerParams{
		ID:     id.UUID(),
		UserID: userID.String(),
	})
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, listsdomain.ErrListNotFound
		}
		return nil, db.TranslateError(err)
	}
	return rehydrateListRow(row)
}

// FindAllByOwner loads all TodoLists owned by userID ordered by (position ASC, created_at ASC).
func (r *ListRepository) FindAllByOwner(
	ctx context.Context,
	userID domainid.UserID,
) ([]*listsdomain.TodoList, error) {
	q := sqlcgen.New(db.ConnFromContext(ctx, r.pool))
	rows, err := q.FindAllListsByOwner(ctx, userID.String())
	if err != nil {
		return nil, db.TranslateError(err)
	}
	out := make([]*listsdomain.TodoList, 0, len(rows))
	for _, row := range rows {
		item, mapErr := rehydrateListRow(row)
		if mapErr != nil {
			return nil, mapErr
		}
		out = append(out, item)
	}
	return out, nil
}

// Update persists edited metadata fields of an owner-scoped TodoList.
func (r *ListRepository) Update(ctx context.Context, list *listsdomain.TodoList) (*listsdomain.TodoList, error) {
	q := sqlcgen.New(db.ConnFromContext(ctx, r.pool))
	row, err := q.UpdateListDetails(ctx, sqlcgen.UpdateListDetailsParams{
		ID:           list.ID().UUID(),
		UserID:       list.UserID().String(),
		Title:        list.Title().String(),
		Color:        string(list.Color()),
		Illustration: string(list.Illustration()),
		UpdatedAt:    list.UpdatedAt(),
	})
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, listsdomain.ErrListNotFound
		}
		return nil, db.TranslateError(err)
	}
	return rehydrateListRow(row)
}

// SaveOrder atomically updates list positions using PostgreSQL 2x unnest inside an active transaction.
func (r *ListRepository) SaveOrder(
	ctx context.Context,
	userID domainid.UserID,
	plan []listsdomain.ReorderEntry,
	updatedAt time.Time,
) error {
	tx, err := db.RequireTx(ctx)
	if err != nil {
		return err
	}
	ids := make([]uuid.UUID, 0, len(plan))
	positions := make([]int32, 0, len(plan))
	for _, entry := range plan {
		pos, posErr := toInt32Position(entry.Position)
		if posErr != nil {
			return posErr
		}
		ids = append(ids, entry.ID.UUID())
		positions = append(positions, pos)
	}
	q := sqlcgen.New(tx)
	if err := q.UpdateListsOrder(ctx, sqlcgen.UpdateListsOrderParams{
		UpdatedAt: updatedAt.UTC(),
		ListIds:   ids,
		Positions: positions,
		UserID:    userID.String(),
	}); err != nil {
		return db.TranslateError(err)
	}
	return nil
}

// Delete removes an owner-scoped TodoList or returns listsdomain.ErrListNotFound when absent.
func (r *ListRepository) Delete(ctx context.Context, id domainid.ListID, userID domainid.UserID) error {
	q := sqlcgen.New(db.ConnFromContext(ctx, r.pool))
	affected, err := q.DeleteListByIDAndOwner(ctx, sqlcgen.DeleteListByIDAndOwnerParams{
		ID:     id.UUID(),
		UserID: userID.String(),
	})
	if err != nil {
		return db.TranslateError(err)
	}
	if affected == 0 {
		return listsdomain.ErrListNotFound
	}
	return nil
}

// ExistsForOwner checks whether a list belongs to userID (participation in caller tx if present).
func (r *ListRepository) ExistsForOwner(
	ctx context.Context,
	id domainid.ListID,
	userID domainid.UserID,
) (bool, error) {
	q := sqlcgen.New(db.ConnFromContext(ctx, r.pool))
	exists, err := q.ExistsListForOwner(ctx, sqlcgen.ExistsListForOwnerParams{
		ID:     id.UUID(),
		UserID: userID.String(),
	})
	if err != nil {
		return false, db.TranslateError(err)
	}
	return exists, nil
}

func toInt32Position(pos listsdomain.Position) (int32, error) {
	v := pos.Int()
	if v < 0 || v > math.MaxInt32 {
		return 0, domainerr.InvalidInput(domainerr.CodeInvalidPosition, "position out of range")
	}
	return int32(v), nil
}

func rehydrateListRow(row sqlcgen.List) (*listsdomain.TodoList, error) {
	id, err := domainid.ListIDFromUUID(row.ID)
	if err != nil {
		return nil, err
	}
	uid, err := domainid.ParseUserID(row.UserID)
	if err != nil {
		return nil, err
	}
	title, err := listsdomain.NewTitle(row.Title)
	if err != nil {
		return nil, err
	}
	color, err := listsdomain.ParseColor(row.Color)
	if err != nil {
		return nil, err
	}
	illustration, err := listsdomain.ParseIllustration(row.Illustration)
	if err != nil {
		return nil, err
	}
	pos, err := listsdomain.NewPosition(int(row.Position))
	if err != nil {
		return nil, err
	}
	return listsdomain.RehydrateTodoList(listsdomain.TodoListSnapshot{
		ID:           id,
		UserID:       uid,
		Title:        title,
		Color:        color,
		Illustration: illustration,
		Position:     pos,
		CreatedAt:    row.CreatedAt,
		UpdatedAt:    row.UpdatedAt,
	})
}
