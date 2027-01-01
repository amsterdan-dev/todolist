package tx_test

import (
	"context"
	"errors"
	"testing"

	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/tx"
)

func TestNoopTransactor(t *testing.T) {
	t.Parallel()

	var tr tx.Transactor = tx.Noop{}

	called := false
	if err := tr.WithinTx(context.Background(), func(_ context.Context) error {
		called = true
		return nil
	}); err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if !called {
		t.Fatalf("expected callback to be called")
	}

	sentinel := errors.New("boom")
	err := tr.WithinTx(context.Background(), func(_ context.Context) error {
		return sentinel
	})
	if !errors.Is(err, sentinel) {
		t.Fatalf("got err %v, want %v", err, sentinel)
	}
}
