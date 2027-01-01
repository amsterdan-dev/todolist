// Package tx defines the database-agnostic transaction boundary used by use cases.
package tx

import "context"

// Transactor executes a function inside a single atomic transaction.
type Transactor interface {
	WithinTx(ctx context.Context, fn func(ctx context.Context) error) error
}

// Noop executes fn directly without starting a backing transaction.
type Noop struct{}

// WithinTx runs fn immediately with the given context.
func (Noop) WithinTx(ctx context.Context, fn func(ctx context.Context) error) error {
	return fn(ctx)
}
