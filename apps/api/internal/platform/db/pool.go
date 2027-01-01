// Package db provides PostgreSQL 18 / Neon pool configuration, canonical transaction propagation, and goose migrations.
package db

import (
	"context"
	"fmt"
	"net"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

const (
	poolConnectTimeout     = 12 * time.Second
	poolTCPKeepAlive       = 30 * time.Second
	poolHealthCheckPeriod  = 30 * time.Second
	poolMaxConnIdleTime    = 30 * time.Second
	poolMaxConnLifetime    = 5 * time.Minute
	poolMaxConnLifeJitter  = 30 * time.Second
	defaultPoolMaxConnsInt = 5
)

// NewPool configures a pgxpool tuned for Neon PgBouncer transaction pooling and scale-to-zero resilience.
func NewPool(ctx context.Context, databaseURL string, maxConns int32) (*pgxpool.Pool, error) {
	cfg, err := pgxpool.ParseConfig(databaseURL)
	if err != nil {
		return nil, fmt.Errorf("parse database url: %w", err)
	}
	if maxConns <= 0 {
		maxConns = defaultPoolMaxConnsInt
	}

	dialer := &net.Dialer{
		Timeout:   poolConnectTimeout,
		KeepAlive: poolTCPKeepAlive,
	}
	cfg.ConnConfig.DefaultQueryExecMode = pgx.QueryExecModeCacheDescribe
	cfg.ConnConfig.ConnectTimeout = poolConnectTimeout
	cfg.ConnConfig.DialFunc = dialer.DialContext

	cfg.MinConns = 0
	cfg.MaxConns = maxConns
	cfg.HealthCheckPeriod = poolHealthCheckPeriod
	cfg.MaxConnIdleTime = poolMaxConnIdleTime
	cfg.MaxConnLifetime = poolMaxConnLifetime
	cfg.MaxConnLifetimeJitter = poolMaxConnLifeJitter

	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		return nil, fmt.Errorf("create pgx pool: %w", err)
	}
	return pool, nil
}
