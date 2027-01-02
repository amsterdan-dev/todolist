//go:build integration

package taskspg_test

import (
	"context"
	"errors"
	"fmt"
	"os"
	"sync"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	tasksdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/tasks/domain"
	taskspg "github.com/amsterdan-dev/todolist/apps/api/internal/features/tasks/infra/postgres"
	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/db"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

func setupTestPool(t *testing.T) (*pgxpool.Pool, domainid.ListID, domainid.ListID) {
	t.Helper()
	dsn := os.Getenv("DATABASE_DIRECT_URL")
	if dsn == "" {
		dsn = os.Getenv("DATABASE_URL")
	}
	if dsn == "" {
		t.Fatal("DATABASE_URL or DATABASE_DIRECT_URL must be set for integration tests")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	if err := db.MigrateUp(ctx, dsn); err != nil {
		t.Fatalf("MigrateUp: %v", err)
	}
	pool, err := db.NewPool(ctx, dsn, 10)
	if err != nil {
		t.Fatalf("NewPool: %v", err)
	}
	t.Cleanup(pool.Close)

	if _, err := pool.Exec(ctx, "TRUNCATE TABLE tasks, lists, users CASCADE"); err != nil {
		t.Fatalf("truncate tables: %v", err)
	}

	now := time.Now().UTC()
	userID := "tasks-int-user"
	if _, err := pool.Exec(ctx,
		`INSERT INTO users (id, email, name, created_at, updated_at) VALUES ($1, $2, $3, $4, $5)`,
		userID, "tasks-int@example.com", "Tasks Tester", now, now,
	); err != nil {
		t.Fatalf("seed user: %v", err)
	}

	listA, _ := domainid.NewListID()
	listB, _ := domainid.NewListID()
	for idx, lid := range []domainid.ListID{listA, listB} {
		if _, err := pool.Exec(ctx,
			`INSERT INTO lists (id, user_id, title, color, illustration, position, created_at, updated_at)
			 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
			lid.UUID(), userID, fmt.Sprintf("List %d", idx), "blue", "rocket", idx, now, now,
		); err != nil {
			t.Fatalf("seed list: %v", err)
		}
	}
	return pool, listA, listB
}

func makeTask(t *testing.T, listID domainid.ListID, titleText string, posInt int, priority tasksdomain.Priority, descText, dueText *string) *tasksdomain.TodoTask {
	t.Helper()
	taskID, err := domainid.NewTaskID()
	if err != nil {
		t.Fatalf("new task id: %v", err)
	}
	title, err := tasksdomain.NewTitle(titleText)
	if err != nil {
		t.Fatalf("new title: %v", err)
	}
	desc, err := tasksdomain.NewDescription(descText)
	if err != nil {
		t.Fatalf("new desc: %v", err)
	}
	due, err := tasksdomain.ParseOptionalCivilDate(dueText)
	if err != nil {
		t.Fatalf("parse due: %v", err)
	}
	pos, err := tasksdomain.NewPosition(posInt)
	if err != nil {
		t.Fatalf("new pos: %v", err)
	}
	task, err := tasksdomain.NewTodoTask(tasksdomain.TodoTaskParams{
		ID:          taskID,
		ListID:      listID,
		Title:       title,
		Description: desc,
		Priority:    priority,
		DueDate:     due,
		Position:    pos,
		Now:         time.Now().UTC().Truncate(time.Microsecond),
	})
	if err != nil {
		t.Fatalf("NewTodoTask: %v", err)
	}
	return task
}

func TestTaskRepositoryCRUDFiltersReorderCountsFKAndCascade(t *testing.T) {
	pool, listA, listB := setupTestPool(t)
	ctx := context.Background()
	repo := taskspg.NewTaskRepository(pool)
	countsQuery := taskspg.NewTaskCountsQuery(pool)
	txMgr := db.NewPostgresTransactor(pool)

	// 1. db.RequireTx fail-fast outside transaction
	if _, err := repo.LockListOrdering(ctx, listA); !errors.Is(err, db.ErrTxRequired) {
		t.Fatalf("expected ErrTxRequired on LockListOrdering, got %v", err)
	}
	if _, err := repo.LockListTaskIDs(ctx, listA); !errors.Is(err, db.ErrTxRequired) {
		t.Fatalf("expected ErrTxRequired on LockListTaskIDs, got %v", err)
	}
	if err := repo.SaveOrder(ctx, listA, nil, time.Now().UTC()); !errors.Is(err, db.ErrTxRequired) {
		t.Fatalf("expected ErrTxRequired on SaveOrder, got %v", err)
	}

	// 2. FK 23503 -> tasksdomain.ErrListNotFound
	ghostListID, _ := domainid.NewListID()
	ghostTask := makeTask(t, ghostListID, "Ghost", 0, tasksdomain.PriorityLow, nil, nil)
	if _, err := repo.Create(ctx, ghostTask); !errors.Is(err, tasksdomain.ErrListNotFound) {
		t.Fatalf("expected ErrListNotFound on FK 23503, got %v", err)
	}

	// 3. Create with description + civil due date, then FindByID and FindByList with filters
	desc1 := "Revisar contratos OpenAPI"
	due1 := "2027-04-15"
	t1, err := repo.Create(ctx, makeTask(t, listA, "Tarefa 1", 0, tasksdomain.PriorityHigh, &desc1, &due1))
	if err != nil {
		t.Fatalf("Create t1: %v", err)
	}
	t2, err := repo.Create(ctx, makeTask(t, listA, "Tarefa 2", 1, tasksdomain.PriorityLow, nil, nil))
	if err != nil {
		t.Fatalf("Create t2: %v", err)
	}
	if t1.Description() == nil || t1.Description().String() != desc1 || t1.DueDate() == nil || t1.DueDate().String() != due1 {
		t.Fatalf("roundtrip mismatch for nullable fields on t1")
	}

	loaded, err := repo.FindByID(ctx, t1.ID())
	if err != nil || loaded.ID() != t1.ID() || loaded.DueDate().String() != due1 {
		t.Fatalf("FindByID mismatch: %v, err=%v", loaded, err)
	}

	// 4. PUT clears description & dueDate to NULL, and toggle sets completed_at
	editedTitle, _ := tasksdomain.NewTitle("Tarefa 1 Limpa")
	if err := loaded.UpdateDetails(editedTitle, nil, tasksdomain.PriorityMedium, nil, time.Now().UTC()); err != nil {
		t.Fatalf("UpdateDetails: %v", err)
	}
	if err := loaded.Complete(time.Now().UTC()); err != nil {
		t.Fatalf("Complete: %v", err)
	}
	updated, err := repo.Update(ctx, loaded)
	if err != nil {
		t.Fatalf("Update: %v", err)
	}
	if updated.Description() != nil || updated.DueDate() != nil || updated.Status() != tasksdomain.StatusCompleted || updated.CompletedAt() == nil {
		t.Fatalf("expected cleared nullable fields and completed status, got %+v", updated)
	}

	// Filter by status=completed and priority=medium
	stCompleted := tasksdomain.StatusCompleted
	prMedium := tasksdomain.PriorityMedium
	filtered, err := repo.FindByList(ctx, listA, tasksdomain.TaskFilter{Status: &stCompleted, Priority: &prMedium})
	if err != nil || len(filtered) != 1 || filtered[0].ID() != t1.ID() {
		t.Fatalf("expected 1 filtered task, got %d, err=%v", len(filtered), err)
	}

	// 5. CQRS TaskCountsQuery batch counts across listA (2 total, 1 completed) and listB (0)
	counts, err := countsQuery.CountByListIDs(ctx, []domainid.ListID{listA, listB})
	if err != nil {
		t.Fatalf("CountByListIDs: %v", err)
	}
	if counts[listA].Total != 2 || counts[listA].Completed != 1 {
		t.Fatalf("unexpected counts for listA: %+v", counts[listA])
	}
	if counts[listB].Total != 0 || counts[listB].Completed != 0 {
		t.Fatalf("unexpected counts for listB: %+v", counts[listB])
	}

	// 6. Atomic 2x unnest reorder inside PostgresTransactor
	if err := txMgr.WithinTx(ctx, func(txCtx context.Context) error {
		existing, lockErr := repo.LockListTaskIDs(txCtx, listA)
		if lockErr != nil {
			return lockErr
		}
		plan, planErr := tasksdomain.BuildReorderPlan(existing, []domainid.TaskID{t2.ID(), t1.ID()})
		if planErr != nil {
			return planErr
		}
		return repo.SaveOrder(txCtx, listA, plan, time.Now().UTC())
	}); err != nil {
		t.Fatalf("SaveOrder: %v", err)
	}
	reordered, err := repo.FindByList(ctx, listA, tasksdomain.TaskFilter{})
	if err != nil || len(reordered) != 2 || reordered[0].ID() != t2.ID() || reordered[1].ID() != t1.ID() {
		t.Fatalf("reorder order mismatch: %+v, err=%v", reordered, err)
	}

	// 7. Delete and verify ON DELETE CASCADE on list removal
	if err := repo.Delete(ctx, t2.ID()); err != nil {
		t.Fatalf("Delete t2: %v", err)
	}
	if err := repo.Delete(ctx, t2.ID()); !errors.Is(err, tasksdomain.ErrTaskNotFound) {
		t.Fatalf("expected ErrTaskNotFound on second delete, got %v", err)
	}
	if _, err := pool.Exec(ctx, "DELETE FROM lists WHERE id = $1", listA.UUID()); err != nil {
		t.Fatalf("delete listA: %v", err)
	}
	if _, err := repo.FindByID(ctx, t1.ID()); !errors.Is(err, tasksdomain.ErrTaskNotFound) {
		t.Fatalf("expected ON DELETE CASCADE to remove t1, got %v", err)
	}
}

func TestTaskRepositoryConcurrencyAdvisoryLockAnd500Cap(t *testing.T) {
	pool, listA, listB := setupTestPool(t)
	ctx := context.Background()
	repo := taskspg.NewTaskRepository(pool)
	txMgr := db.NewPostgresTransactor(pool)

	// Concurrent creations under pg_advisory_xact_lock must produce dense unique positions 0..9
	const workers = 10
	var wg sync.WaitGroup
	errCh := make(chan error, workers)
	for i := range workers {
		wg.Add(1)
		go func(idx int) {
			defer wg.Done()
			errCh <- txMgr.WithinTx(ctx, func(txCtx context.Context) error {
				state, err := repo.LockListOrdering(txCtx, listA)
				if err != nil {
					return err
				}
				task := makeTask(t, listA, fmt.Sprintf("Concurrent %d", idx), state.NextPosition.Int(), tasksdomain.PriorityMedium, nil, nil)
				_, err = repo.Create(txCtx, task)
				return err
			})
		}(i)
	}
	wg.Wait()
	close(errCh)
	for err := range errCh {
		if err != nil {
			t.Fatalf("concurrent create failed: %v", err)
		}
	}

	all, err := repo.FindByList(ctx, listA, tasksdomain.TaskFilter{})
	if err != nil || len(all) != workers {
		t.Fatalf("expected %d concurrent tasks, got %d, err=%v", workers, len(all), err)
	}
	for i, item := range all {
		if item.Position().Int() != i {
			t.Fatalf("expected dense position %d, got %d", i, item.Position().Int())
		}
	}

	// Verify 500-task cap on listB via fast bulk insert + LockListOrdering + EnsureWithinLimit
	now := time.Now().UTC()
	if _, err := pool.Exec(ctx, `
		INSERT INTO tasks (id, list_id, title, status, priority, position, created_at, updated_at)
		SELECT gen_random_uuid(), $1, 'Task ' || g, 'pending', 'medium', g, $2, $2
		FROM generate_series(0, 499) AS g
	`, listB.UUID(), now); err != nil {
		t.Fatalf("bulk insert 500 tasks: %v", err)
	}
	err = txMgr.WithinTx(ctx, func(txCtx context.Context) error {
		state, lockErr := repo.LockListOrdering(txCtx, listB)
		if lockErr != nil {
			return lockErr
		}
		if state.Count != 500 || state.NextPosition.Int() != 500 {
			return fmt.Errorf("unexpected state: %+v", state)
		}
		return tasksdomain.EnsureWithinLimit(state.Count)
	})
	if !errors.Is(err, domainerr.InvalidInput(tasksdomain.CodeTaskLimitReached, "")) {
		t.Fatalf("expected TASK_LIMIT_REACHED at 500 tasks, got %v", err)
	}
}
