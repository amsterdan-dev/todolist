package tasksuc

import (
	"context"
	"errors"
	"strings"

	tasksdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/tasks/domain"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/clock"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/tx"
)

// CreateTask creates a new TodoTask atomically inside an owned TodoList.
type CreateTask struct {
	tasks     tasksdomain.TaskRepository
	ownership ListOwnershipChecker
	txMgr     tx.Transactor
	clk       clock.Clock
}

// NewCreateTask constructs CreateTask.
func NewCreateTask(
	tasks tasksdomain.TaskRepository,
	ownership ListOwnershipChecker,
	txMgr tx.Transactor,
	clk clock.Clock,
) *CreateTask {
	return &CreateTask{tasks: tasks, ownership: ownership, txMgr: txMgr, clk: clk}
}

// Execute validates inputs, checks list ownership, locks list ordering, enforces the 500-task cap, and persists.
func (u *CreateTask) Execute(ctx context.Context, input CreateTaskInput) (TaskOutput, error) {
	title, desc, priority, dueDate, err := parseTaskInputs(input.Title, input.Description, input.Priority, input.DueDate, true)
	if err != nil {
		return TaskOutput{}, err
	}
	taskID, err := domainid.NewTaskID()
	if err != nil {
		return TaskOutput{}, err
	}

	var created *tasksdomain.TodoTask
	err = u.txMgr.WithinTx(ctx, func(txCtx context.Context) error {
		if ownErr := u.ownership.EnsureOwned(txCtx, input.ListID, input.UserID); ownErr != nil {
			return ownErr
		}
		state, lockErr := u.tasks.LockListOrdering(txCtx, input.ListID)
		if lockErr != nil {
			return lockErr
		}
		if limitErr := tasksdomain.EnsureWithinLimit(state.Count); limitErr != nil {
			return limitErr
		}
		task, newErr := tasksdomain.NewTodoTask(tasksdomain.TodoTaskParams{
			ID:          taskID,
			ListID:      input.ListID,
			Title:       title,
			Description: desc,
			Priority:    priority,
			DueDate:     dueDate,
			Position:    state.NextPosition,
			Now:         u.clk.Now(),
		})
		if newErr != nil {
			return newErr
		}
		created, lockErr = u.tasks.Create(txCtx, task)
		if errors.Is(lockErr, tasksdomain.ErrListNotFound) {
			return domainerr.NotFound(tasksdomain.CodeListNotFound, "list not found")
		}
		return lockErr
	})
	if err != nil {
		return TaskOutput{}, err
	}
	return toTaskOutput(created), nil
}

// ListTasksByList returns tasks belonging to an owned list with optional status/priority filters.
type ListTasksByList struct {
	tasks     tasksdomain.TaskRepository
	ownership ListOwnershipChecker
}

// NewListTasksByList constructs ListTasksByList.
func NewListTasksByList(tasks tasksdomain.TaskRepository, ownership ListOwnershipChecker) *ListTasksByList {
	return &ListTasksByList{tasks: tasks, ownership: ownership}
}

// Execute validates optional filters, checks list ownership, and returns ordered task DTOs.
func (u *ListTasksByList) Execute(ctx context.Context, input ListTasksInput) ([]TaskOutput, error) {
	filter, err := parseTaskFilter(input.Status, input.Priority)
	if err != nil {
		return nil, err
	}
	if err := u.ownership.EnsureOwned(ctx, input.ListID, input.UserID); err != nil {
		return nil, err
	}
	items, err := u.tasks.FindByList(ctx, input.ListID, filter)
	if err != nil {
		return nil, err
	}
	out := make([]TaskOutput, 0, len(items))
	for _, item := range items {
		out = append(out, toTaskOutput(item))
	}
	return out, nil
}

// UpdateTask replaces all PUT-editable fields of an owned task.
type UpdateTask struct {
	tasks     tasksdomain.TaskRepository
	ownership ListOwnershipChecker
	clk       clock.Clock
}

// NewUpdateTask constructs UpdateTask.
func NewUpdateTask(
	tasks tasksdomain.TaskRepository,
	ownership ListOwnershipChecker,
	clk clock.Clock,
) *UpdateTask {
	return &UpdateTask{tasks: tasks, ownership: ownership, clk: clk}
}

