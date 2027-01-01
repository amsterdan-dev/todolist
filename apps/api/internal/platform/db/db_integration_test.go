//go:build integration

package db_test

import (
	"context"
	"errors"
	"os"
	"testing"

	"github.com/jackc/pgx/v5/pgconn"

	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/db"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
)

func testDatabaseURL(t *testing.T) string {
	t.Helper()
	u := os.Getenv("DATABASE_DIRECT_URL")
	if u == "" {
		u = os.Getenv("DATABASE_URL")
	}
	if u == "" {
		t.Fatal("DATABASE_URL / DATABASE_DIRECT_URL must be set for integration tests")
	}
	return u
}

func TestMigrateIdempotentAndTransactor(t *testing.T) {
	ctx := context.Background()
	dsn := testDatabaseURL(t)

	// Migrate twice to verify idempotency and PostgresSessionLocker.
	if err := db.MigrateUp(ctx, dsn); err != nil {
		t.Fatalf("first MigrateUp failed: %v", err)
	}
	if err := db.MigrateUp(ctx, dsn); err != nil {
		t.Fatalf("second MigrateUp failed: %v", err)
	}

	pool, err := db.NewPool(ctx, dsn, 5)
	if err != nil {
		t.Fatalf("NewPool failed: %v", err)
	}
	defer pool.Close()

	if _, err := db.RequireTx(ctx); !errors.Is(err, db.ErrTxRequired) {
		t.Fatalf("RequireTx outside tx: got %v, want ErrTxRequired", err)
	}

	if _, err := pool.Exec(ctx, "TRUNCATE TABLE users CASCADE"); err != nil {
		t.Fatalf("truncate failed: %v", err)
	}

	transactor := db.NewPostgresTransactor(pool)

	// Commit inside WithinTx.
	if err := transactor.WithinTx(ctx, func(ctx context.Context) error {
		if _, err := db.RequireTx(ctx); err != nil {
			return err
		}
		_, err := db.ConnFromContext(ctx, pool).Exec(
			ctx,
			`INSERT INTO users (id, email, name, created_at, updated_at) VALUES ($1, $2, $3, NOW(), NOW())`,
			"tx-commit-user", "commit@example.com", "Committed",
		)
		return err
	}); err != nil {
		t.Fatalf("WithinTx commit failed: %v", err)
	}

	// Rollback on callback error (even when parent ctx is cancelled before rollback!).
	cancelCtx, cancel := context.WithCancel(ctx)
	rollbackSentinel := errors.New("force rollback")
	err = transactor.WithinTx(cancelCtx, func(ctx context.Context) error {
		if _, execErr := db.ConnFromContext(ctx, pool).Exec(
			ctx,
			`INSERT INTO users (id, email, name, created_at, updated_at) VALUES ($1, $2, $3, NOW(), NOW())`,
			"tx-rollback-user", "rb@example.com", "RolledBack",
		); execErr != nil {
			return execErr
		}
		cancel()
		return rollbackSentinel
	})
	if !errors.Is(err, rollbackSentinel) {
		t.Fatalf("got %v, want rollbackSentinel", err)
	}

	var count int
	if err := pool.QueryRow(ctx, "SELECT COUNT(*) FROM users WHERE id = 'tx-rollback-user'").Scan(&count); err != nil {
		t.Fatalf("count query failed: %v", err)
	}
	if count != 0 {
		t.Fatalf("expected rolled back row to be absent, got count=%d", count)
	}

	// Verify SQL error helpers.
	if !db.IsForeignKeyViolation(&pgconn.PgError{Code: "23503"}) {
		t.Fatalf("expected 23503 detected as FK violation")
	}
	translated := db.TranslateError(&pgconn.PgError{Code: "57P01"})
	if !errors.Is(translated, domainerr.Unavailable("UPSTREAM_UNAVAILABLE", "")) {
		t.Fatalf("expected 57P01 translated to UPSTREAM_UNAVAILABLE, got %v", translated)
	}
}
