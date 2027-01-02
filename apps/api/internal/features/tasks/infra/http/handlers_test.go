package taskshttp_test

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/humatest"

	taskshttp "github.com/amsterdan-dev/todolist/apps/api/internal/features/tasks/infra/http"
	tasksuc "github.com/amsterdan-dev/todolist/apps/api/internal/features/tasks/usecase"
	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/httpapi"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/authctx"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

type fakeCreator struct {
	fn func(context.Context, tasksuc.CreateTaskInput) (tasksuc.TaskOutput, error)
}

func (f fakeCreator) Execute(ctx context.Context, in tasksuc.CreateTaskInput) (tasksuc.TaskOutput, error) {
	return f.fn(ctx, in)
}

type fakeLister struct {
	fn func(context.Context, tasksuc.ListTasksInput) ([]tasksuc.TaskOutput, error)
}

func (f fakeLister) Execute(ctx context.Context, in tasksuc.ListTasksInput) ([]tasksuc.TaskOutput, error) {
	return f.fn(ctx, in)
}

type fakeUpdater struct {
	fn func(context.Context, tasksuc.UpdateTaskInput) (tasksuc.TaskOutput, error)
}

func (f fakeUpdater) Execute(ctx context.Context, in tasksuc.UpdateTaskInput) (tasksuc.TaskOutput, error) {
	return f.fn(ctx, in)
}

type fakeToggler struct {
	fn func(context.Context, domainid.UserID, domainid.TaskID) (tasksuc.TaskOutput, error)
}

func (f fakeToggler) Execute(ctx context.Context, uid domainid.UserID, tid domainid.TaskID) (tasksuc.TaskOutput, error) {
	return f.fn(ctx, uid, tid)
}

type fakeReorderer struct {
	fn func(context.Context, tasksuc.ReorderTasksInput) error
}

func (f fakeReorderer) Execute(ctx context.Context, in tasksuc.ReorderTasksInput) error {
	return f.fn(ctx, in)
}

type fakeDeleter struct {
	fn func(context.Context, domainid.UserID, domainid.TaskID) error
}

func (f fakeDeleter) Execute(ctx context.Context, uid domainid.UserID, tid domainid.TaskID) error {
	return f.fn(ctx, uid, tid)
}

func setupTestAPI(t *testing.T, withUser bool, deps taskshttp.HandlerDeps) humatest.TestAPI {
	t.Helper()
	httpapi.ConfigureHumaErrorFactory()
	cfg := huma.DefaultConfig("Test", "1.0.0")
	cfg.CreateHooks = nil
	cfg.SchemasPath = ""
	_, api := humatest.New(t, cfg)
	if withUser {
		uid, _ := domainid.ParseUserID("user-http-1")
		api.UseMiddleware(func(ctx huma.Context, next func(huma.Context)) {
			next(huma.WithContext(ctx, authctx.WithUserID(ctx.Context(), uid)))
		})
	}
	taskshttp.RegisterRoutes(api, deps)
	return api
}

func strPtr(s string) *string { return &s }

