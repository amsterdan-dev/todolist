package domainerr_test

import (
	"errors"
	"fmt"
	"testing"

	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
)

func TestConstructorsAndErrorString(t *testing.T) {
	t.Parallel()

	cases := []struct {
		name     string
		err      *domainerr.Error
		wantKind domainerr.Kind
		wantCode domainerr.Code
		wantText string
	}{
		{
			name:     "invalid input with message",
			err:      domainerr.InvalidInput(domainerr.CodeInvalidID, "bad uuid"),
			wantKind: domainerr.KindInvalidInput,
			wantCode: domainerr.CodeInvalidID,
			wantText: "INVALID_ID: bad uuid",
		},
		{
			name:     "unauthenticated without message",
			err:      domainerr.Unauthenticated("UNAUTHORIZED", ""),
			wantKind: domainerr.KindUnauthenticated,
			wantCode: "UNAUTHORIZED",
			wantText: "UNAUTHORIZED",
		},
		{
			name:     "forbidden with message",
			err:      domainerr.Forbidden("EMAIL_NOT_VERIFIED", "verify email"),
			wantKind: domainerr.KindForbidden,
			wantCode: "EMAIL_NOT_VERIFIED",
			wantText: "EMAIL_NOT_VERIFIED: verify email",
		},
		{
			name:     "not found with message",
			err:      domainerr.NotFound("LIST_NOT_FOUND", "missing"),
			wantKind: domainerr.KindNotFound,
			wantCode: "LIST_NOT_FOUND",
			wantText: "LIST_NOT_FOUND: missing",
		},
		{
			name:     "unavailable with message",
			err:      domainerr.Unavailable("UPSTREAM_UNAVAILABLE", "db down"),
			wantKind: domainerr.KindUnavailable,
			wantCode: "UPSTREAM_UNAVAILABLE",
			wantText: "UPSTREAM_UNAVAILABLE: db down",
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()

			if tc.err.Kind != tc.wantKind {
				t.Fatalf("got kind %v, want %v", tc.err.Kind, tc.wantKind)
			}
			if tc.err.Code != tc.wantCode {
				t.Fatalf("got code %q, want %q", tc.err.Code, tc.wantCode)
			}
			if tc.err.Error() != tc.wantText {
				t.Fatalf("got error %q, want %q", tc.err.Error(), tc.wantText)
			}
		})
	}
}

func TestErrorIsAndAs(t *testing.T) {
	t.Parallel()

	err := domainerr.InvalidInput(domainerr.CodeInvalidUserID, "too long")
	wrapped := fmt.Errorf("parse user: %w", err)

	var domErr *domainerr.Error
	if !errors.As(wrapped, &domErr) {
		t.Fatalf("expected errors.As to match *domainerr.Error")
	}
	if domErr.Code != domainerr.CodeInvalidUserID {
		t.Fatalf("got code %q, want %q", domErr.Code, domainerr.CodeInvalidUserID)
	}

	sameCodeAndKind := domainerr.InvalidInput(domainerr.CodeInvalidUserID, "different message")
	if !errors.Is(wrapped, sameCodeAndKind) {
		t.Fatalf("expected errors.Is to match same Code and Kind")
	}

	differentCode := domainerr.InvalidInput(domainerr.CodeInvalidID, "other")
	if errors.Is(wrapped, differentCode) {
		t.Fatalf("expected errors.Is to reject different Code")
	}

	differentKind := domainerr.NotFound(domainerr.CodeInvalidUserID, "other")
	if errors.Is(wrapped, differentKind) {
		t.Fatalf("expected errors.Is to reject different Kind")
	}

	if errors.Is(wrapped, errors.New("plain error")) {
		t.Fatalf("expected errors.Is to reject non-domainerr target")
	}
}

func TestBaseErrorCodesReturnsDefensiveCopy(t *testing.T) {
	t.Parallel()

	codes := domainerr.BaseErrorCodes()
	want := []domainerr.Code{
		domainerr.CodeInvalidID,
		domainerr.CodeInvalidUserID,
		domainerr.CodeInvalidPosition,
	}
	if len(codes) != len(want) {
		t.Fatalf("got %d codes, want %d", len(codes), len(want))
	}
	for i := range want {
		if codes[i] != want[i] {
			t.Fatalf("index %d: got %q, want %q", i, codes[i], want[i])
		}
	}

	codes[0] = "MUTATED"
	again := domainerr.BaseErrorCodes()
	if again[0] != domainerr.CodeInvalidID {
		t.Fatalf("expected BaseErrorCodes to return a fresh copy")
	}
}
