//go:build integration

package authfirebase_test

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"os"
	"testing"
	"time"

	authdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/auth/domain"
	authfirebase "github.com/amsterdan-dev/todolist/apps/api/internal/features/auth/infra/firebase"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
)

func clearEmulatorAccounts(t *testing.T, emulatorHost, projectID string) {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	url := fmt.Sprintf("http://%s/emulator/v1/projects/%s/accounts", emulatorHost, projectID)
	req, err := http.NewRequestWithContext(ctx, http.MethodDelete, url, nil)
	if err != nil {
		t.Fatalf("build clear accounts request: %v", err)
	}
	req.Header.Set("Authorization", "Bearer owner")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatalf("clear emulator accounts failed: %v", err)
	}
	_ = resp.Body.Close()
}

func signUpInEmulator(t *testing.T, emulatorHost, email, password string) (string, string) {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	payload, _ := json.Marshal(map[string]any{
		"email":             email,
		"password":          password,
		"returnSecureToken": true,
	})
	url := fmt.Sprintf("http://%s/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key", emulatorHost)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, url, bytes.NewReader(payload))
	if err != nil {
		t.Fatalf("build signup request: %v", err)
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatalf("emulator signup failed: %v", err)
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("emulator signup returned %d", resp.StatusCode)
	}
	var out struct {
		IDToken string `json:"idToken"`
		LocalID string `json:"localId"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&out); err != nil {
		t.Fatalf("decode signup response: %v", err)
	}
	return out.IDToken, out.LocalID
}

func TestSDKGatewayAgainstFirebaseAuthEmulator(t *testing.T) {
	emulatorHost := os.Getenv("FIREBASE_AUTH_EMULATOR_HOST")
	projectID := os.Getenv("FIREBASE_PROJECT_ID")
	if emulatorHost == "" || projectID == "" {
		t.Fatal("FIREBASE_AUTH_EMULATOR_HOST and FIREBASE_PROJECT_ID are required for integration tests")
	}

	clearEmulatorAccounts(t, emulatorHost, projectID)
	t.Cleanup(func() {
		clearEmulatorAccounts(t, emulatorHost, projectID)
	})

	ctx := context.Background()
	gw, err := authfirebase.NewSDKGateway(ctx, projectID)
	if err != nil {
		t.Fatalf("NewSDKGateway failed: %v", err)
	}

	idToken, localID := signUpInEmulator(t, emulatorHost, "emulator-user@example.com", "StrongPass123!")

	identity, err := gw.VerifyIDToken(ctx, idToken)
	if err != nil {
		t.Fatalf("VerifyIDToken failed: %v", err)
	}
	if identity.UserID().String() != localID || identity.Email() != "emulator-user@example.com" {
		t.Fatalf("unexpected identity: %+v", identity)
	}

	sessionCookie, err := gw.CreateSessionCookie(ctx, idToken, authdomain.SessionTTL)
	if err != nil || sessionCookie == "" {
		t.Fatalf("CreateSessionCookie failed: (%q, %v)", sessionCookie, err)
	}

	uid, err := gw.VerifySessionCookie(ctx, sessionCookie)
	if err != nil || uid.String() != localID {
		t.Fatalf("VerifySessionCookie failed: (%v, %v)", uid, err)
	}

	// Firebase JWT `iat` and `TokensValidAfter` use 1-second resolution; advance across the second boundary before revoking.
	time.Sleep(1100 * time.Millisecond)

	// Revoke refresh tokens; subsequent VerifySessionCookieAndCheckRevoked MUST reject with UNAUTHORIZED.
	if err := gw.RevokeSessions(ctx, uid); err != nil {
		t.Fatalf("RevokeSessions failed: %v", err)
	}
	if _, err := gw.VerifySessionCookie(ctx, sessionCookie); !errors.Is(err, domainerr.Unauthenticated(authdomain.CodeUnauthorized, "")) {
		t.Fatalf("expected UNAUTHORIZED after revocation, got %v", err)
	}
}
