package db

import (
	"context"
	"database/sql"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/stdlib"
	"github.com/pressly/goose/v3"
	"github.com/pressly/goose/v3/lock"

	"github.com/amsterdan-dev/todolist/apps/api/db/migrations"
)

const migrateConnectTimeout = 15 * time.Second

// MigrateUp applies all embedded SQL migrations using goose.NewProvider and a PostgreSQL session advisory lock.
func MigrateUp(ctx context.Context, directURL string) error {
	connCfg, err := pgx.ParseConfig(directURL)
	if err != nil {
		return fmt.Errorf("parse direct database url: %w", err)
	}
	connCfg.ConnectTimeout = migrateConnectTimeout

	sqlDB := stdlib.OpenDB(*connCfg)
	defer func() { _ = sqlDB.Close() }()
	sqlDB.SetMaxOpenConns(1)
	sqlDB.SetMaxIdleConns(1)

	if err := pingWithRetry(ctx, sqlDB); err != nil {
		return fmt.Errorf("database ping failed before migrations: %w", err)
	}
	if _, err := sqlDB.ExecContext(ctx, "SET lock_timeout = '10s'"); err != nil {
		return fmt.Errorf("set migration lock_timeout: %w", err)
	}
	if _, err := sqlDB.ExecContext(ctx, "SET statement_timeout = '120s'"); err != nil {
		return fmt.Errorf("set migration statement_timeout: %w", err)
	}

	locker, err := lock.NewPostgresSessionLocker()
	if err != nil {
		return fmt.Errorf("create postgres session locker: %w", err)
	}
	provider, err := goose.NewProvider(
		goose.DialectPostgres,
		sqlDB,
		migrations.FS,
		goose.WithSessionLocker(locker),
	)
	if err != nil {
		return fmt.Errorf("create goose provider: %w", err)
	}
	if _, err := provider.Up(ctx); err != nil {
		return fmt.Errorf("apply migrations: %w", err)
	}
	return nil
}

func pingWithRetry(ctx context.Context, sqlDB *sql.DB) error {
	backoffs := []time.Duration{time.Second, 2 * time.Second, 4 * time.Second}
	var lastErr error
	for attempt := 0; attempt <= len(backoffs); attempt++ {
		err := sqlDB.PingContext(ctx)
		if err == nil {
			return nil
		}
		lastErr = err
		if attempt == len(backoffs) {
			break
		}
		timer := time.NewTimer(backoffs[attempt])
		select {
		case <-ctx.Done():
			timer.Stop()
			return ctx.Err()
		case <-timer.C:
		}
	}
	return lastErr
}
