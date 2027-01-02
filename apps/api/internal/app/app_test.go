package app_test

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/amsterdan-dev/todolist/apps/api/internal/app"
	taskspg "github.com/amsterdan-dev/todolist/apps/api/internal/features/tasks/infra/postgres"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

type stubCountsSource struct {
	res map[domainid.ListID]taskspg.TaskCounts
	err error
}

func (s stubCountsSource) CountByListIDs(
	_ context.Context,
	_ []domainid.ListID,
) (map[domainid.ListID]taskspg.TaskCounts, error) {
	return s.res, s.err
}

type stubPinger struct {
	err error
}

func (s stubPinger) Ping(_ context.Context) error {
	return s.err
}

func TestRouterHealthAndReadinessEndpoints(t *testing.T) {
	t.Parallel()

	t.Run("GET /health returns 200 ok", func(t *testing.T) {
		t.Parallel()
		router, _ := app.NewRouter(app.RouterOptions{AppEnv: "development"})
		rec := httptest.NewRecorder()
		req := httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/health", nil)
		router.ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status: got %d, want 200", rec.Code)
		}
		var body struct {
			Status string `json:"status"`
		}
		if err := json.NewDecoder(rec.Body).Decode(&body); err != nil {
			t.Fatalf("decode /health: %v", err)
		}
		if body.Status != "ok" {
			t.Fatalf("status body: got %q, want ok", body.Status)
		}
	})

	t.Run("GET /health/ready returns 503 when pinger is nil", func(t *testing.T) {
		t.Parallel()
		router, _ := app.NewRouter(app.RouterOptions{AppEnv: "development"})
		rec := httptest.NewRecorder()
		req := httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/health/ready", nil)
		router.ServeHTTP(rec, req)

		if rec.Code != http.StatusServiceUnavailable {
			t.Fatalf("status: got %d, want 503", rec.Code)
		}
		if ct := rec.Header().Get("Content-Type"); ct != "application/problem+json" {
			t.Fatalf("content-type: got %q, want application/problem+json", ct)
		}
	})

	t.Run("GET /health/ready returns 503 when pinger fails", func(t *testing.T) {
		t.Parallel()
		router, _ := app.NewRouter(app.RouterOptions{
			AppEnv:      "production",
			ReadyPinger: stubPinger{err: errors.New("connection refused")},
		})
		rec := httptest.NewRecorder()
		req := httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/health/ready", nil)
		router.ServeHTTP(rec, req)

		if rec.Code != http.StatusServiceUnavailable {
			t.Fatalf("status: got %d, want 503", rec.Code)
		}
	})

	t.Run("GET /health/ready returns 200 when pinger succeeds", func(t *testing.T) {
		t.Parallel()
		router, _ := app.NewRouter(app.RouterOptions{
			AppEnv:      "production",
			ReadyPinger: stubPinger{},
		})
		rec := httptest.NewRecorder()
		req := httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/health/ready", nil)
		router.ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("status: got %d, want 200", rec.Code)
		}
		if cc := rec.Header().Get("Cache-Control"); cc != "no-store" {
			t.Fatalf("cache-control: got %q, want no-store", cc)
		}
	})

	t.Run("GET /api/auth/me without cookie returns 401 problem+json", func(t *testing.T) {
		t.Parallel()
		router, _ := app.NewRouter(app.RouterOptions{AppEnv: "development"})
		rec := httptest.NewRecorder()
		req := httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/api/auth/me", nil)
		router.ServeHTTP(rec, req)

		if rec.Code != http.StatusUnauthorized {
			t.Fatalf("status: got %d, want 401", rec.Code)
		}
		if ct := rec.Header().Get("Content-Type"); ct != "application/problem+json" {
			t.Fatalf("content-type: got %q, want application/problem+json", ct)
		}
	})
}

func TestTaskCountsAdapter(t *testing.T) {
	t.Parallel()

	ctx := context.Background()
	id, _ := domainid.NewListID()

	nilAdapter := app.NewTaskCountsAdapter(nil)
	empty, err := nilAdapter.CountByListIDs(ctx, []domainid.ListID{id})
	if err != nil || len(empty) != 0 {
		t.Fatalf("expected empty map for nil source, got %+v, err=%v", empty, err)
	}

	okAdapter := app.NewTaskCountsAdapter(stubCountsSource{
		res: map[domainid.ListID]taskspg.TaskCounts{id: {Total: 4, Completed: 2}},
	})
	mapped, err := okAdapter.CountByListIDs(ctx, []domainid.ListID{id})
	if err != nil || mapped[id].Total != 4 || mapped[id].Completed != 2 {
		t.Fatalf("unexpected mapped counts: %+v, err=%v", mapped, err)
	}

	errAdapter := app.NewTaskCountsAdapter(stubCountsSource{err: errors.New("db fail")})
	if _, err := errAdapter.CountByListIDs(ctx, []domainid.ListID{id}); err == nil {
		t.Fatalf("expected error propagation from counts source")
	}
}
