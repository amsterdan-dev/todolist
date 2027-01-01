package authhttp_test

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"testing"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/humatest"

	authhttp "github.com/amsterdan-dev/todolist/apps/api/internal/features/auth/infra/http"
	authuc "github.com/amsterdan-dev/todolist/apps/api/internal/features/auth/usecase"
	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/httpapi"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

type stubCreateSession struct {
	out authuc.SessionOutput
	err error
}

func (s *stubCreateSession) Execute(_ context.Context, _ authuc.CreateSessionInput) (authuc.SessionOutput, error) {
	return s.out, s.err
}

type stubGetMe struct {
	out authuc.UserOutput
	err error
}

func (s *stubGetMe) Execute(_ context.Context, _ domainid.UserID) (authuc.UserOutput, error) {
	return s.out, s.err
}

type stubAuthSession struct {
	uid domainid.UserID
	err error
}

func (s *stubAuthSession) Execute(_ context.Context, _ string) (domainid.UserID, error) {
	return s.uid, s.err
}

type stubSignOut struct {
	captured string
}

func (s *stubSignOut) Execute(_ context.Context, cookie string) error {
	s.captured = cookie
	return nil
}

func setupTestAPI(t *testing.T, deps authhttp.HandlerDeps, auth authhttp.SessionAuthenticator) humatest.TestAPI {
	t.Helper()
	httpapi.ConfigureHumaErrorFactory()
	_, api := humatest.New(t)
	authhttp.RegisterPublicRoutes(api, deps)
	grp := huma.NewGroup(api)
	grp.UseMiddleware(authhttp.RequireSessionMiddleware(api, auth))
	authhttp.RegisterAuthenticatedRoutes(grp, deps)
	return api
}

func TestCreateSessionEndpoint(t *testing.T) {
	t.Parallel()

	api := setupTestAPI(t, authhttp.HandlerDeps{
		CreateSession: &stubCreateSession{
			out: authuc.SessionOutput{
				User:          authuc.UserOutput{ID: "uid-1", Name: "Ada", Email: "ada@example.com"},
				SessionCookie: "signed-cookie-value",
				MaxAgeSeconds: 604800,
			},
		},
		SecureCookie: true,
	}, &stubAuthSession{})

	resp := api.Post("/api/auth/session", map[string]any{"idToken": "tok-1", "name": "Ada"})
	if resp.Code != http.StatusOK {
		t.Fatalf("got status %d, want 200; body=%s", resp.Code, resp.Body.String())
	}
	setCookie := resp.Header().Get("Set-Cookie")
	for _, want := range []string{"todolist_session=signed-cookie-value", "Path=/", "Max-Age=604800", "HttpOnly", "Secure", "SameSite=Lax"} {
		if !strings.Contains(setCookie, want) {
			t.Fatalf("Set-Cookie %q missing %q", setCookie, want)
		}
	}

	var body authhttp.UserResponse
	if err := json.Unmarshal(resp.Body.Bytes(), &body); err != nil {
		t.Fatalf("decode body: %v", err)
	}
	if body.ID != "uid-1" || body.Name != "Ada" || body.Email != "ada@example.com" {
		t.Fatalf("unexpected user response: %+v", body)
	}

	unavailAPI := setupTestAPI(t, authhttp.HandlerDeps{
		CreateSession: &stubCreateSession{
			err: domainerr.Unavailable("UPSTREAM_UNAVAILABLE", "db down"),
		},
	}, &stubAuthSession{})
	unavailResp := unavailAPI.Post("/api/auth/session", map[string]any{"idToken": "tok-1"})
	if unavailResp.Code != http.StatusServiceUnavailable {
		t.Fatalf("got status %d, want 503", unavailResp.Code)
	}
	if unavailResp.Header().Get("Retry-After") != "5" {
		t.Fatalf("expected Retry-After: 5 on 503, got %q", unavailResp.Header().Get("Retry-After"))
	}

	badReqResp := api.Post("/api/auth/session", map[string]any{"idToken": ""})
	if badReqResp.Code != http.StatusUnprocessableEntity {
		t.Fatalf("expected 422 VALIDATION_FAILED on empty idToken, got %d", badReqResp.Code)
	}

	oversizedResp := api.Post("/api/auth/session", map[string]any{"idToken": strings.Repeat("a", 65*1024)})
	if oversizedResp.Code != http.StatusRequestEntityTooLarge {
		t.Fatalf("expected 413 PAYLOAD_TOO_LARGE on >64KiB body, got %d", oversizedResp.Code)
	}
}

