package authctx_test

import (
	"context"
	"testing"

	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/authctx"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

func TestUserIDContextRoundTrip(t *testing.T) {
	t.Parallel()

	uid, err := domainid.ParseUserID("user-abc-123")
	if err != nil {
		t.Fatalf("unexpected parse error: %v", err)
	}

	ctx := authctx.WithUserID(context.Background(), uid)
	got, ok := authctx.UserID(ctx)
	if !ok {
		t.Fatalf("expected ok=true")
	}
	if !got.Equal(uid) {
		t.Fatalf("got %q, want %q", got.String(), uid.String())
	}

	mustGot := authctx.MustUserID(ctx)
	if !mustGot.Equal(uid) {
		t.Fatalf("MustUserID got %q, want %q", mustGot.String(), uid.String())
	}
}

func TestUserIDMissingZeroOrNil(t *testing.T) {
	t.Parallel()

	if _, ok := authctx.UserID(context.Background()); ok {
		t.Fatalf("expected ok=false on empty context")
	}

	var nilCtx context.Context
	if _, ok := authctx.UserID(nilCtx); ok {
		t.Fatalf("expected ok=false on nil context")
	}

	zeroCtx := authctx.WithUserID(context.Background(), domainid.UserID{})
	if _, ok := authctx.UserID(zeroCtx); ok {
		t.Fatalf("expected ok=false when zero UserID is stored")
	}
}

func TestMustUserIDPanicsWhenMissing(t *testing.T) {
	t.Parallel()

	defer func() {
		if r := recover(); r == nil {
			t.Fatalf("expected MustUserID to panic when UserID is missing")
		}
	}()

	_ = authctx.MustUserID(context.Background())
}