func TestTasksHTTPAllEndpointsHappyPathsAndNullables(t *testing.T) {
	t.Parallel()

	listID, _ := domainid.NewListID()
	taskID, _ := domainid.NewTaskID()
	now := time.Date(2027, time.January, 2, 12, 0, 0, 0, time.UTC)
	sample := tasksuc.TaskOutput{
		ID:          taskID.String(),
		ListID:      listID.String(),
		Title:       "Deploy API",
		Description: strPtr("Validar saúde"),
		Status:      "pending",
		Priority:    "high",
		DueDate:     strPtr("2027-05-01"),
		Position:    0,
		CreatedAt:   now,
		UpdatedAt:   now,
	}

	var capturedListInput tasksuc.ListTasksInput
	var capturedCreateInput tasksuc.CreateTaskInput
	var capturedUpdateInput tasksuc.UpdateTaskInput
	var capturedReorderInput tasksuc.ReorderTasksInput

	api := setupTestAPI(t, true, taskshttp.HandlerDeps{
		ListTasksByList: fakeLister{fn: func(_ context.Context, in tasksuc.ListTasksInput) ([]tasksuc.TaskOutput, error) {
			capturedListInput = in
			return []tasksuc.TaskOutput{sample}, nil
		}},
		CreateTask: fakeCreator{fn: func(_ context.Context, in tasksuc.CreateTaskInput) (tasksuc.TaskOutput, error) {
			capturedCreateInput = in
			return sample, nil
		}},
		UpdateTask: fakeUpdater{fn: func(_ context.Context, in tasksuc.UpdateTaskInput) (tasksuc.TaskOutput, error) {
			capturedUpdateInput = in
			cleared := sample
			cleared.Description = in.Description
			cleared.DueDate = in.DueDate
			cleared.Title = in.Title
			cleared.Priority = in.Priority
			return cleared, nil
		}},
		ToggleTaskStatus: fakeToggler{fn: func(_ context.Context, _ domainid.UserID, _ domainid.TaskID) (tasksuc.TaskOutput, error) {
			done := sample
			done.Status = "completed"
			done.CompletedAt = &now
			return done, nil
		}},
		ReorderTasks: fakeReorderer{fn: func(_ context.Context, in tasksuc.ReorderTasksInput) error {
			capturedReorderInput = in
			return nil
		}},
		DeleteTask: fakeDeleter{fn: func(_ context.Context, _ domainid.UserID, _ domainid.TaskID) error {
			return nil
		}},
	})

	// GET with filters
	resp := api.Get("/api/lists/" + listID.String() + "/tasks?status=pending&priority=high")
	if resp.Code != http.StatusOK || capturedListInput.Status != "pending" || capturedListInput.Priority != "high" {
		t.Fatalf("GET tasks failed: code=%d input=%+v body=%s", resp.Code, capturedListInput, resp.Body.String())
	}

	// POST create with civil date
	resp = api.Post("/api/lists/"+listID.String()+"/tasks", map[string]any{
		"title": "Deploy API", "description": "Validar saúde", "priority": "high", "dueDate": "2027-05-01",
	})
	if resp.Code != http.StatusCreated || capturedCreateInput.DueDate == nil || *capturedCreateInput.DueDate != "2027-05-01" {
		t.Fatalf("POST create failed: code=%d body=%s", resp.Code, resp.Body.String())
	}

	// PUT explicit null clears description & dueDate
	resp = api.Put("/api/tasks/"+taskID.String(), map[string]any{
		"title": "Sem data", "description": nil, "priority": "low", "dueDate": nil,
	})
	if resp.Code != http.StatusOK || capturedUpdateInput.Description != nil || capturedUpdateInput.DueDate != nil {
		t.Fatalf("PUT null clear failed: code=%d input=%+v body=%s", resp.Code, capturedUpdateInput, resp.Body.String())
	}
	var rawResp map[string]any
	if err := json.Unmarshal(resp.Body.Bytes(), &rawResp); err != nil {
		t.Fatalf("decode PUT body: %v", err)
	}
	if _, hasDesc := rawResp["description"]; !hasDesc || rawResp["description"] != nil {
		t.Fatalf("expected explicit description: null in JSON, got %s", resp.Body.String())
	}
	if _, hasDue := rawResp["dueDate"]; !hasDue || rawResp["dueDate"] != nil {
		t.Fatalf("expected explicit dueDate: null in JSON, got %s", resp.Body.String())
	}

	// POST toggle
	resp = api.Post("/api/tasks/" + taskID.String() + "/toggle")
	if resp.Code != http.StatusOK || !strings.Contains(resp.Body.String(), `"status":"completed"`) {
		t.Fatalf("POST toggle failed: code=%d body=%s", resp.Code, resp.Body.String())
	}

	// PUT reorder
	resp = api.Put("/api/lists/"+listID.String()+"/tasks/reorder", map[string]any{
		"orderedTaskIds": []string{taskID.String()},
	})
	if resp.Code != http.StatusNoContent || len(capturedReorderInput.OrderedTaskIDs) != 1 {
		t.Fatalf("PUT reorder failed: code=%d body=%s", resp.Code, resp.Body.String())
	}

	// DELETE
	resp = api.Delete("/api/tasks/" + taskID.String())
	if resp.Code != http.StatusNoContent {
		t.Fatalf("DELETE failed: code=%d body=%s", resp.Code, resp.Body.String())
	}
}