// Execute validates fields, loads the task, confirms list ownership, applies UpdateDetails, and saves.
func (u *UpdateTask) Execute(ctx context.Context, input UpdateTaskInput) (TaskOutput, error) {
	title, desc, priority, dueDate, err := parseTaskInputs(input.Title, input.Description, input.Priority, input.DueDate, false)
	if err != nil {
		return TaskOutput{}, err
	}
	task, err := loadOwnedTask(ctx, u.tasks, u.ownership, input.TaskID, input.UserID)
	if err != nil {
		return TaskOutput{}, err
	}
	if err := task.UpdateDetails(title, desc, priority, dueDate, u.clk.Now()); err != nil {
		return TaskOutput{}, err
	}
	updated, err := u.tasks.Update(ctx, task)
	if err != nil {
		if errors.Is(err, tasksdomain.ErrTaskNotFound) {
			return TaskOutput{}, domainerr.NotFound(tasksdomain.CodeTaskNotFound, "task not found")
		}
		return TaskOutput{}, err
	}
	return toTaskOutput(updated), nil
}

// ToggleTaskStatus flips an owned task between pending and completed.
type ToggleTaskStatus struct {
	tasks     tasksdomain.TaskRepository
	ownership ListOwnershipChecker
	clk       clock.Clock
}

// NewToggleTaskStatus constructs ToggleTaskStatus.
func NewToggleTaskStatus(
	tasks tasksdomain.TaskRepository,
	ownership ListOwnershipChecker,
	clk clock.Clock,
) *ToggleTaskStatus {
	return &ToggleTaskStatus{tasks: tasks, ownership: ownership, clk: clk}
}

// Execute loads the task, verifies ownership, toggles status, and persists the change.
func (u *ToggleTaskStatus) Execute(
	ctx context.Context,
	userID domainid.UserID,
	taskID domainid.TaskID,
) (TaskOutput, error) {
	task, err := loadOwnedTask(ctx, u.tasks, u.ownership, taskID, userID)
	if err != nil {
		return TaskOutput{}, err
	}
	if err := task.ToggleStatus(u.clk.Now()); err != nil {
		return TaskOutput{}, err
	}
	updated, err := u.tasks.Update(ctx, task)
	if err != nil {
		if errors.Is(err, tasksdomain.ErrTaskNotFound) {
			return TaskOutput{}, domainerr.NotFound(tasksdomain.CodeTaskNotFound, "task not found")
		}
		return TaskOutput{}, err
	}
	return toTaskOutput(updated), nil
}

// ReorderTasks atomically reorders all tasks within an owned list.
type ReorderTasks struct {
	tasks     tasksdomain.TaskRepository
	ownership ListOwnershipChecker
	txMgr     tx.Transactor
	clk       clock.Clock
}

// NewReorderTasks constructs ReorderTasks.
func NewReorderTasks(
	tasks tasksdomain.TaskRepository,
	ownership ListOwnershipChecker,
	txMgr tx.Transactor,
	clk clock.Clock,
) *ReorderTasks {
	return &ReorderTasks{tasks: tasks, ownership: ownership, txMgr: txMgr, clk: clk}
}

// Execute validates task IDs, verifies list ownership inside a tx, locks task IDs, and persists dense order.
func (u *ReorderTasks) Execute(ctx context.Context, input ReorderTasksInput) error {
	if len(input.OrderedTaskIDs) == 0 || len(input.OrderedTaskIDs) > tasksdomain.MaxTasksPerList {
		return domainerr.InvalidInput(
			tasksdomain.CodeInvalidTaskReorder,
			"orderedTaskIds must contain between 1 and 500 task IDs",
		)
	}
	requested := make([]domainid.TaskID, 0, len(input.OrderedTaskIDs))
	for _, raw := range input.OrderedTaskIDs {
		id, err := domainid.ParseTaskID(raw)
		if err != nil {
			return err
		}
		requested = append(requested, id)
	}
	return u.txMgr.WithinTx(ctx, func(txCtx context.Context) error {
		if err := u.ownership.EnsureOwned(txCtx, input.ListID, input.UserID); err != nil {
			return err
		}
		existing, err := u.tasks.LockListTaskIDs(txCtx, input.ListID)
		if err != nil {
			return err
		}
		plan, err := tasksdomain.BuildReorderPlan(existing, requested)
		if err != nil {
			return err
		}
		return u.tasks.SaveOrder(txCtx, input.ListID, plan, u.clk.Now())
	})
}