func TestGetMeAndRequireSessionMiddleware(t *testing.T) {
	t.Parallel()

	uid, _ := domainid.ParseUserID("uid-me")
	api := setupTestAPI(t, authhttp.HandlerDeps{
		GetCurrentUser: &stubGetMe{
			out: authuc.UserOutput{ID: "uid-me", Name: "Grace", Email: "grace@example.com"},
		},
	}, &stubAuthSession{uid: uid})

	noCookie := api.Get("/api/auth/me")
	if noCookie.Code != http.StatusUnauthorized {
		t.Fatalf("missing cookie got %d, want 401", noCookie.Code)
	}

	emptyCookie := api.Get("/api/auth/me", "Cookie: todolist_session=")
	if emptyCookie.Code != http.StatusUnauthorized {
		t.Fatalf("empty cookie got %d, want 401", emptyCookie.Code)
	}

	okResp := api.Get("/api/auth/me", "Cookie: todolist_session=valid-cookie")
	if okResp.Code != http.StatusOK {
		t.Fatalf("valid cookie got %d, want 200; body=%s", okResp.Code, okResp.Body.String())
	}

	outageAPI := setupTestAPI(t, authhttp.HandlerDeps{
		GetCurrentUser: &stubGetMe{},
	}, &stubAuthSession{err: domainerr.Unavailable("UPSTREAM_UNAVAILABLE", "firebase timeout")})
	outageResp := outageAPI.Get("/api/auth/me", "Cookie: todolist_session=valid-cookie")
	if outageResp.Code != http.StatusServiceUnavailable {
		t.Fatalf("firebase outage got %d, want 503", outageResp.Code)
	}
	if outageResp.Header().Get("Retry-After") != "5" {
		t.Fatalf("expected Retry-After: 5 on middleware 503")
	}

	dbErrAPI := setupTestAPI(t, authhttp.HandlerDeps{
		GetCurrentUser: &stubGetMe{err: domainerr.Unauthenticated("UNAUTHORIZED", "deleted user")},
	}, &stubAuthSession{uid: uid})
	dbErrResp := dbErrAPI.Get("/api/auth/me", "Cookie: todolist_session=valid-cookie")
	if dbErrResp.Code != http.StatusUnauthorized {
		t.Fatalf("missing user got %d, want 401", dbErrResp.Code)
	}

	// Direct registration without middleware must still fail closed with 401.
	_, rawAPI := humatest.New(t)
	authhttp.RegisterAuthenticatedRoutes(rawAPI, authhttp.HandlerDeps{GetCurrentUser: &stubGetMe{}})
	rawResp := rawAPI.Get("/api/auth/me")
	if rawResp.Code != http.StatusUnauthorized {
		t.Fatalf("missing authctx got %d, want 401", rawResp.Code)
	}
}

func TestSignOutIdempotentEndpoint(t *testing.T) {
	t.Parallel()

	signOut := &stubSignOut{}
	api := setupTestAPI(t, authhttp.HandlerDeps{
		SignOut:      signOut,
		SecureCookie: false,
	}, &stubAuthSession{})

	resp := api.Post("/api/auth/sign-out", "Cookie: todolist_session=old-cookie")
	if resp.Code != http.StatusNoContent {
		t.Fatalf("got status %d, want 204", resp.Code)
	}
	if signOut.captured != "old-cookie" {
		t.Fatalf("expected cookie forwarded to sign-out usecase, got %q", signOut.captured)
	}
	setCookie := resp.Header().Get("Set-Cookie")
	if !strings.Contains(setCookie, "todolist_session=;") || !strings.Contains(setCookie, "Max-Age=0") && !strings.Contains(setCookie, "Max-Age=-1") {
		t.Fatalf("unexpected clearing Set-Cookie: %q", setCookie)
	}
	if strings.Contains(setCookie, "Secure") {
		t.Fatalf("expected Secure omitted in development mode: %q", setCookie)
	}

	respNoCookie := api.Post("/api/auth/sign-out")
	if respNoCookie.Code != http.StatusNoContent {
		t.Fatalf("sign-out without cookie got %d, want 204", respNoCookie.Code)
	}
}
