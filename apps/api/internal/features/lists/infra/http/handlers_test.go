package listshttp_test

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/humatest"

	listshttp "github.com/amsterdan-dev/todolist/apps/api/internal/features/lists/infra/http"
	listsuc "github.com/amsterdan-dev/todolist/apps/api/internal/features/lists/usecase"
	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/httpapi"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/authctx"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

type stubListCreator struct {
	out listsuc.ListOutput
	err error
}

func (s *stubListCreator) Execute(_ context.Context, _ listsuc.CreateListInput) (listsuc.ListOutput, error) {
	return s.out, s.err
}

type stubUserListsLister struct {
	out []listsuc.ListSummaryOutput
	err error
}

func (s *stubUserListsLister) Execute(_ context.Context, _ domainid.UserID) ([]listsuc.ListSummaryOutput, error) {
	return s.out, s.err
}

type stubListByIDGetter struct {
	out listsuc.ListSummaryOutput
	err error
}

func (s *stubListByIDGetter) Execute(_ context.Context, _ domainid.UserID, _ domainid.ListID) (listsuc.ListSummaryOutput, error) {
	return s.out, s.err
}

type stubListUpdater struct {
	out listsuc.ListOutput
	err error
}

func (s *stubListUpdater) Execute(_ context.Context, _ listsuc.UpdateListInput) (listsuc.ListOutput, error) {
	return s.out, s.err
}

type stubListsReorderer struct {
	err error
}

func (s *stubListsReorderer) Execute(_ context.Context, _ listsuc.ReorderListsInput) error {
	return s.err
}

type stubListDeleter struct {
	err error
}

func (s *stubListDeleter) Execute(_ context.Context, _ domainid.UserID, _ domainid.ListID) error {
	return s.err
}

func setupListsAPI(t *testing.T, deps listshttp.HandlerDeps, withAuth bool) humatest.TestAPI {
	t.Helper()
	httpapi.ConfigureHumaErrorFactory()
	_, api := humatest.New(t)
	grp := huma.NewGroup(api)
	if withAuth {
		uid, _ := domainid.ParseUserID("uid-http-1")
		grp.UseMiddleware(func(hctx huma.Context, next func(huma.Context)) {
			next(huma.WithContext(hctx, authctx.WithUserID(hctx.Context(), uid)))
		})
	}
	listshttp.RegisterRoutes(grp, deps)
	return api
}

func TestListsHTTPEndpointsSuccessAndErrors(t *testing.T) {
	t.Parallel()

	listID, _ := domainid.NewListID()
	now := time.Date(2027, 1, 2, 10, 0, 0, 0, time.UTC)
	sampleOut := listsuc.ListOutput{
		ID:           listID.String(),
		Title:        "Trabalho",
		Color:        "blue",
		Illustration: "rocket",
		Position:     0,
		CreatedAt:    now,
		UpdatedAt:    now,
	}
	sampleSummary := listsuc.ListSummaryOutput{
		ListOutput:     sampleOut,
		TotalTasks:     4,
		CompletedTasks: 1,
	}

	api := setupListsAPI(t, listshttp.HandlerDeps{
		CreateList:    &stubListCreator{out: sampleOut},
		ListUserLists: &stubUserListsLister{out: []listsuc.ListSummaryOutput{sampleSummary}},
		GetListByID:   &stubListByIDGetter{out: sampleSummary},
		UpdateList:    &stubListUpdater{out: sampleOut},
		ReorderLists:  &stubListsReorderer{},
		DeleteList:    &stubListDeleter{},
	}, true)

	// GET /api/lists
	listResp := api.Get("/api/lists")
	if listResp.Code != http.StatusOK {
		t.Fatalf("GET /api/lists: got %d, want 200", listResp.Code)
	}
	var summaries []listshttp.ListSummaryResponse
	if err := json.Unmarshal(listResp.Body.Bytes(), &summaries); err != nil || len(summaries) != 1 || summaries[0].TotalTasks != 4 {
		t.Fatalf("unexpected summaries: %s err=%v", listResp.Body.String(), err)
	}

	// GET /api/lists/{listId}
	getResp := api.Get("/api/lists/" + listID.String())
	if getResp.Code != http.StatusOK {
		t.Fatalf("GET /api/lists/{id}: got %d, want 200", getResp.Code)
	}
	// Zero UUID rejected by domainid.ParseListID -> 400 INVALID_ID.
	nilUUID := "00000000-0000-0000-0000-000000000000"
	if resp := api.Get("/api/lists/" + nilUUID); resp.Code != http.StatusBadRequest {
		t.Fatalf("nil uuid GET: got %d, want 400", resp.Code)
	}

	// POST /api/lists -> 201
	createResp := api.Post("/api/lists", map[string]any{
		"title":        "Trabalho",
		"color":        "blue",
		"illustration": "rocket",
	})
	if createResp.Code != http.StatusCreated {
		t.Fatalf("POST /api/lists: got %d, want 201; body=%s", createResp.Code, createResp.Body.String())
	}
	if resp := api.Post("/api/lists", map[string]any{"title": ""}); resp.Code != http.StatusUnprocessableEntity {
		t.Fatalf("empty title POST: got %d, want 422", resp.Code)
	}
	if resp := api.Post("/api/lists", map[string]any{"title": strings.Repeat("a", 65*1024)}); resp.Code != http.StatusRequestEntityTooLarge {
		t.Fatalf("oversized body POST: got %d, want 413", resp.Code)
	}

	// PUT /api/lists/{listId} -> 200
	updateResp := api.Put("/api/lists/"+listID.String(), map[string]any{
		"title":        "Editada",
		"color":        "rose",
		"illustration": "stars",
	})
	if updateResp.Code != http.StatusOK {
		t.Fatalf("PUT /api/lists/{id}: got %d, want 200; body=%s", updateResp.Code, updateResp.Body.String())
	}
	if resp := api.Put("/api/lists/"+nilUUID, map[string]any{
		"title": "X", "color": "blue", "illustration": "stars",
	}); resp.Code != http.StatusBadRequest {
		t.Fatalf("nil uuid PUT: got %d, want 400", resp.Code)
	}

	// PUT /api/lists/reorder -> 204
	reorderResp := api.Put("/api/lists/reorder", map[string]any{
		"orderedListIds": []string{listID.String()},
	})
	if reorderResp.Code != http.StatusNoContent {
		t.Fatalf("PUT /api/lists/reorder: got %d, want 204; body=%s", reorderResp.Code, reorderResp.Body.String())
	}

	// DELETE /api/lists/{listId} -> 204
	delResp := api.Delete("/api/lists/" + listID.String())
	if delResp.Code != http.StatusNoContent {
		t.Fatalf("DELETE /api/lists/{id}: got %d, want 204", delResp.Code)
	}
	if resp := api.Delete("/api/lists/" + nilUUID); resp.Code != http.StatusBadRequest {
		t.Fatalf("nil uuid DELETE: got %d, want 400", resp.Code)
	}
}