// DeleteTask permanently deletes an owned task.
type DeleteTask struct {
	tasks     tasksdomain.TaskRepository
	ownership ListOwnershipChecker
}

// NewDeleteTask constructs DeleteTask.
func NewDeleteTask(tasks tasksdomain.TaskRepository, ownership ListOwnershipChecker) *DeleteTask {
	return &DeleteTask{tasks: tasks, ownership: ownership}
}

// Execute verifies ownership of taskID and deletes it, returning TASK_NOT_FOUND if absent or foreign.
func (u *DeleteTask) Execute(ctx context.Context, userID domainid.UserID, taskID domainid.TaskID) error {
	if _, err := loadOwnedTask(ctx, u.tasks, u.ownership, taskID, userID); err != nil {
		return err
	}
	err := u.tasks.Delete(ctx, taskID)
	if errors.Is(err, tasksdomain.ErrTaskNotFound) {
		return domainerr.NotFound(tasksdomain.CodeTaskNotFound, "task not found")
	}
	return err
}

func parseTaskInputs(
	rawTitle string,
	rawDesc *string,
	rawPriority string,
	rawDueDate *string,
	defaultPriority bool,
) (tasksdomain.Title, *tasksdomain.Description, tasksdomain.Priority, *tasksdomain.CivilDate, error) {
	title, err := tasksdomain.NewTitle(rawTitle)
	if err != nil {
		return tasksdomain.Title{}, nil, "", nil, err
	}
	desc, err := tasksdomain.NewDescription(rawDesc)
	if err != nil {
		return tasksdomain.Title{}, nil, "", nil, err
	}
	var priority tasksdomain.Priority
	if defaultPriority {
		priority, err = tasksdomain.ParsePriorityOrDefault(rawPriority)
	} else {
		priority, err = tasksdomain.ParsePriority(rawPriority)
	}
	if err != nil {
		return tasksdomain.Title{}, nil, "", nil, err
	}
	dueDate, err := tasksdomain.ParseOptionalCivilDate(rawDueDate)
	if err != nil {
		return tasksdomain.Title{}, nil, "", nil, err
	}
	return title, desc, priority, dueDate, nil
}

func parseTaskFilter(rawStatus, rawPriority string) (tasksdomain.TaskFilter, error) {
	var filter tasksdomain.TaskFilter
	if strings.TrimSpace(rawStatus) != "" {
		st, err := tasksdomain.ParseStatus(rawStatus)
		if err != nil {
			return tasksdomain.TaskFilter{}, err
		}
		filter.Status = &st
	}
	if strings.TrimSpace(rawPriority) != "" {
		pr, err := tasksdomain.ParsePriority(rawPriority)
		if err != nil {
			return tasksdomain.TaskFilter{}, err
		}
		filter.Priority = &pr
	}
	return filter, nil
}

func loadOwnedTask(
	ctx context.Context,
	repo tasksdomain.TaskRepository,
	ownership ListOwnershipChecker,
	taskID domainid.TaskID,
	userID domainid.UserID,
) (*tasksdomain.TodoTask, error) {
	task, err := repo.FindByID(ctx, taskID)
	if err != nil {
		if errors.Is(err, tasksdomain.ErrTaskNotFound) {
			return nil, domainerr.NotFound(tasksdomain.CodeTaskNotFound, "task not found")
		}
		return nil, err
	}
	if err := ownership.EnsureOwned(ctx, task.ListID(), userID); err != nil {
		if errors.Is(err, domainerr.NotFound(tasksdomain.CodeListNotFound, "")) {
			return nil, domainerr.NotFound(tasksdomain.CodeTaskNotFound, "task not found")
		}
		return nil, err
	}
	return task, nil
}

func toTaskOutput(t *tasksdomain.TodoTask) TaskOutput {
	var desc *string
	if d := t.Description(); d != nil {
		s := d.String()
		desc = &s
	}
	var due *string
	if dd := t.DueDate(); dd != nil {
		s := dd.String()
		due = &s
	}
	return TaskOutput{
		ID:          t.ID().String(),
		ListID:      t.ListID().String(),
		Title:       t.Title().String(),
		Description: desc,
		Status:      string(t.Status()),
		Priority:    string(t.Priority()),
		DueDate:     due,
		CompletedAt: t.CompletedAt(),
		Position:    t.Position().Int(),
		CreatedAt:   t.CreatedAt(),
		UpdatedAt:   t.UpdatedAt(),
	}
}