func TestTasksHTTPErrorResponsesAuthValidationAnd503(t *testing.T) {
	t.Parallel()

	listID, _ := domainid.NewListID()
	taskID, _ := domainid.NewTaskID()
	nilUUID := "00000000-0000-0000-0000-000000000000"

	// Missing authctx -> 401 across all 6 endpoints
	unauthAPI := setupTestAPI(t, false, taskshttp.HandlerDeps{})
	if resp := unauthAPI.Get("/api/lists/" + listID.String() + "/tasks"); resp.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 on GET, got %d", resp.Code)
	}
	if resp := unauthAPI.Post("/api/lists/"+listID.String()+"/tasks", map[string]any{"title": "A"}); resp.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 on POST, got %d", resp.Code)
	}
	if resp := unauthAPI.Put("/api/tasks/"+taskID.String(), map[string]any{"title": "A", "description": nil, "priority": "low", "dueDate": nil}); resp.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 on PUT, got %d", resp.Code)
	}
	if resp := unauthAPI.Post("/api/tasks/" + taskID.String() + "/toggle"); resp.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 on toggle, got %d", resp.Code)
	}
	if resp := unauthAPI.Put("/api/lists/"+listID.String()+"/tasks/reorder", map[string]any{"orderedTaskIds": []string{taskID.String()}}); resp.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 on reorder, got %d", resp.Code)
	}
	if resp := unauthAPI.Delete("/api/tasks/" + taskID.String()); resp.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 on delete, got %d", resp.Code)
	}

	// Domain 404, 503 + Retry-After: 5, and nil UUID 400
	errAPI := setupTestAPI(t, true, taskshttp.HandlerDeps{
		ListTasksByList: fakeLister{fn: func(_ context.Context, _ tasksuc.ListTasksInput) ([]tasksuc.TaskOutput, error) {
			return nil, domainerr.Unavailable("UPSTREAM_UNAVAILABLE", "db down")
		}},
		CreateTask: fakeCreator{fn: func(_ context.Context, _ tasksuc.CreateTaskInput) (tasksuc.TaskOutput, error) {
			return tasksuc.TaskOutput{}, domainerr.InvalidInput("TASK_LIMIT_REACHED", "limit")
		}},
		UpdateTask: fakeUpdater{fn: func(_ context.Context, _ tasksuc.UpdateTaskInput) (tasksuc.TaskOutput, error) {
			return tasksuc.TaskOutput{}, domainerr.NotFound("TASK_NOT_FOUND", "missing")
		}},
		ToggleTaskStatus: fakeToggler{fn: func(_ context.Context, _ domainid.UserID, _ domainid.TaskID) (tasksuc.TaskOutput, error) {
			return tasksuc.TaskOutput{}, domainerr.NotFound("TASK_NOT_FOUND", "missing")
		}},
		ReorderTasks: fakeReorderer{fn: func(_ context.Context, _ tasksuc.ReorderTasksInput) error {
			return domainerr.InvalidInput("INVALID_TASK_REORDER", "bad")
		}},
		DeleteTask: fakeDeleter{fn: func(_ context.Context, _ domainid.UserID, _ domainid.TaskID) error {
			return domainerr.NotFound("TASK_NOT_FOUND", "missing")
		}},
	})

	resp503 := errAPI.Get("/api/lists/" + listID.String() + "/tasks")
	if resp503.Code != http.StatusServiceUnavailable || resp503.Header().Get("Retry-After") != "5" {
		t.Fatalf("expected 503 + Retry-After:5, got code=%d header=%q", resp503.Code, resp503.Header().Get("Retry-After"))
	}
	if resp := errAPI.Get("/api/lists/" + nilUUID + "/tasks"); resp.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for nil listId on GET, got %d", resp.Code)
	}
	if resp := errAPI.Post("/api/lists/"+nilUUID+"/tasks", map[string]any{"title": "A"}); resp.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for nil listId on POST, got %d", resp.Code)
	}
	if resp := errAPI.Post("/api/lists/"+listID.String()+"/tasks", map[string]any{"title": "A"}); resp.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 TASK_LIMIT_REACHED, got %d", resp.Code)
	}
	if resp := errAPI.Post("/api/lists/"+listID.String()+"/tasks", map[string]any{"title": "A", "dueDate": "2025-02-29"}); resp.Code != http.StatusBadRequest && resp.Code != http.StatusUnprocessableEntity {
		t.Fatalf("expected 400/422 for impossible dueDate, got %d", resp.Code)
	}
	if resp := errAPI.Put("/api/tasks/"+nilUUID, map[string]any{"title": "A", "description": nil, "priority": "low", "dueDate": nil}); resp.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for nil taskId on PUT, got %d", resp.Code)
	}
	if resp := errAPI.Put("/api/tasks/"+taskID.String(), map[string]any{"title": "A", "description": nil, "priority": "low", "dueDate": nil}); resp.Code != http.StatusNotFound {
		t.Fatalf("expected 404 on PUT, got %d", resp.Code)
	}
	if resp := errAPI.Post("/api/tasks/" + nilUUID + "/toggle"); resp.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for nil taskId on toggle, got %d", resp.Code)
	}
	if resp := errAPI.Post("/api/tasks/" + taskID.String() + "/toggle"); resp.Code != http.StatusNotFound {
		t.Fatalf("expected 404 on toggle, got %d", resp.Code)
	}
	if resp := errAPI.Put("/api/lists/"+nilUUID+"/tasks/reorder", map[string]any{"orderedTaskIds": []string{taskID.String()}}); resp.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for nil listId on reorder, got %d", resp.Code)
	}
	if resp := errAPI.Put("/api/lists/"+listID.String()+"/tasks/reorder", map[string]any{"orderedTaskIds": []string{taskID.String()}}); resp.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 on reorder, got %d", resp.Code)
	}
	if resp := errAPI.Delete("/api/tasks/" + nilUUID); resp.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for nil taskId on delete, got %d", resp.Code)
	}
	if resp := errAPI.Delete("/api/tasks/" + taskID.String()); resp.Code != http.StatusNotFound {
		t.Fatalf("expected 404 on delete, got %d", resp.Code)
	}
}
