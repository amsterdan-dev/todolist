// Package taskspg implements PostgreSQL persistence and CQRS read queries for the tasks Bounded Context.
package taskspg

import (
	"context"
	"errors"
	"math"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"

	tasksdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/tasks/domain"
	"github.com/amsterdan-dev/todolist/apps/api/internal/features/tasks/infra/postgres/sqlcgen"
	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/db"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

// TaskRepository persists tasksdomain.TodoTask aggregates strictly against the tasks table.
type TaskRepository struct {
	pool *pgxpool.Pool
}

// NewTaskRepository constructs a PostgreSQL-backed TaskRepository.
func NewTaskRepository(pool *pgxpool.Pool) *TaskRepository {
	return &TaskRepository{pool: pool}
}

// LockListOrdering acquires a transaction-scoped advisory lock per list and returns count + next position.
func (r *TaskRepository) LockListOrdering(
	ctx context.Context,
	listID domainid.ListID,
) (tasksdomain.ListOrderingState, error) {
	tx, err := db.RequireTx(ctx)
	if err != nil {
		return tasksdomain.ListOrderingState{}, err
	}
	q := sqlcgen.New(tx)
	if err := q.LockListTasksOrdering(ctx, listID.String()); err != nil {
		return tasksdomain.ListOrderingState{}, db.TranslateError(err)
	}
	row, err := q.CountAndMaxPositionByList(ctx, listID.UUID())
	if err != nil {
		return tasksdomain.ListOrderingState{}, db.TranslateError(err)
	}
	nextPos, err := tasksdomain.NewPosition(int(row.MaxPosition) + 1)
	if err != nil {
		return tasksdomain.ListOrderingState{}, err
	}
	return tasksdomain.ListOrderingState{
		Count:        int(row.TaskCount),
		NextPosition: nextPos,
	}, nil
}

// LockListTaskIDs acquires the list advisory lock and returns all persisted task IDs in order.
func (r *TaskRepository) LockListTaskIDs(
	ctx context.Context,
	listID domainid.ListID,
) ([]domainid.TaskID, error) {
	tx, err := db.RequireTx(ctx)
	if err != nil {
		return nil, err
	}
	q := sqlcgen.New(tx)
	if err := q.LockListTasksOrdering(ctx, listID.String()); err != nil {
		return nil, db.TranslateError(err)
	}
	rows, err := q.TaskIDsByList(ctx, listID.UUID())
	if err != nil {
		return nil, db.TranslateError(err)
	}
	ids := make([]domainid.TaskID, 0, len(rows))
	for _, rawID := range rows {
		id, parseErr := domainid.TaskIDFromUUID(rawID)
		if parseErr != nil {
			return nil, parseErr
		}
		ids = append(ids, id)
	}
	return ids, nil
}

// Create inserts a TodoTask row, mapping PostgreSQL FK 23503 to tasksdomain.ErrListNotFound.
func (r *TaskRepository) Create(ctx context.Context, task *tasksdomain.TodoTask) (*tasksdomain.TodoTask, error) {
	pos, err := toInt32Position(task.Position())
	if err != nil {
		return nil, err
	}
	q := sqlcgen.New(db.ConnFromContext(ctx, r.pool))
	row, err := q.InsertTask(ctx, sqlcgen.InsertTaskParams{
		ID:          task.ID().UUID(),
		ListID:      task.ListID().UUID(),
		Title:       task.Title().String(),
		Description: descriptionPtr(task.Description()),
		Status:      string(task.Status()),
		Priority:    string(task.Priority()),
		DueDate:     toPGDate(task.DueDate()),
		CompletedAt: task.CompletedAt(),
		Position:    pos,
		CreatedAt:   task.CreatedAt(),
		UpdatedAt:   task.UpdatedAt(),
	})
	if err != nil {
		if db.IsForeignKeyViolation(err) {
			return nil, tasksdomain.ErrListNotFound
		}
		return nil, db.TranslateError(err)
	}
	return rehydrateTaskRow(row)
}

// FindByID loads a single TodoTask by ID or returns tasksdomain.ErrTaskNotFound.
func (r *TaskRepository) FindByID(ctx context.Context, id domainid.TaskID) (*tasksdomain.TodoTask, error) {
	q := sqlcgen.New(db.ConnFromContext(ctx, r.pool))
	row, err := q.FindTaskByID(ctx, id.UUID())
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, tasksdomain.ErrTaskNotFound
		}
		return nil, db.TranslateError(err)
	}
	return rehydrateTaskRow(row)
}

