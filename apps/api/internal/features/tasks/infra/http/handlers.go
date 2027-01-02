// Package taskshttp exposes Huma v2 HTTP routes for the tasks Bounded Context.
package taskshttp

import (
	"context"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"

	tasksuc "github.com/amsterdan-dev/todolist/apps/api/internal/features/tasks/usecase"
	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/httpapi"
	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/observability"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/authctx"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

const (
	maxTaskBodyBytes = 64 * 1024
	retryAfterFive   = "5"
)

// TaskCreator is the 1-method consumer interface for creating a TodoTask.
type TaskCreator interface {
	Execute(ctx context.Context, input tasksuc.CreateTaskInput) (tasksuc.TaskOutput, error)
}

// ListTasksLister is the 1-method consumer interface for listing tasks of a list.
type ListTasksLister interface {
	Execute(ctx context.Context, input tasksuc.ListTasksInput) ([]tasksuc.TaskOutput, error)
}

// TaskUpdater is the 1-method consumer interface for PUT updating a task.
type TaskUpdater interface {
	Execute(ctx context.Context, input tasksuc.UpdateTaskInput) (tasksuc.TaskOutput, error)
}

// TaskStatusToggler is the 1-method consumer interface for toggling task completion status.
type TaskStatusToggler interface {
	Execute(ctx context.Context, userID domainid.UserID, taskID domainid.TaskID) (tasksuc.TaskOutput, error)
}

// TasksReorderer is the 1-method consumer interface for atomically reordering tasks in a list.
type TasksReorderer interface {
	Execute(ctx context.Context, input tasksuc.ReorderTasksInput) error
}

// TaskDeleter is the 1-method consumer interface for deleting a task.
type TaskDeleter interface {
	Execute(ctx context.Context, userID domainid.UserID, taskID domainid.TaskID) error
}

// HandlerDeps bundles minimal 1-method usecase interfaces consumed by tasks HTTP handlers.
type HandlerDeps struct {
	CreateTask       TaskCreator
	ListTasksByList  ListTasksLister
	UpdateTask       TaskUpdater
	ToggleTaskStatus TaskStatusToggler
	ReorderTasks     TasksReorderer
	DeleteTask       TaskDeleter
}

// TaskResponse is the public OpenAPI DTO for a TodoTask resource.
type TaskResponse struct {
	ID          string                `json:"id" format:"uuid"`
	ListID      string                `json:"listId" format:"uuid"`
	Title       string                `json:"title" example:"Revisar PR"`
	Description *string               `json:"description" nullable:"true"`
	Status      string                `json:"status" enum:"pending,completed" example:"pending"`
	Priority    string                `json:"priority" enum:"low,medium,high" example:"medium"`
	DueDate     *httpapi.CivilDateDTO `json:"dueDate" nullable:"true"`
	CompletedAt *time.Time            `json:"completedAt" nullable:"true"`
	Position    int                   `json:"position" minimum:"0" example:"0"`
	CreatedAt   time.Time             `json:"createdAt"`
	UpdatedAt   time.Time             `json:"updatedAt"`
}

type listTasksRequest struct {
	ListID   string `path:"listId" format:"uuid" doc:"UUIDv7 identifier of the parent list."`
	Status   string `query:"status" required:"false" enum:"pending,completed" doc:"Optional completion status filter."`
	Priority string `query:"priority" required:"false" enum:"low,medium,high" doc:"Optional priority filter."`
}

type createTaskRequest struct {
	ListID string `path:"listId" format:"uuid" doc:"UUIDv7 identifier of the parent list."`
	Body   struct {
		Title       string                `json:"title" minLength:"1" maxLength:"160" doc:"Task title (1..160 characters)."`
		Description *string               `json:"description,omitempty" nullable:"true" maxLength:"1000" doc:"Optional task description (up to 1000 characters)."`
		Priority    string                `json:"priority,omitempty" enum:"low,medium,high" doc:"Optional priority (defaults to medium)."`
		DueDate     *httpapi.CivilDateDTO `json:"dueDate,omitempty" nullable:"true" doc:"Optional civil due date (YYYY-MM-DD)."`
	}
}

type updateTaskRequest struct {
	TaskID string `path:"taskId" format:"uuid" doc:"UUIDv7 identifier of the task."`
	Body   struct {
		Title       string                `json:"title" minLength:"1" maxLength:"160" doc:"Task title (1..160 characters)."`
		Description *string               `json:"description" nullable:"true" maxLength:"1000" doc:"Task description; send null to clear."`
		Priority    string                `json:"priority" enum:"low,medium,high" doc:"Task priority."`
		DueDate     *httpapi.CivilDateDTO `json:"dueDate" nullable:"true" doc:"Civil due date (YYYY-MM-DD); send null to clear."`
	}
}

type taskIDPathRequest struct {
	TaskID string `path:"taskId" format:"uuid" doc:"UUIDv7 identifier of the task."`
}

type reorderTasksRequest struct {
	ListID string `path:"listId" format:"uuid" doc:"UUIDv7 identifier of the parent list."`
	Body   struct {
		OrderedTaskIDs []string `json:"orderedTaskIds" minItems:"1" maxItems:"500" doc:"Complete ordered list of all task UUIDs in the list."`
	}
}

type taskResponseOutput struct {
	Body TaskResponse
}

type tasksListResponseOutput struct {
	Body []TaskResponse
}

// RegisterRoutes registers all authenticated task endpoints on the authenticated Huma group.
func RegisterRoutes(api huma.API, deps HandlerDeps) {
	registerListAndCreateRoutes(api, deps)
	registerReorderAndDeleteRoutes(api, deps)
	registerUpdateAndToggleRoutes(api, deps)
}

func registerListAndCreateRoutes(api huma.API, deps HandlerDeps) {
	huma.Register(api, huma.Operation{
		OperationID: "listTasksByList",
		Method:      http.MethodGet,
		Path:        "/api/lists/{listId}/tasks",
		Summary:     "List all tasks in a list with optional status and priority filters",
		Tags:        []string{"Tasks"},
		Errors: []int{
			http.StatusBadRequest,
			http.StatusUnauthorized,
			http.StatusNotFound,
			http.StatusUnprocessableEntity,
			http.StatusTooManyRequests,
			http.StatusServiceUnavailable,
		},
	}, handleListTasksByList(deps.ListTasksByList))

	huma.Register(api, huma.Operation{
		OperationID:   "createTask",
		Method:        http.MethodPost,
		Path:          "/api/lists/{listId}/tasks",
		Summary:       "Create a new task inside a list",
		Tags:          []string{"Tasks"},
		DefaultStatus: http.StatusCreated,
		MaxBodyBytes:  maxTaskBodyBytes,
		Errors: []int{
			http.StatusBadRequest,
			http.StatusUnauthorized,
			http.StatusNotFound,
			http.StatusRequestEntityTooLarge,
			http.StatusUnprocessableEntity,
			http.StatusTooManyRequests,
			http.StatusServiceUnavailable,
		},
	}, handleCreateTask(deps.CreateTask))
}

func registerReorderAndDeleteRoutes(api huma.API, deps HandlerDeps) {
	huma.Register(api, huma.Operation{
		OperationID:   "reorderTasks",
		Method:        http.MethodPut,
		Path:          "/api/lists/{listId}/tasks/reorder",
		Summary:       "Atomically reorder all tasks inside a list",
		Tags:          []string{"Tasks"},
		DefaultStatus: http.StatusNoContent,
		MaxBodyBytes:  maxTaskBodyBytes,
		Errors: []int{
			http.StatusBadRequest,
			http.StatusUnauthorized,
			http.StatusNotFound,
			http.StatusRequestEntityTooLarge,
			http.StatusUnprocessableEntity,
			http.StatusTooManyRequests,
			http.StatusServiceUnavailable,
		},
	}, handleReorderTasks(deps.ReorderTasks))

	huma.Register(api, huma.Operation{
		OperationID:   "deleteTask",
		Method:        http.MethodDelete,
		Path:          "/api/tasks/{taskId}",
		Summary:       "Permanently delete a task",
		Tags:          []string{"Tasks"},
		DefaultStatus: http.StatusNoContent,
		MaxBodyBytes:  maxTaskBodyBytes,
		Errors: []int{
			http.StatusBadRequest,
			http.StatusUnauthorized,
			http.StatusNotFound,
			http.StatusUnprocessableEntity,
			http.StatusTooManyRequests,
			http.StatusServiceUnavailable,
		},
	}, handleDeleteTask(deps.DeleteTask))
}

func registerUpdateAndToggleRoutes(api huma.API, deps HandlerDeps) {
	huma.Register(api, huma.Operation{
		OperationID:  "updateTask",
		Method:       http.MethodPut,
		Path:         "/api/tasks/{taskId}",
		Summary:      "Replace editable fields of a task (explicit null clears description or dueDate)",
		Tags:         []string{"Tasks"},
		MaxBodyBytes: maxTaskBodyBytes,
		Errors: []int{
			http.StatusBadRequest,
			http.StatusUnauthorized,
			http.StatusNotFound,
			http.StatusRequestEntityTooLarge,
			http.StatusUnprocessableEntity,
			http.StatusTooManyRequests,
			http.StatusServiceUnavailable,
		},
	}, handleUpdateTask(deps.UpdateTask))

	huma.Register(api, huma.Operation{
		OperationID:  "toggleTaskStatus",
		Method:       http.MethodPost,
		Path:         "/api/tasks/{taskId}/toggle",
		Summary:      "Toggle a task between pending and completed",
		Tags:         []string{"Tasks"},
		MaxBodyBytes: maxTaskBodyBytes,
		Errors: []int{
			http.StatusBadRequest,
			http.StatusUnauthorized,
			http.StatusNotFound,
			http.StatusUnprocessableEntity,
			http.StatusTooManyRequests,
			http.StatusServiceUnavailable,
		},
	}, handleToggleTaskStatus(deps.ToggleTaskStatus))
}

func handleListTasksByList(uc ListTasksLister) func(context.Context, *listTasksRequest) (*tasksListResponseOutput, error) {
	return func(ctx context.Context, req *listTasksRequest) (*tasksListResponseOutput, error) {
		uid, err := requireUserID(ctx)
		if err != nil {
			return nil, err
		}
		listID, err := domainid.ParseListID(req.ListID)
		if err != nil {
			return nil, mapError(ctx, err)
		}
		items, err := uc.Execute(ctx, tasksuc.ListTasksInput{
			UserID:   uid,
			ListID:   listID,
			Status:   req.Status,
			Priority: req.Priority,
		})
		if err != nil {
			return nil, mapError(ctx, err)
		}
		body := make([]TaskResponse, 0, len(items))
		for _, item := range items {
			body = append(body, toTaskResponse(item))
		}
		return &tasksListResponseOutput{Body: body}, nil
	}
}

func handleCreateTask(uc TaskCreator) func(context.Context, *createTaskRequest) (*taskResponseOutput, error) {
	return func(ctx context.Context, req *createTaskRequest) (*taskResponseOutput, error) {
		uid, err := requireUserID(ctx)
		if err != nil {
			return nil, err
		}
		listID, err := domainid.ParseListID(req.ListID)
		if err != nil {
			return nil, mapError(ctx, err)
		}
		out, err := uc.Execute(ctx, tasksuc.CreateTaskInput{
			UserID:      uid,
			ListID:      listID,
			Title:       req.Body.Title,
			Description: req.Body.Description,
			Priority:    req.Body.Priority,
			DueDate:     civilDateDTOToStringPtr(req.Body.DueDate),
		})
		if err != nil {
			return nil, mapError(ctx, err)
		}
		return &taskResponseOutput{Body: toTaskResponse(out)}, nil
	}
}

func handleUpdateTask(uc TaskUpdater) func(context.Context, *updateTaskRequest) (*taskResponseOutput, error) {
	return func(ctx context.Context, req *updateTaskRequest) (*taskResponseOutput, error) {
		uid, err := requireUserID(ctx)
		if err != nil {
			return nil, err
		}
		taskID, err := domainid.ParseTaskID(req.TaskID)
		if err != nil {
			return nil, mapError(ctx, err)
		}
		out, err := uc.Execute(ctx, tasksuc.UpdateTaskInput{
			UserID:      uid,
			TaskID:      taskID,
			Title:       req.Body.Title,
			Description: req.Body.Description,
			Priority:    req.Body.Priority,
			DueDate:     civilDateDTOToStringPtr(req.Body.DueDate),
		})
		if err != nil {
			return nil, mapError(ctx, err)
		}
		return &taskResponseOutput{Body: toTaskResponse(out)}, nil
	}
}

func handleToggleTaskStatus(uc TaskStatusToggler) func(context.Context, *taskIDPathRequest) (*taskResponseOutput, error) {
	return func(ctx context.Context, req *taskIDPathRequest) (*taskResponseOutput, error) {
		uid, err := requireUserID(ctx)
		if err != nil {
			return nil, err
		}
		taskID, err := domainid.ParseTaskID(req.TaskID)
		if err != nil {
			return nil, mapError(ctx, err)
		}
		out, err := uc.Execute(ctx, uid, taskID)
		if err != nil {
			return nil, mapError(ctx, err)
		}
		return &taskResponseOutput{Body: toTaskResponse(out)}, nil
	}
}

func handleReorderTasks(uc TasksReorderer) func(context.Context, *reorderTasksRequest) (*struct{}, error) {
	return func(ctx context.Context, req *reorderTasksRequest) (*struct{}, error) {
		uid, err := requireUserID(ctx)
		if err != nil {
			return nil, err
		}
		listID, err := domainid.ParseListID(req.ListID)
		if err != nil {
			return nil, mapError(ctx, err)
		}
		if err := uc.Execute(ctx, tasksuc.ReorderTasksInput{
			UserID:         uid,
			ListID:         listID,
			OrderedTaskIDs: req.Body.OrderedTaskIDs,
		}); err != nil {
			return nil, mapError(ctx, err)
		}
		return nil, nil
	}
}

func handleDeleteTask(uc TaskDeleter) func(context.Context, *taskIDPathRequest) (*struct{}, error) {
	return func(ctx context.Context, req *taskIDPathRequest) (*struct{}, error) {
		uid, err := requireUserID(ctx)
		if err != nil {
			return nil, err
		}
		taskID, err := domainid.ParseTaskID(req.TaskID)
		if err != nil {
			return nil, mapError(ctx, err)
		}
		if err := uc.Execute(ctx, uid, taskID); err != nil {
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

func civilDateDTOToStringPtr(d *httpapi.CivilDateDTO) *string {
	if d == nil {
		return nil
	}
	s := d.String()
	return &s
}

func toTaskResponse(o tasksuc.TaskOutput) TaskResponse {
	var due *httpapi.CivilDateDTO
	if o.DueDate != nil {
		d := httpapi.CivilDateDTO(*o.DueDate)
		due = &d
	}
	return TaskResponse{
		ID:          o.ID,
		ListID:      o.ListID,
		Title:       o.Title,
		Description: o.Description,
		Status:      o.Status,
		Priority:    o.Priority,
		DueDate:     due,
		CompletedAt: o.CompletedAt,
		Position:    o.Position,
		CreatedAt:   o.CreatedAt,
		UpdatedAt:   o.UpdatedAt,
	}
}
