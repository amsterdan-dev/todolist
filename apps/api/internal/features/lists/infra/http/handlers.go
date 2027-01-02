// Package listshttp exposes Huma v2 HTTP routes for the lists Bounded Context.
package listshttp

import (
	"context"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"

	listsuc "github.com/amsterdan-dev/todolist/apps/api/internal/features/lists/usecase"
	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/httpapi"
	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/observability"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/authctx"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

const (
	maxListBodyBytes = 64 * 1024
	retryAfterFive   = "5"
)

// ListCreator is the 1-method consumer interface for creating a TodoList.
type ListCreator interface {
	Execute(ctx context.Context, input listsuc.CreateListInput) (listsuc.ListOutput, error)
}

// UserListsLister is the 1-method consumer interface for listing a user's lists.
type UserListsLister interface {
	Execute(ctx context.Context, userID domainid.UserID) ([]listsuc.ListSummaryOutput, error)
}

// ListByIDGetter is the 1-method consumer interface for fetching a single list summary.
type ListByIDGetter interface {
	Execute(ctx context.Context, userID domainid.UserID, listID domainid.ListID) (listsuc.ListSummaryOutput, error)
}

// ListUpdater is the 1-method consumer interface for updating a list's metadata.
type ListUpdater interface {
	Execute(ctx context.Context, input listsuc.UpdateListInput) (listsuc.ListOutput, error)
}

// ListsReorderer is the 1-method consumer interface for atomically reordering lists.
type ListsReorderer interface {
	Execute(ctx context.Context, input listsuc.ReorderListsInput) error
}

// ListDeleter is the 1-method consumer interface for deleting a list.
type ListDeleter interface {
	Execute(ctx context.Context, userID domainid.UserID, listID domainid.ListID) error
}

// HandlerDeps bundles the minimal 1-method usecase interfaces consumed by lists HTTP handlers.
type HandlerDeps struct {
	CreateList    ListCreator
	ListUserLists UserListsLister
	GetListByID   ListByIDGetter
	UpdateList    ListUpdater
	ReorderLists  ListsReorderer
	DeleteList    ListDeleter
}

// ListResponse is the public OpenAPI DTO for a TodoList resource.
type ListResponse struct {
	ID           string    `json:"id" format:"uuid"`
	Title        string    `json:"title" example:"Trabalho"`
	Color        string    `json:"color" enum:"slate,blue,emerald,amber,rose,violet" example:"blue"`
	Illustration string    `json:"illustration" enum:"sunburst,botanical,wave,mountain,rocket,books,coffee,music,palette,compass,lightning,garden,city,paper-plane,stars" example:"rocket"`
	Position     int       `json:"position" minimum:"0" example:"0"`
	CreatedAt    time.Time `json:"createdAt"`
	UpdatedAt    time.Time `json:"updatedAt"`
}

// ListSummaryResponse enriches ListResponse with CQRS task progress counts.
type ListSummaryResponse struct {
	ListResponse
	TotalTasks     int `json:"totalTasks" minimum:"0" example:"5"`
	CompletedTasks int `json:"completedTasks" minimum:"0" example:"2"`
}

type listIDPathRequest struct {
	ListID string `path:"listId" format:"uuid" doc:"UUIDv7 identifier of the list."`
}

type createListRequest struct {
	Body struct {
		Title        string `json:"title" minLength:"1" maxLength:"80" doc:"List title (1..80 characters)."`
		Color        string `json:"color,omitempty" enum:"slate,blue,emerald,amber,rose,violet" doc:"Optional list color (defaults to slate)."`
		Illustration string `json:"illustration,omitempty" enum:"sunburst,botanical,wave,mountain,rocket,books,coffee,music,palette,compass,lightning,garden,city,paper-plane,stars" doc:"Optional 2D SVG cover illustration (defaults to sunburst)."`
	}
}

type updateListRequest struct {
	ListID string `path:"listId" format:"uuid" doc:"UUIDv7 identifier of the list."`
	Body   struct {
		Title        string `json:"title" minLength:"1" maxLength:"80" doc:"List title (1..80 characters)."`
		Color        string `json:"color" enum:"slate,blue,emerald,amber,rose,violet" doc:"List color."`
		Illustration string `json:"illustration" enum:"sunburst,botanical,wave,mountain,rocket,books,coffee,music,palette,compass,lightning,garden,city,paper-plane,stars" doc:"2D SVG cover illustration."`
	}
}

type reorderListsRequest struct {
	Body struct {
		OrderedListIDs []string `json:"orderedListIds" minItems:"1" maxItems:"200" doc:"Complete ordered list of all user list UUIDs."`
	}
}

type listResponseOutput struct {
	Body ListResponse
}

type listSummaryResponseOutput struct {
	Body ListSummaryResponse
}

type listSummariesResponseOutput struct {
	Body []ListSummaryResponse
}

// RegisterRoutes registers all authenticated /api/lists endpoints on the authenticated Huma group.
// Static routes (e.g. /api/lists/reorder) are registered before parameterized /{listId} routes.
func RegisterRoutes(api huma.API, deps HandlerDeps) {
	registerReadRoutes(api, deps)
	registerReorderAndDeleteRoutes(api, deps)
	registerCreateAndUpdateRoutes(api, deps)
}

func registerReadRoutes(api huma.API, deps HandlerDeps) {
	huma.Register(api, huma.Operation{
		OperationID: "listUserLists",
		Method:      http.MethodGet,
		Path:        "/api/lists",
		Summary:     "List all todo lists owned by the authenticated user",
		Tags:        []string{"Lists"},
		Errors:      []int{http.StatusUnauthorized, http.StatusTooManyRequests, http.StatusServiceUnavailable},
	}, handleListUserLists(deps.ListUserLists))

	huma.Register(api, huma.Operation{
		OperationID: "getListById",
		Method:      http.MethodGet,
		Path:        "/api/lists/{listId}",
		Summary:     "Get a single todo list summary by ID",
		Tags:        []string{"Lists"},
		Errors: []int{
			http.StatusBadRequest,
			http.StatusUnauthorized,
			http.StatusNotFound,
			http.StatusUnprocessableEntity,
			http.StatusTooManyRequests,
			http.StatusServiceUnavailable,
		},
	}, handleGetListByID(deps.GetListByID))
}

func registerCreateAndUpdateRoutes(api huma.API, deps HandlerDeps) {
	huma.Register(api, huma.Operation{
		OperationID:   "createList",
		Method:        http.MethodPost,
		Path:          "/api/lists",
		Summary:       "Create a new todo list",
		Tags:          []string{"Lists"},
		DefaultStatus: http.StatusCreated,
		MaxBodyBytes:  maxListBodyBytes,
		Errors: []int{
			http.StatusBadRequest,
			http.StatusUnauthorized,
			http.StatusRequestEntityTooLarge,
			http.StatusUnprocessableEntity,
			http.StatusTooManyRequests,
			http.StatusServiceUnavailable,
		},
	}, handleCreateList(deps.CreateList))

	huma.Register(api, huma.Operation{
		OperationID:  "updateList",
		Method:       http.MethodPut,
		Path:         "/api/lists/{listId}",
		Summary:      "Update title, color, and illustration of a todo list",
		Tags:         []string{"Lists"},
		MaxBodyBytes: maxListBodyBytes,
		Errors: []int{
			http.StatusBadRequest,
			http.StatusUnauthorized,
			http.StatusNotFound,
			http.StatusRequestEntityTooLarge,
			http.StatusUnprocessableEntity,
			http.StatusTooManyRequests,
			http.StatusServiceUnavailable,
		},
	}, handleUpdateList(deps.UpdateList))
}

func registerReorderAndDeleteRoutes(api huma.API, deps HandlerDeps) {
	huma.Register(api, huma.Operation{
		OperationID:   "reorderLists",
		Method:        http.MethodPut,
		Path:          "/api/lists/reorder",
		Summary:       "Atomically reorder all todo lists of the authenticated user",
		Tags:          []string{"Lists"},
		DefaultStatus: http.StatusNoContent,
		MaxBodyBytes:  maxListBodyBytes,
		Errors: []int{
			http.StatusBadRequest,
			http.StatusUnauthorized,
			http.StatusRequestEntityTooLarge,
			http.StatusUnprocessableEntity,
			http.StatusTooManyRequests,
			http.StatusServiceUnavailable,
		},
	}, handleReorderLists(deps.ReorderLists))

	huma.Register(api, huma.Operation{
		OperationID:   "deleteList",
		Method:        http.MethodDelete,
		Path:          "/api/lists/{listId}",
		Summary:       "Delete a todo list and cascade-delete all of its tasks",
		Tags:          []string{"Lists"},
		DefaultStatus: http.StatusNoContent,
		MaxBodyBytes:  maxListBodyBytes,
		Errors: []int{
			http.StatusBadRequest,
			http.StatusUnauthorized,
			http.StatusNotFound,
			http.StatusUnprocessableEntity,
			http.StatusTooManyRequests,
			http.StatusServiceUnavailable,
		},
	}, handleDeleteList(deps.DeleteList))
}

func handleListUserLists(uc UserListsLister) func(context.Context, *struct{}) (*listSummariesResponseOutput, error) {
	return func(ctx context.Context, _ *struct{}) (*listSummariesResponseOutput, error) {
		uid, err := requireUserID(ctx)
		if err != nil {
			return nil, err
		}
		items, err := uc.Execute(ctx, uid)
		if err != nil {
			return nil, mapError(ctx, err)
		}
		body := make([]ListSummaryResponse, 0, len(items))
		for _, item := range items {
			body = append(body, toListSummaryResponse(item))
		}
		return &listSummariesResponseOutput{Body: body}, nil
	}
}

func handleGetListByID(uc ListByIDGetter) func(context.Context, *listIDPathRequest) (*listSummaryResponseOutput, error) {
	return func(ctx context.Context, req *listIDPathRequest) (*listSummaryResponseOutput, error) {
		uid, err := requireUserID(ctx)
		if err != nil {
			return nil, err
		}
		listID, err := domainid.ParseListID(req.ListID)
		if err != nil {
			return nil, mapError(ctx, err)
		}
		item, err := uc.Execute(ctx, uid, listID)
		if err != nil {
			return nil, mapError(ctx, err)
		}
		return &listSummaryResponseOutput{Body: toListSummaryResponse(item)}, nil
	}
}

func handleCreateList(uc ListCreator) func(context.Context, *createListRequest) (*listResponseOutput, error) {
	return func(ctx context.Context, req *createListRequest) (*listResponseOutput, error) {
		uid, err := requireUserID(ctx)
		if err != nil {
			return nil, err
		}
		out, err := uc.Execute(ctx, listsuc.CreateListInput{
			UserID:       uid,
			Title:        req.Body.Title,
			Color:        req.Body.Color,
			Illustration: req.Body.Illustration,
		})
		if err != nil {
			return nil, mapError(ctx, err)
		}
		return &listResponseOutput{Body: toListResponse(out)}, nil
	}
}

func handleUpdateList(uc ListUpdater) func(context.Context, *updateListRequest) (*listResponseOutput, error) {
	return func(ctx context.Context, req *updateListRequest) (*listResponseOutput, error) {
		uid, err := requireUserID(ctx)
		if err != nil {
			return nil, err
		}
		listID, err := domainid.ParseListID(req.ListID)
		if err != nil {
			return nil, mapError(ctx, err)
		}
		out, err := uc.Execute(ctx, listsuc.UpdateListInput{
			UserID:       uid,
			ListID:       listID,
			Title:        req.Body.Title,
			Color:        req.Body.Color,
			Illustration: req.Body.Illustration,
		})
		if err != nil {
			return nil, mapError(ctx, err)
		}
		return &listResponseOutput{Body: toListResponse(out)}, nil
	}
}

func handleReorderLists(uc ListsReorderer) func(context.Context, *reorderListsRequest) (*struct{}, error) {
	return func(ctx context.Context, req *reorderListsRequest) (*struct{}, error) {
		uid, err := requireUserID(ctx)
		if err != nil {
			return nil, err
		}
		if err := uc.Execute(ctx, listsuc.ReorderListsInput{
			UserID:         uid,
			OrderedListIDs: req.Body.OrderedListIDs,
		}); err != nil {
			return nil, mapError(ctx, err)
		}
		return nil, nil
	}
}

func handleDeleteList(uc ListDeleter) func(context.Context, *listIDPathRequest) (*struct{}, error) {
	return func(ctx context.Context, req *listIDPathRequest) (*struct{}, error) {
		uid, err := requireUserID(ctx)
		if err != nil {
			return nil, err
		}
		listID, err := domainid.ParseListID(req.ListID)
		if err != nil {
			return nil, mapError(ctx, err)
		}
		if err := uc.Execute(ctx, uid, listID); err != nil {
			return nil, mapError(ctx, err)
		}
		return nil, nil
	}
}

func requireUserID(ctx context.Context) (domainid.UserID, error) {
	uid, ok := authctx.UserID(ctx)
	if !ok {
		return domainid.UserID{}, httpapi.NewProblem(
			http.StatusUnauthorized,
			"UNAUTHORIZED",
			"Authentication required.",
			observability.RequestIDFromContext(ctx),
		)
	}
	return uid, nil
}

func mapError(ctx context.Context, err error) error {
	problem := httpapi.MapDomainError(err, observability.RequestIDFromContext(ctx))
	if problem.GetStatus() == http.StatusServiceUnavailable {
		return huma.ErrorWithHeaders(problem, http.Header{"Retry-After": []string{retryAfterFive}})
	}
	return problem
}

func toListResponse(o listsuc.ListOutput) ListResponse {
	return ListResponse{
		ID:           o.ID,
		Title:        o.Title,
		Color:        o.Color,
		Illustration: o.Illustration,
		Position:     o.Position,
		CreatedAt:    o.CreatedAt,
		UpdatedAt:    o.UpdatedAt,
	}
}

func toListSummaryResponse(o listsuc.ListSummaryOutput) ListSummaryResponse {
	return ListSummaryResponse{
		ListResponse:   toListResponse(o.ListOutput),
		TotalTasks:     o.TotalTasks,
		CompletedTasks: o.CompletedTasks,
	}
}
