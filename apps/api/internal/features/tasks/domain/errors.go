// Package tasksdomain defines the pure domain model, value objects, policies, and repository port for Tasks.
package tasksdomain

import (
	"errors"

	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
)

const (
	// CodeInvalidTaskTitle indicates a blank task title or one exceeding 160 UTF-8 runes.
	CodeInvalidTaskTitle = domainerr.Code("INVALID_TASK_TITLE")
	// CodeInvalidTaskDescription indicates a task description exceeding 1000 UTF-8 runes.
	CodeInvalidTaskDescription = domainerr.Code("INVALID_TASK_DESCRIPTION")
	// CodeInvalidTaskPriority indicates a priority outside low|medium|high.
	CodeInvalidTaskPriority = domainerr.Code("INVALID_TASK_PRIORITY")
	// CodeInvalidTaskStatus indicates a status outside pending|completed or an inconsistent completedAt invariant.
	CodeInvalidTaskStatus = domainerr.Code("INVALID_TASK_STATUS")
	// CodeInvalidTaskDueDate indicates a malformed or impossible calendar date (YYYY-MM-DD).
	CodeInvalidTaskDueDate = domainerr.Code("INVALID_TASK_DUE_DATE")
	// CodeTaskLimitReached indicates the target list has reached the 500-task limit.
	CodeTaskLimitReached = domainerr.Code("TASK_LIMIT_REACHED")
	// CodeTaskNotFound indicates the task does not exist or belongs to another user's list (anti-enumeration 404).
	CodeTaskNotFound = domainerr.Code("TASK_NOT_FOUND")
	// CodeInvalidTaskReorder indicates duplicate, missing, foreign, empty, or >500 task IDs on reorder.
	CodeInvalidTaskReorder = domainerr.Code("INVALID_TASK_REORDER")
	// CodeListNotFound mirrors the shared anti-enumeration 404 code when a parent list disappears (FK 23503).
	CodeListNotFound = domainerr.Code("LIST_NOT_FOUND")
)

var (
	// ErrTaskNotFound is returned by TaskRepository when a task does not exist.
	ErrTaskNotFound = errors.New("task not found")
	// ErrListNotFound is returned by TaskRepository when a foreign key violation (23503) proves the list vanished.
	ErrListNotFound = errors.New("list not found")
)

// ErrorCodes returns every task-owned ApiErrorCode for the closed OpenAPI catalog.
func ErrorCodes() []domainerr.Code {
	return []domainerr.Code{
		CodeInvalidTaskTitle,
		CodeInvalidTaskDescription,
		CodeInvalidTaskPriority,
		CodeInvalidTaskStatus,
		CodeInvalidTaskDueDate,
		CodeTaskLimitReached,
		CodeTaskNotFound,
		CodeInvalidTaskReorder,
	}
}
