//go:build integration

package authpg_test

import (
	"context"
	"errors"
	"os"
	"sync"
	"testing"
	"time"

	authdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/auth/domain"
	authpg "github.com/amsterdan-dev/todolist/apps/api/internal/features/auth/infra/postgres"
	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/db"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

func TestUserRepositoryUpsertFindAndConcurrency(t *testing.T) {
	ctx := context.Background()
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		t.Fatal("DATABASE_URL is required")
	}
	if err := db.MigrateUp(ctx, dsn); err != nil {
		t.Fatalf("MigrateUp failed: %v", err)
	}
	pool, err := db.NewPool(ctx, dsn, 5)
	if err != nil {
		t.Fatalf("NewPool failed: %v", err)
	}
	defer pool.Close()

	if _, err := pool.Exec(ctx, "TRUNCATE TABLE users CASCADE"); err != nil {
		t.Fatalf("truncate failed: %v", err)
	}

	repo := authpg.NewUserRepository(pool)
	uid, _ := domainid.ParseUserID("fb-uid-pg-1")

	if _, err := repo.FindByID(ctx, uid); !errors.Is(err, authdomain.ErrUserNotFound) {
		t.Fatalf("expected ErrUserNotFound, got %v", err)
	}

	email1, _ := authdomain.ParseEmail("first@example.com")
	name1, _ := authdomain.NewDisplayName("Ada Lovelace")
	t0 := time.Date(2027, 1, 2, 10, 0, 0, 0, time.UTC)
	u1, _ := authdomain.NewUser(uid, email1, name1, t0)

	saved1, err := repo.Upsert(ctx, u1)
	if err != nil {
		t.Fatalf("first upsert failed: %v", err)
	}
	if saved1.DisplayName().String() != "Ada Lovelace" || saved1.Email().String() != "first@example.com" {
		t.Fatalf("unexpected saved user: %+v", saved1)
	}

	// Subsequent upsert updates email while preserving existing non-empty name!
	email2, _ := authdomain.ParseEmail("second@example.com")
	nameFallback, _ := authdomain.NewDisplayName("Fallback Name")
	u2, _ := authdomain.NewUser(uid, email2, nameFallback, t0.Add(time.Minute))

	saved2, err := repo.Upsert(ctx, u2)
	if err != nil {
		t.Fatalf("second upsert failed: %v", err)
	}
	if saved2.Email().String() != "second@example.com" {
		t.Fatalf("expected updated email, got %q", saved2.Email().String())
	}
	if saved2.DisplayName().String() != "Ada Lovelace" {
		t.Fatalf("expected existing display name preserved, got %q", saved2.DisplayName().String())
	}

	found, err := repo.FindByID(ctx, uid)
	if err != nil || !found.ID().Equal(uid) || found.Email().String() != "second@example.com" {
		t.Fatalf("FindByID failed: (%+v, %v)", found, err)
	}

	// Concurrent first-login race under -race.
	raceUID, _ := domainid.ParseUserID("fb-uid-race")
	var wg sync.WaitGroup
	errCh := make(chan error, 8)
	for range 8 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			em, _ := authdomain.ParseEmail("race@example.com")
			nm, _ := authdomain.NewDisplayName("Racer")
			usr, _ := authdomain.NewUser(raceUID, em, nm, time.Now().UTC())
			_, upErr := repo.Upsert(ctx, usr)
			errCh <- upErr
		}()
	}
	wg.Wait()
	close(errCh)
	for e := range errCh {
		if e != nil {
			t.Fatalf("concurrent upsert failed: %v", e)
		}
	}
}