func TestListsHTTPErrorMappingAndMissingAuthCtx(t *testing.T) {
	t.Parallel()

	listID, _ := domainid.NewListID()
	unavail := domainerr.Unavailable("UPSTREAM_UNAVAILABLE", "db down")
	notFound := domainerr.NotFound("LIST_NOT_FOUND", "missing")

	errAPI := setupListsAPI(t, listshttp.HandlerDeps{
		CreateList:    &stubListCreator{err: unavail},
		ListUserLists: &stubUserListsLister{err: unavail},
		GetListByID:   &stubListByIDGetter{err: notFound},
		UpdateList:    &stubListUpdater{err: notFound},
		ReorderLists:  &stubListsReorderer{err: domainerr.InvalidInput("INVALID_LIST_REORDER", "bad")},
		DeleteList:    &stubListDeleter{err: notFound},
	}, true)

	r1 := errAPI.Get("/api/lists")
	if r1.Code != http.StatusServiceUnavailable || r1.Header().Get("Retry-After") != "5" {
		t.Fatalf("expected 503 + Retry-After: 5, got %d / %q", r1.Code, r1.Header().Get("Retry-After"))
	}
	if r := errAPI.Get("/api/lists/" + listID.String()); r.Code != http.StatusNotFound {
		t.Fatalf("expected 404, got %d", r.Code)
	}
	if r := errAPI.Post("/api/lists", map[string]any{"title": "X"}); r.Code != http.StatusServiceUnavailable || r.Header().Get("Retry-After") != "5" {
		t.Fatalf("expected 503 on create, got %d", r.Code)
	}
	if r := errAPI.Put("/api/lists/"+listID.String(), map[string]any{"title": "X", "color": "blue", "illustration": "stars"}); r.Code != http.StatusNotFound {
		t.Fatalf("expected 404 on update, got %d", r.Code)
	}
	if r := errAPI.Put("/api/lists/reorder", map[string]any{"orderedListIds": []string{listID.String()}}); r.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 on reorder, got %d", r.Code)
	}
	if r := errAPI.Delete("/api/lists/" + listID.String()); r.Code != http.StatusNotFound {
		t.Fatalf("expected 404 on delete, got %d", r.Code)
	}

	// Missing authctx fails closed with 401 across all 6 endpoints.
	noAuthAPI := setupListsAPI(t, listshttp.HandlerDeps{
		CreateList:    &stubListCreator{},
		ListUserLists: &stubUserListsLister{},
		GetListByID:   &stubListByIDGetter{},
		UpdateList:    &stubListUpdater{},
		ReorderLists:  &stubListsReorderer{},
		DeleteList:    &stubListDeleter{},
	}, false)
	if noAuthAPI.Get("/api/lists").Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 on GET /api/lists without authctx")
	}
	if noAuthAPI.Get("/api/lists/"+listID.String()).Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 on GET /api/lists/{id} without authctx")
	}
	if noAuthAPI.Post("/api/lists", map[string]any{"title": "X"}).Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 on POST /api/lists without authctx")
	}
	if noAuthAPI.Put("/api/lists/"+listID.String(), map[string]any{"title": "X", "color": "blue", "illustration": "stars"}).Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 on PUT /api/lists/{id} without authctx")
	}
	if noAuthAPI.Put("/api/lists/reorder", map[string]any{"orderedListIds": []string{listID.String()}}).Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 on PUT /api/lists/reorder without authctx")
	}
	if noAuthAPI.Delete("/api/lists/"+listID.String()).Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 on DELETE /api/lists/{id} without authctx")
	}
}
