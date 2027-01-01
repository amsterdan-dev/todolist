package domainid_test

import (
	"errors"
	"strings"
	"testing"

	"github.com/google/uuid"

	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

func TestParseUserID(t *testing.T) {
	t.Parallel()

	id, err := domainid.ParseUserID("  firebase-uid-123  ")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if id.String() != "firebase-uid-123" {
		t.Fatalf("got %q, want %q", id.String(), "firebase-uid-123")
	}
	if id.IsZero() {
		t.Fatalf("expected non-zero UserID")
	}

	maxValid, err := domainid.ParseUserID(strings.Repeat("a", domainid.MaxUserIDLength))
	if err != nil {
		t.Fatalf("expected exact max length to succeed, got %v", err)
	}
	if !maxValid.Equal(maxValid) {
		t.Fatalf("expected UserID to equal itself")
	}
	if maxValid.Equal(id) {
		t.Fatalf("expected distinct UserIDs not to be equal")
	}

	var zero domainid.UserID
	if !zero.IsZero() {
		t.Fatalf("expected zero UserID to report IsZero=true")
	}

	invalidCases := []string{
		"",
		"   ",
		strings.Repeat("x", domainid.MaxUserIDLength+1),
	}
	for _, raw := range invalidCases {
		_, err := domainid.ParseUserID(raw)
		if !errors.Is(err, domainerr.InvalidInput(domainerr.CodeInvalidUserID, "")) {
			t.Fatalf("raw=%q: got err %v, want INVALID_USER_ID", raw, err)
		}
	}
}

func TestListID(t *testing.T) {
	t.Parallel()

	id, err := domainid.NewListID()
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if id.IsZero() {
		t.Fatalf("expected non-zero ListID")
	}
	if id.UUID().Version() != 7 {
		t.Fatalf("expected UUIDv7, got version %d", id.UUID().Version())
	}

	parsed, err := domainid.ParseListID("  " + id.String() + "  ")
	if err != nil {
		t.Fatalf("unexpected parse error: %v", err)
	}
	if !parsed.Equal(id) {
		t.Fatalf("parsed ListID %q != original %q", parsed.String(), id.String())
	}

	other, err := domainid.NewListID()
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if id.Equal(other) {
		t.Fatalf("expected two generated ListIDs to differ")
	}

	var zero domainid.ListID
	if !zero.IsZero() || zero.String() != "" {
		t.Fatalf("expected zero ListID to have IsZero=true and empty String()")
	}

	if _, err := domainid.ParseListID("not-a-uuid"); !errors.Is(err, domainerr.InvalidInput(domainerr.CodeInvalidID, "")) {
		t.Fatalf("expected INVALID_ID for malformed UUID, got %v", err)
	}
	if _, err := domainid.ParseListID(uuid.Nil.String()); !errors.Is(err, domainerr.InvalidInput(domainerr.CodeInvalidID, "")) {
		t.Fatalf("expected INVALID_ID for nil UUID string, got %v", err)
	}
	if _, err := domainid.ListIDFromUUID(uuid.Nil); !errors.Is(err, domainerr.InvalidInput(domainerr.CodeInvalidID, "")) {
		t.Fatalf("expected INVALID_ID for uuid.Nil, got %v", err)
	}
}

func TestTaskID(t *testing.T) {
	t.Parallel()

	id, err := domainid.NewTaskID()
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if id.IsZero() {
		t.Fatalf("expected non-zero TaskID")
	}
	if id.UUID().Version() != 7 {
		t.Fatalf("expected UUIDv7, got version %d", id.UUID().Version())
	}

	parsed, err := domainid.ParseTaskID("  " + id.String() + "  ")
	if err != nil {
		t.Fatalf("unexpected parse error: %v", err)
	}
	if !parsed.Equal(id) {
		t.Fatalf("parsed TaskID %q != original %q", parsed.String(), id.String())
	}

	other, err := domainid.NewTaskID()
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if id.Equal(other) {
		t.Fatalf("expected two generated TaskIDs to differ")
	}

	var zero domainid.TaskID
	if !zero.IsZero() || zero.String() != "" {
		t.Fatalf("expected zero TaskID to have IsZero=true and empty String()")
	}

	if _, err := domainid.ParseTaskID("invalid"); !errors.Is(err, domainerr.InvalidInput(domainerr.CodeInvalidID, "")) {
		t.Fatalf("expected INVALID_ID for malformed UUID, got %v", err)
	}
	if _, err := domainid.ParseTaskID(uuid.Nil.String()); !errors.Is(err, domainerr.InvalidInput(domainerr.CodeInvalidID, "")) {
		t.Fatalf("expected INVALID_ID for nil UUID string, got %v", err)
	}
	if _, err := domainid.TaskIDFromUUID(uuid.Nil); !errors.Is(err, domainerr.InvalidInput(domainerr.CodeInvalidID, "")) {
		t.Fatalf("expected INVALID_ID for uuid.Nil, got %v", err)
	}
}
