package db_test

import (
	"context"
	"errors"
	"io"
	"testing"

	"github.com/jackc/pgx/v5/pgconn"

	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/db"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
)

type fakeNetErr struct{}

func (fakeNetErr) Error() string   { return "net timeout" }
func (fakeNetErr) Timeout() bool   { return true }
func (fakeNetErr) Temporary() bool { return true }

func TestDatabaseErrorHelpers(t *testing.T) {
	t.Parallel()

	if !db.IsForeignKeyViolation(&pgconn.PgError{Code: "23503"}) {
		t.Fatalf("expected 23503 to be FK violation")
	}
	if db.IsForeignKeyViolation(&pgconn.PgError{Code: "23505"}) {
		t.Fatalf("expected 23505 not to be FK violation")
	}
	if db.IsForeignKeyViolation(errors.New("other")) {
		t.Fatalf("expected plain error not to be FK violation")
	}

	if db.TranslateError(nil) != nil {
		t.Fatalf("expected nil TranslateError(nil)")
	}
	plain := errors.New("plain error")
	if !errors.Is(db.TranslateError(plain), plain) {
		t.Fatalf("expected non-transient error untouched")
	}

	transientCases := []error{
		io.EOF,
		io.ErrUnexpectedEOF,
		fakeNetErr{},
		&pgconn.PgError{Code: "08006"},
		&pgconn.PgError{Code: "57P01"},
		&pgconn.PgError{Code: "57P03"},
		&pgconn.PgError{Code: "53300"},
	}
	for _, tc := range transientCases {
		got := db.TranslateError(tc)
		var derr *domainerr.Error
		if !errors.As(got, &derr) || derr.Kind != domainerr.KindUnavailable || derr.Code != "UPSTREAM_UNAVAILABLE" {
			t.Fatalf("TranslateError(%v): got %v, want UPSTREAM_UNAVAILABLE", tc, got)
		}
	}

	if _, err := db.RequireTx(context.Background()); !errors.Is(err, db.ErrTxRequired) {
		t.Fatalf("RequireTx outside tx: got %v, want ErrTxRequired", err)
	}
	if _, err := db.RequireTx(nil); !errors.Is(err, db.ErrTxRequired) { //nolint:staticcheck // SA1012: explicitly verifies defensive nil context guard
		t.Fatalf("RequireTx nil ctx: got %v, want ErrTxRequired", err)
	}
	if conn := db.ConnFromContext(context.Background(), nil); conn == nil {
		t.Fatalf("expected non-nil typed Querier wrapper for fallback pool")
	}
}
