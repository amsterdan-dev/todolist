package authdomain_test

import (
	"errors"
	"strings"
	"testing"
	"time"

	authdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/auth/domain"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

func mustUserID(t *testing.T, raw string) domainid.UserID {
	t.Helper()
	id, err := domainid.ParseUserID(raw)
	if err != nil {
		t.Fatalf("parse user id: %v", err)
	}
	return id
}

func TestEmailAndDisplayNameAndProvider(t *testing.T) {
	t.Parallel()

	email, err := authdomain.ParseEmail("  alice@example.com  ")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if email.String() != "alice@example.com" || email.LocalPart() != "alice" {
		t.Fatalf("got email=%q local=%q", email.String(), email.LocalPart())
	}
	var zeroEmail authdomain.Email
	if zeroEmail.LocalPart() != "" {
		t.Fatalf("expected empty local part for zero email")
	}

	maxDomain := strings.Repeat("a", 60) + ".com"
	maxLocal := strings.Repeat("b", authdomain.MaxEmailLength-len(maxDomain)-1)
	if _, err := authdomain.ParseEmail(maxLocal + "@" + maxDomain); err != nil {
		t.Fatalf("exact 320-char email should pass, got %v", err)
	}

	for _, bad := range []string{
		"",
		"   ",
		"no-at-sign.com",
		"@example.com",
		"alice@",
		"a@b@c.com",
		"alice@.com",
		"alice@example.",
		"alice@example",
		"ali ce@example.com",
		strings.Repeat("a", authdomain.MaxEmailLength) + "@x.co",
	} {
		if _, err := authdomain.ParseEmail(bad); !errors.Is(err, domainerr.InvalidInput(authdomain.CodeInvalidEmail, "")) {
			t.Fatalf("email=%q: got %v, want INVALID_EMAIL", bad, err)
		}
	}

	name, err := authdomain.NewDisplayName("  Ada Lovelace  ")
	if err != nil || name.String() != "Ada Lovelace" {
		t.Fatalf("got (%q, %v)", name.String(), err)
	}
	if _, err := authdomain.NewDisplayName(strings.Repeat("é", authdomain.MaxDisplayNameRunes)); err != nil {
		t.Fatalf("exact 80 runes should pass: %v", err)
	}
	for _, bad := range []string{"", "   ", strings.Repeat("é", authdomain.MaxDisplayNameRunes+1)} {
		if _, err := authdomain.NewDisplayName(bad); !errors.Is(err, domainerr.InvalidInput(authdomain.CodeInvalidDisplayName, "")) {
			t.Fatalf("name=%q: got %v, want INVALID_DISPLAY_NAME", bad, err)
		}
	}

	for _, p := range []authdomain.AuthProvider{authdomain.ProviderPassword, authdomain.ProviderGoogle, authdomain.ProviderGitHub} {
		got, err := authdomain.ParseAuthProvider(" " + string(p) + " ")
		if err != nil || got != p {
			t.Fatalf("provider %q: got (%q, %v)", p, got, err)
		}
	}
	if _, err := authdomain.ParseAuthProvider("anonymous"); !errors.Is(err, domainerr.Unauthenticated(authdomain.CodeInvalidAuthToken, "")) {
		t.Fatalf("expected INVALID_AUTH_TOKEN for unknown provider, got %v", err)
	}
}

func TestUserFactoriesAndSyncProfile(t *testing.T) {
	t.Parallel()

	uid := mustUserID(t, "uid-1")
	email, _ := authdomain.ParseEmail("ada@example.com")
	name, _ := authdomain.NewDisplayName("Ada")
	brt := time.FixedZone("BRT", -3*3600)
	t0 := time.Date(2027, 1, 2, 10, 0, 0, 0, brt)

	u, err := authdomain.NewUser(uid, email, name, t0)
	if err != nil {
		t.Fatalf("NewUser failed: %v", err)
	}
	if !u.ID().Equal(uid) || u.Email().String() != "ada@example.com" || u.DisplayName().String() != "Ada" {
		t.Fatalf("unexpected user fields")
	}
	if u.CreatedAt().Location() != time.UTC || !u.CreatedAt().Equal(t0) || !u.UpdatedAt().Equal(t0) {
		t.Fatalf("expected UTC timestamps equal to t0")
	}

	t1 := t0.Add(time.Hour)
	email2, _ := authdomain.ParseEmail("ada2@example.com")
	if err := u.SyncProfile(email2, "", t1); err != nil {
		t.Fatalf("SyncProfile preserve name failed: %v", err)
	}
	if u.Email().String() != "ada2@example.com" || u.DisplayName().String() != "Ada" || !u.UpdatedAt().Equal(t1) {
		t.Fatalf("SyncProfile did not preserve display name or update email/updatedAt")
	}
	if err := u.SyncProfile(email2, "Ada Byron", t1.Add(time.Minute)); err != nil {
		t.Fatalf("SyncProfile rename failed: %v", err)
	}
	if u.DisplayName().String() != "Ada Byron" {
		t.Fatalf("expected renamed displayName, got %q", u.DisplayName().String())
	}
	if err := u.SyncProfile(authdomain.Email{}, "", t1); !errors.Is(err, domainerr.InvalidInput(authdomain.CodeInvalidEmail, "")) {
		t.Fatalf("expected INVALID_EMAIL on zero email, got %v", err)
	}
	if err := u.SyncProfile(email2, strings.Repeat("x", 81), t1); !errors.Is(err, domainerr.InvalidInput(authdomain.CodeInvalidDisplayName, "")) {
		t.Fatalf("expected INVALID_DISPLAY_NAME on oversized name, got %v", err)
	}

	rehydrated, err := authdomain.RehydrateUser(authdomain.UserSnapshot{
		ID:          uid,
		Email:       email,
		DisplayName: name,
		CreatedAt:   t0,
		UpdatedAt:   t1,
	})
	if err != nil {
		t.Fatalf("RehydrateUser failed: %v", err)
	}
	if !rehydrated.CreatedAt().Equal(t0) || !rehydrated.UpdatedAt().Equal(t1) {
		t.Fatalf("rehydrated timestamps mismatch")
	}

	if _, err := authdomain.NewUser(domainid.UserID{}, email, name, t0); !errors.Is(err, domainerr.InvalidInput(domainerr.CodeInvalidUserID, "")) {
		t.Fatalf("expected INVALID_USER_ID")
	}
	if _, err := authdomain.NewUser(uid, authdomain.Email{}, name, t0); !errors.Is(err, domainerr.InvalidInput(authdomain.CodeInvalidEmail, "")) {
		t.Fatalf("expected INVALID_EMAIL")
	}
	if _, err := authdomain.NewUser(uid, email, authdomain.DisplayName{}, t0); !errors.Is(err, domainerr.InvalidInput(authdomain.CodeInvalidDisplayName, "")) {
		t.Fatalf("expected INVALID_DISPLAY_NAME")
	}
	if _, err := authdomain.RehydrateUser(authdomain.UserSnapshot{Email: email, DisplayName: name}); !errors.Is(err, domainerr.InvalidInput(domainerr.CodeInvalidUserID, "")) {
		t.Fatalf("expected INVALID_USER_ID on RehydrateUser")
	}
	if _, err := authdomain.RehydrateUser(authdomain.UserSnapshot{ID: uid, DisplayName: name}); !errors.Is(err, domainerr.InvalidInput(authdomain.CodeInvalidEmail, "")) {
		t.Fatalf("expected INVALID_EMAIL on RehydrateUser")
	}
	if _, err := authdomain.RehydrateUser(authdomain.UserSnapshot{ID: uid, Email: email}); !errors.Is(err, domainerr.InvalidInput(authdomain.CodeInvalidDisplayName, "")) {
		t.Fatalf("expected INVALID_DISPLAY_NAME on RehydrateUser")
	}
}

func TestSessionPoliciesAndErrorCodes(t *testing.T) {
	t.Parallel()

	uid := mustUserID(t, "uid-policy")
	now := time.Date(2027, 1, 2, 12, 0, 0, 0, time.UTC)

	if _, err := authdomain.NewVerifiedIdentity(authdomain.VerifiedIdentityParams{Provider: authdomain.ProviderPassword}); !errors.Is(err, domainerr.Unauthenticated(authdomain.CodeInvalidAuthToken, "")) {
		t.Fatalf("expected error for zero userID")
	}
	if _, err := authdomain.NewVerifiedIdentity(authdomain.VerifiedIdentityParams{UserID: uid, Provider: "bad"}); !errors.Is(err, domainerr.Unauthenticated(authdomain.CodeInvalidAuthToken, "")) {
		t.Fatalf("expected error for bad provider")
	}

	validGoogle, err := authdomain.NewVerifiedIdentity(authdomain.VerifiedIdentityParams{
		UserID:        uid,
		Email:         "ada@google.com",
		ClaimName:     "Ada Google",
		EmailVerified: true,
		Provider:      authdomain.ProviderGoogle,
		AuthTime:      now.Add(-5 * time.Minute),
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if authdomain.SessionTTL != 168*time.Hour {
		t.Fatalf("SessionTTL: got %v, want 168h", authdomain.SessionTTL)
	}
	if authdomain.MaxAuthAge != 5*time.Minute {
		t.Fatalf("MaxAuthAge: got %v, want 5m", authdomain.MaxAuthAge)
	}
	if err := authdomain.ValidateForSession(validGoogle, now); err != nil {
		t.Fatalf("exact 5m boundary should pass: %v", err)
	}

	futureBoundary, _ := authdomain.NewVerifiedIdentity(authdomain.VerifiedIdentityParams{
		UserID:        uid,
		Email:         "ada@google.com",
		EmailVerified: true,
		Provider:      authdomain.ProviderGoogle,
		AuthTime:      now.Add(authdomain.MaxFutureAuthSkew),
	})
	if err := authdomain.ValidateForSession(futureBoundary, now); err != nil {
		t.Fatalf("exact 1m future skew boundary should pass: %v", err)
	}

	stale, _ := authdomain.NewVerifiedIdentity(authdomain.VerifiedIdentityParams{
		UserID:        uid,
		Email:         "ada@google.com",
		EmailVerified: true,
		Provider:      authdomain.ProviderGoogle,
		AuthTime:      now.Add(-authdomain.MaxAuthAge - time.Second),
	})
	if err := authdomain.ValidateForSession(stale, now); !errors.Is(err, domainerr.Unauthenticated(authdomain.CodeInvalidAuthToken, "")) {
		t.Fatalf("stale authTime should fail with INVALID_AUTH_TOKEN, got %v", err)
	}

	tooFuture, _ := authdomain.NewVerifiedIdentity(authdomain.VerifiedIdentityParams{
		UserID:        uid,
		Email:         "ada@google.com",
		EmailVerified: true,
		Provider:      authdomain.ProviderGoogle,
		AuthTime:      now.Add(authdomain.MaxFutureAuthSkew + time.Second),
	})
	if err := authdomain.ValidateForSession(tooFuture, now); !errors.Is(err, domainerr.Unauthenticated(authdomain.CodeInvalidAuthToken, "")) {
		t.Fatalf("excessive future skew should fail with INVALID_AUTH_TOKEN, got %v", err)
	}

	zeroAuthTime, _ := authdomain.NewVerifiedIdentity(authdomain.VerifiedIdentityParams{
		UserID:        uid,
		Email:         "ada@google.com",
		EmailVerified: true,
		Provider:      authdomain.ProviderGoogle,
	})
	if err := authdomain.ValidateForSession(zeroAuthTime, now); !errors.Is(err, domainerr.Unauthenticated(authdomain.CodeInvalidAuthToken, "")) {
		t.Fatalf("zero authTime should fail with INVALID_AUTH_TOKEN, got %v", err)
	}

	noEmail, _ := authdomain.NewVerifiedIdentity(authdomain.VerifiedIdentityParams{
		UserID:   uid,
		Provider: authdomain.ProviderGitHub,
		AuthTime: now,
	})
	if err := authdomain.ValidateForSession(noEmail, now); !errors.Is(err, domainerr.Unauthenticated(authdomain.CodeInvalidAuthToken, "")) {
		t.Fatalf("missing email should fail with INVALID_AUTH_TOKEN, got %v", err)
	}

	unverifiedGoogle, _ := authdomain.NewVerifiedIdentity(authdomain.VerifiedIdentityParams{
		UserID:        uid,
		Email:         "ada@gmail.com",
		EmailVerified: false,
		Provider:      authdomain.ProviderGoogle,
		AuthTime:      now,
	})
	if err := authdomain.ValidateForSession(unverifiedGoogle, now); !errors.Is(err, domainerr.Forbidden(authdomain.CodeEmailNotVerified, "")) {
		t.Fatalf("unverified Google should fail with EMAIL_NOT_VERIFIED, got %v", err)
	}

	unverifiedPassword, _ := authdomain.NewVerifiedIdentity(authdomain.VerifiedIdentityParams{
		UserID:        uid,
		Email:         "ada@example.com",
		EmailVerified: false,
		Provider:      authdomain.ProviderPassword,
		AuthTime:      now,
	})
	if err := authdomain.ValidateForSession(unverifiedPassword, now); err != nil {
		t.Fatalf("password provider without emailVerified should be allowed in v1: %v", err)
	}

	email, _ := authdomain.ParseEmail("longlocal@example.com")
	n1, err := authdomain.ResolveDisplayName("  Custom Name  ", validGoogle, email)
	if err != nil || n1.String() != "Custom Name" {
		t.Fatalf("requestedName fallback failed: (%q, %v)", n1.String(), err)
	}
	n2, err := authdomain.ResolveDisplayName("   ", validGoogle, email)
	if err != nil || n2.String() != "Ada Google" {
		t.Fatalf("claimName fallback failed: (%q, %v)", n2.String(), err)
	}
	longClaim, _ := authdomain.NewVerifiedIdentity(authdomain.VerifiedIdentityParams{
		UserID:    uid,
		Email:     "x@example.com",
		ClaimName: strings.Repeat("á", 95),
		Provider:  authdomain.ProviderGitHub,
		AuthTime:  now,
	})
	n3, err := authdomain.ResolveDisplayName("", longClaim, email)
	if err != nil || len([]rune(n3.String())) != authdomain.MaxDisplayNameRunes {
		t.Fatalf("expected truncated 80-rune claimName, got len=%d err=%v", len([]rune(n3.String())), err)
	}
	n4, err := authdomain.ResolveDisplayName("", unverifiedPassword, email)
	if err != nil || n4.String() != "longlocal" {
		t.Fatalf("email local-part fallback failed: (%q, %v)", n4.String(), err)
	}

	codes := authdomain.ErrorCodes()
	if len(codes) != 5 {
		t.Fatalf("expected 5 auth error codes, got %d", len(codes))
	}
	codes[0] = "MUTATED"
	if authdomain.ErrorCodes()[0] != authdomain.CodeInvalidEmail {
		t.Fatalf("expected ErrorCodes defensive copy")
	}
}
