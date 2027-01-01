package db

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

const rollbackTimeout = 5 * time.Second

// ErrTxRequired is returned when a lock-dependent repository method is invoked outside tx.Transactor.WithinTx.
var ErrTxRequired = errors.New("database transaction required in context")

type txContextKey struct{}

// Querier is the minimal query executor satisfied by both *pgxpool.Pool and pgx.Tx (and expected by sqlcgen).
type Querier interface {
	Exec(ctx context.Context, sql string, arguments ...any) (pgconn.CommandTag, error)
	Query(ctx context.Context, sql string, args ...any) (pgx.Rows, error)
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
}

// PostgresTransactor implements internal/shared/tx.Transactor using pgx.Tx propagation via context.
type PostgresTransactor struct {
	pool *pgxpool.Pool
}

// NewPostgresTransactor creates a Transactor backed by pool.
func NewPostgresTransactor(pool *pgxpool.Pool) *PostgresTransactor {
	return &PostgresTransactor{pool: pool}
}

// WithinTx executes fn inside a PostgreSQL transaction with local lock/statement timeouts and defensive rollback.
func (t *PostgresTransactor) WithinTx(ctx context.Context, fn func(ctx context.Context) error) (retErr error) {
	tx, err := t.pool.Begin(ctx)
	if err != nil {
		return TranslateError(fmt.Errorf("begin transaction: %w", err))
	}

	defer func() {
		rollbackCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), rollbackTimeout)
		defer cancel()
		if rbErr := tx.Rollback(rollbackCtx); rbErr != nil && !errors.Is(rbErr, pgx.ErrTxClosed) && retErr == nil {
			retErr = TranslateError(fmt.Errorf("rollback transaction: %w", rbErr))
		}
	}()

	if _, err := tx.Exec(ctx, "SET LOCAL lock_timeout = '5s'"); err != nil {
		return TranslateError(fmt.Errorf("set local lock_timeout: %w", err))
	}
	if _, err := tx.Exec(ctx, "SET LOCAL statement_timeout = '15s'"); err != nil {
		return TranslateError(fmt.Errorf("set local statement_timeout: %w", err))
	}

	txCtx := context.WithValue(ctx, txContextKey{}, tx)
	if err := fn(txCtx); err != nil {
		return err
	}
	if err := tx.Commit(ctx); err != nil {
		return TranslateError(fmt.Errorf("commit transaction: %w", err))
	}
	return nil
}

// ConnFromContext returns the active pgx.Tx if present in ctx, otherwise falls back to pool.
func ConnFromContext(ctx context.Context, pool *pgxpool.Pool) Querier {
	if tx, ok := ctx.Value(txContextKey{}).(pgx.Tx); ok && tx != nil {
		return tx
	}
	return pool
}

// RequireTx returns the active pgx.Tx from ctx or fails fast with ErrTxRequired.
func RequireTx(ctx context.Context) (pgx.Tx, error) {
	if ctx == nil {
		return nil, ErrTxRequired
	}
	tx, ok := ctx.Value(txContextKey{}).(pgx.Tx)
	if !ok || tx == nil {
		return nil, ErrTxRequired
	}
	return tx, nil
}