// FindByList loads tasks for listID matching optional status/priority filters ordered by position.
func (r *TaskRepository) FindByList(
	ctx context.Context,
	listID domainid.ListID,
	filter tasksdomain.TaskFilter,
) ([]*tasksdomain.TodoTask, error) {
	var statusFilter, priorityFilter *string
	if filter.Status != nil {
		s := string(*filter.Status)
		statusFilter = &s
	}
	if filter.Priority != nil {
		p := string(*filter.Priority)
		priorityFilter = &p
	}
	q := sqlcgen.New(db.ConnFromContext(ctx, r.pool))
	rows, err := q.FindTasksByList(ctx, sqlcgen.FindTasksByListParams{
		ListID:   listID.UUID(),
		Status:   statusFilter,
		Priority: priorityFilter,
	})
	if err != nil {
		return nil, db.TranslateError(err)
	}
	out := make([]*tasksdomain.TodoTask, 0, len(rows))
	for _, row := range rows {
		item, mapErr := rehydrateTaskRow(row)
		if mapErr != nil {
			return nil, mapErr
		}
		out = append(out, item)
	}
	return out, nil
}

// Update persists edited fields and status transitions of an existing TodoTask.
func (r *TaskRepository) Update(ctx context.Context, task *tasksdomain.TodoTask) (*tasksdomain.TodoTask, error) {
	q := sqlcgen.New(db.ConnFromContext(ctx, r.pool))
	row, err := q.UpdateTask(ctx, sqlcgen.UpdateTaskParams{
		ID:          task.ID().UUID(),
		Title:       task.Title().String(),
		Description: descriptionPtr(task.Description()),
		Status:      string(task.Status()),
		Priority:    string(task.Priority()),
		DueDate:     toPGDate(task.DueDate()),
		CompletedAt: task.CompletedAt(),
		UpdatedAt:   task.UpdatedAt(),
	})
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, tasksdomain.ErrTaskNotFound
		}
		return nil, db.TranslateError(err)
	}
	return rehydrateTaskRow(row)
}

// SaveOrder atomically persists dense task positions via PostgreSQL 2x unnest inside an active transaction.
func (r *TaskRepository) SaveOrder(
	ctx context.Context,
	listID domainid.ListID,
	plan []tasksdomain.ReorderEntry,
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
	if err := q.UpdateTasksOrder(ctx, sqlcgen.UpdateTasksOrderParams{
		UpdatedAt: updatedAt.UTC(),
		TaskIds:   ids,
		Positions: positions,
		ListID:    listID.UUID(),
	}); err != nil {
		return db.TranslateError(err)
	}
	return nil
}

// Delete removes a task by ID or returns tasksdomain.ErrTaskNotFound when absent.
func (r *TaskRepository) Delete(ctx context.Context, id domainid.TaskID) error {
	q := sqlcgen.New(db.ConnFromContext(ctx, r.pool))
	affected, err := q.DeleteTaskByID(ctx, id.UUID())
	if err != nil {
		return db.TranslateError(err)
	}
	if affected == 0 {
		return tasksdomain.ErrTaskNotFound
	}
	return nil
}

func toInt32Position(pos tasksdomain.Position) (int32, error) {
	v := pos.Int()
	if v < 0 || v > math.MaxInt32 {
		return 0, domainerr.InvalidInput(domainerr.CodeInvalidPosition, "position out of range")
	}
	return int32(v), nil
}

func descriptionPtr(d *tasksdomain.Description) *string {
	if d == nil {
		return nil
	}
	s := d.String()
	return &s
}

func toPGDate(d *tasksdomain.CivilDate) pgtype.Date {
	if d == nil {
		return pgtype.Date{Valid: false}
	}
	return pgtype.Date{Time: d.ToTimeUTC(), Valid: true}
}

func parseOptionalPGDate(d pgtype.Date) (*tasksdomain.CivilDate, error) {
	if !d.Valid {
		return nil, nil
	}
	parsed, err := tasksdomain.CivilDateFromTime(d.Time)
	if err != nil {
		return nil, err
	}
	return &parsed, nil
}

func rehydrateTaskRow(row sqlcgen.Task) (*tasksdomain.TodoTask, error) {
	id, err := domainid.TaskIDFromUUID(row.ID)
	if err != nil {
		return nil, err
	}
	listID, err := domainid.ListIDFromUUID(row.ListID)
	if err != nil {
		return nil, err
	}
	title, err := tasksdomain.NewTitle(row.Title)
	if err != nil {
		return nil, err
	}
	desc, err := tasksdomain.NewDescription(row.Description)
	if err != nil {
		return nil, err
	}
	status, err := tasksdomain.ParseStatus(row.Status)
	if err != nil {
		return nil, err
	}
	priority, err := tasksdomain.ParsePriority(row.Priority)
	if err != nil {
		return nil, err
	}
	dueDate, err := parseOptionalPGDate(row.DueDate)
	if err != nil {
		return nil, err
	}
	pos, err := tasksdomain.NewPosition(int(row.Position))
	if err != nil {
		return nil, err
	}
	return tasksdomain.RehydrateTodoTask(tasksdomain.TodoTaskSnapshot{
		ID: id, ListID: listID, Title: title, Description: desc, Status: status,
		Priority: priority, DueDate: dueDate, CompletedAt: row.CompletedAt,
		Position: pos, CreatedAt: row.CreatedAt, UpdatedAt: row.UpdatedAt,
	})
}
