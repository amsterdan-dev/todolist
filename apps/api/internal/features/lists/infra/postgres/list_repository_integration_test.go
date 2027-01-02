//go:build integration

package listspg_test

import (
	"context"
	"errors"
	"fmt"
	"os"
	"sync"
	"testing"
	"time"

	listsdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/lists/domain"
	listspg "github.com/amsterdan-dev/todolist/apps/api/internal/features/lists/infra/postgres"
	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/db"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

func setupIntegrationPool(t *testing.T) (*listspg.ListRepository, *db.PostgresTransactor, func(string)) {
	t.Helper()
	dsn := os.Getenv("DATABASE_DIRECT_URL")
	if dsn == "" {
		dsn = os.Getenv("DATABASE_URL")
	}
	if dsn == "" {
		t.Fatal("DATABASE_URL / DATABASE_DIRECT_URL required")
	}
	ctx := context.Background()
	if err := db.MigrateUp(ctx, dsn); err != nil {
		t.Fatalf("migrate failed: %v", err)
	}
	pool, err := db.NewPool(ctx, dsn, 5)
	if err != nil {
		t.Fatalf("new pool failed: %v", err)
	}
	t.Cleanup(pool.Close)
	if _, err := pool.Exec(ctx, "TRUNCATE TABLE users CASCADE"); err != nil {
		t.Fatalf("truncate failed: %v", err)
	}
	seedUser := func(uid string) {
		_, err := pool.Exec(
			ctx,
			`INSERT INTO users (id, email, name, created_at, updated_at) VALUES ($1, $2, $3, NOW(), NOW())`,
			uid, uid+"@example.com", "User "+uid,
		)
		if err != nil {
			t.Fatalf("seed user %s: %v", uid, err)
		}
	}
	return listspg.NewListRepository(pool), db.NewPostgresTransactor(pool), seedUser
}

func createListInTx(
	ctx context.Context,
	repo *listspg.ListRepository,
	txMgr *db.PostgresTransactor,
	uid domainid.UserID,
	rawTitle string,
) (*listsdomain.TodoList, error) {
	title, err := listsdomain.NewTitle(rawTitle)
	if err != nil {
		return nil, err
	}
	id, err := domainid.NewListID()
	if err != nil {
		return nil, err
	}
	var out *listsdomain.TodoList
	err = txMgr.WithinTx(ctx, func(txCtx context.Context) error {
		state, lockErr := repo.LockOwnerOrdering(txCtx, uid)
		if lockErr != nil {
			return lockErr
		}
		if limitErr := listsdomain.EnsureWithinLimit(state.Count); limitErr != nil {
			return limitErr
		}
		list, newErr := listsdomain.NewTodoList(listsdomain.TodoListParams{
			ID:           id,
			UserID:       uid,
			Title:        title,
			Color:        listsdomain.ColorBlue,
			Illustration: listsdomain.IllustrationRocket,
			Position:     state.NextPosition,
			Now:          time.Now().UTC(),
		})
		if newErr != nil {
			return newErr
		}
		out, lockErr = repo.Create(txCtx, list)
		return lockErr
	})
	return out, err
}

func TestListRepositoryRequireTxIsolationConcurrencyAndLimit(t *testing.T) {
	ctx := context.Background()
	repo, txMgr, seedUser := setupIntegrationPool(t)
	seedUser("owner-a")
	seedUser("owner-b")

	uidA, _ := domainid.ParseUserID("owner-a")
	uidB, _ := domainid.ParseUserID("owner-b")

	// db.RequireTx fail-fast outside transaction.
	if _, err := repo.LockOwnerOrdering(ctx, uidA); !errors.Is(err, db.ErrTxRequired) {
		t.Fatalf("LockOwnerOrdering outside tx: got %v, want ErrTxRequired", err)
	}
	if _, err := repo.LockOwnerListIDs(ctx, uidA); !errors.Is(err, db.ErrTxRequired) {
		t.Fatalf("LockOwnerListIDs outside tx: got %v, want ErrTxRequired", err)
	}
	if err := repo.SaveOrder(ctx, uidA, nil, time.Now().UTC()); !errors.Is(err, db.ErrTxRequired) {
		t.Fatalf("SaveOrder outside tx: got %v, want ErrTxRequired", err)
	}

	// Concurrent creation must produce dense unique positions 0..9 under advisory lock.
	const concurrentN = 10
	var wg sync.WaitGroup
	errCh := make(chan error, concurrentN)
	for i := range concurrentN {
		wg.Add(1)
		go func(idx int) {
			defer wg.Done()
			_, err := createListInTx(ctx, repo, txMgr, uidA, fmt.Sprintf("Concurrent %d", idx))
			errCh <- err
		}(i)
	}
	wg.Wait()
	close(errCh)
	for err := range errCh {
		if err != nil {
			t.Fatalf("concurrent create failed: %v", err)
		}
	}

	allA, err := repo.FindAllByOwner(ctx, uidA)
	if err != nil || len(allA) != concurrentN {
		t.Fatalf("expected %d lists, got %d err=%v", concurrentN, len(allA), err)
	}
	for i, item := range allA {
		if item.Position().Int() != i {
			t.Fatalf("expected dense position %d, got %d", i, item.Position().Int())
		}
	}

	// Anti-enumeration isolation: owner-b cannot read, own, or delete owner-a's list.
	first := allA[0]
	if _, err := repo.FindByIDAndOwner(ctx, first.ID(), uidB); !errors.Is(err, listsdomain.ErrListNotFound) {
		t.Fatalf("expected ErrListNotFound for foreign FindByIDAndOwner, got %v", err)
	}
	ownedByB, err := repo.ExistsForOwner(ctx, first.ID(), uidB)
	if err != nil || ownedByB {
		t.Fatalf("expected false ExistsForOwner for owner-b, got (%v, %v)", ownedByB, err)
	}
	ownedByA, err := repo.ExistsForOwner(ctx, first.ID(), uidA)
	if err != nil || !ownedByA {
		t.Fatalf("expected true ExistsForOwner for owner-a, got (%v, %v)", ownedByA, err)
	}

	// Update metadata.
	newTitle, _ := listsdomain.NewTitle("Renamed")
	if err := first.UpdateDetails(newTitle, listsdomain.ColorViolet, listsdomain.IllustrationPaperPlane, time.Now().UTC()); err != nil {
		t.Fatalf("UpdateDetails: %v", err)
	}
	updated, err := repo.Update(ctx, first)
	if err != nil || updated.Title().String() != "Renamed" || updated.Color() != listsdomain.ColorViolet {
		t.Fatalf("update failed: %+v err=%v", updated, err)
	}

	// Atomic 2x unnest reorder.
	reversed := make([]domainid.ListID, 0, len(allA))
	for i := len(allA) - 1; i >= 0; i-- {
		reversed = append(reversed, allA[i].ID())
	}
	if err := txMgr.WithinTx(ctx, func(txCtx context.Context) error {
		existing, lockErr := repo.LockOwnerListIDs(txCtx, uidA)
		if lockErr != nil {
			return lockErr
		}
		plan, planErr := listsdomain.BuildReorderPlan(existing, reversed)
		if planErr != nil {
			return planErr
		}
		return repo.SaveOrder(txCtx, uidA, plan, time.Now().UTC())
	}); err != nil {
		t.Fatalf("reorder failed: %v", err)
	}
	afterReorder, err := repo.FindAllByOwner(ctx, uidA)
	if err != nil || !afterReorder[0].ID().Equal(reversed[0]) || !afterReorder[len(afterReorder)-1].ID().Equal(reversed[len(reversed)-1]) {
		t.Fatalf("order mismatch after reorder")
	}

	// Delete + verify ErrListNotFound on repeat.
	if err := repo.Delete(ctx, first.ID(), uidA); err != nil {
		t.Fatalf("delete failed: %v", err)
	}
	if err := repo.Delete(ctx, first.ID(), uidA); !errors.Is(err, listsdomain.ErrListNotFound) {
		t.Fatalf("second delete must return ErrListNotFound, got %v", err)
	}

	// Enforce 200-list cap for owner-b.
	for i := range listsdomain.MaxListsPerUser {
		if _, err := createListInTx(ctx, repo, txMgr, uidB, fmt.Sprintf("Cap %d", i)); err != nil {
			t.Fatalf("create %d failed: %v", i, err)
		}
	}
	if _, err := createListInTx(ctx, repo, txMgr, uidB, "Cap 201"); !errors.Is(err, domainerr.InvalidInput(listsdomain.CodeListLimitReached, "")) {
		t.Fatalf("expected LIST_LIMIT_REACHED on 201st list, got %v", err)
	}
}
