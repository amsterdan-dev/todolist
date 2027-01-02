package tasksdomain

import (
	"time"

	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

// TodoTask is the Aggregate Root for a single actionable task within a TodoList.
type TodoTask struct {
	id          domainid.TaskID
	listID      domainid.ListID
	title       Title
	description *Description
	status      Status
	priority    Priority
	dueDate     *CivilDate
	completedAt *time.Time
	position    Position
	createdAt   time.Time
	updatedAt   time.Time
}

// TodoTaskParams carries validated value objects required to create a brand-new TodoTask.
type TodoTaskParams struct {
	ID          domainid.TaskID
	ListID      domainid.ListID
	Title       Title
	Description *Description
	Priority    Priority
	DueDate     *CivilDate
	Position    Position
	Now         time.Time
}

// TodoTaskSnapshot carries persisted state for strict rehydration of an existing TodoTask.
type TodoTaskSnapshot struct {
	ID          domainid.TaskID
	ListID      domainid.ListID
	Title       Title
	Description *Description
	Status      Status
	Priority    Priority
	DueDate     *CivilDate
	CompletedAt *time.Time
	Position    Position
	CreatedAt   time.Time
	UpdatedAt   time.Time
}

// NewTodoTask constructs a new pending TodoTask aggregate enforcing all creation invariants.
func NewTodoTask(params TodoTaskParams) (*TodoTask, error) {
	if err := validateCommonFields(params.ID, params.ListID, params.Title, params.Priority, params.Position); err != nil {
		return nil, err
	}
	if params.Now.IsZero() {
		return nil, domainerr.InvalidInput(CodeInvalidTaskStatus, "creation timestamp is required")
	}
	nowUTC := params.Now.UTC()
	return &TodoTask{
		id:          params.ID,
		listID:      params.ListID,
		title:       params.Title,
		description: cloneDescription(params.Description),
		status:      StatusPending,
		priority:    params.Priority,
		dueDate:     cloneCivilDate(params.DueDate),
		completedAt: nil,
		position:    params.Position,
		createdAt:   nowUTC,
		updatedAt:   nowUTC,
	}, nil
}

// RehydrateTodoTask rebuilds a persisted TodoTask while enforcing the completedAt <-> status invariant.
func RehydrateTodoTask(snap TodoTaskSnapshot) (*TodoTask, error) {
	if err := validateCommonFields(snap.ID, snap.ListID, snap.Title, snap.Priority, snap.Position); err != nil {
		return nil, err
	}
	if !snap.Status.IsValid() {
		return nil, domainerr.InvalidInput(CodeInvalidTaskStatus, "invalid task status")
	}
	if err := validateCompletionInvariant(snap.Status, snap.CompletedAt); err != nil {
		return nil, err
	}
	if snap.CreatedAt.IsZero() || snap.UpdatedAt.IsZero() {
		return nil, domainerr.InvalidInput(CodeInvalidTaskStatus, "timestamps are required")
	}
	return &TodoTask{
		id:          snap.ID,
		listID:      snap.ListID,
		title:       snap.Title,
		description: cloneDescription(snap.Description),
		status:      snap.Status,
		priority:    snap.Priority,
		dueDate:     cloneCivilDate(snap.DueDate),
		completedAt: cloneTimeUTC(snap.CompletedAt),
		position:    snap.Position,
		createdAt:   snap.CreatedAt.UTC(),
		updatedAt:   snap.UpdatedAt.UTC(),
	}, nil
}

// Complete transitions a pending task to completed (idempotent if already completed).
func (t *TodoTask) Complete(now time.Time) error {
	if now.IsZero() {
		return domainerr.InvalidInput(CodeInvalidTaskStatus, "completion timestamp is required")
	}
	if t.status == StatusCompleted {
		return nil
	}
	nowUTC := now.UTC()
	t.status = StatusCompleted
	t.completedAt = &nowUTC
	t.updatedAt = nowUTC
	return nil
}

// Reopen transitions a completed task back to pending (idempotent if already pending).
func (t *TodoTask) Reopen(now time.Time) error {
	if now.IsZero() {
		return domainerr.InvalidInput(CodeInvalidTaskStatus, "reopen timestamp is required")
	}
	if t.status == StatusPending {
		return nil
	}
	t.status = StatusPending
	t.completedAt = nil
	t.updatedAt = now.UTC()
	return nil
}

// ToggleStatus flips a pending task to completed or a completed task back to pending.
func (t *TodoTask) ToggleStatus(now time.Time) error {
	if t.status == StatusPending {
		return t.Complete(now)
	}
	return t.Reopen(now)
}

// UpdateDetails replaces all PUT-editable fields (nil clears description or dueDate).
func (t *TodoTask) UpdateDetails(
	title Title,
	description *Description,
	priority Priority,
	dueDate *CivilDate,
	now time.Time,
) error {
	if title.String() == "" {
		return domainerr.InvalidInput(CodeInvalidTaskTitle, "task title is required")
	}
	if !priority.IsValid() {
		return domainerr.InvalidInput(CodeInvalidTaskPriority, "invalid task priority")
	}
	if now.IsZero() {
		return domainerr.InvalidInput(CodeInvalidTaskStatus, "update timestamp is required")
	}
	t.title = title
	t.description = cloneDescription(description)
	t.priority = priority
	t.dueDate = cloneCivilDate(dueDate)
	t.updatedAt = now.UTC()
	return nil
}

// UpdatePosition updates the task's ordering position and updatedAt timestamp.
func (t *TodoTask) UpdatePosition(pos Position, now time.Time) error {
	if pos.Int() < 0 {
		return domainerr.InvalidInput(domainerr.CodeInvalidPosition, "position must be non-negative")
	}
	if now.IsZero() {
		return domainerr.InvalidInput(CodeInvalidTaskStatus, "update timestamp is required")
	}
	t.position = pos
	t.updatedAt = now.UTC()
	return nil
}

// ID returns the task identifier.
func (t *TodoTask) ID() domainid.TaskID { return t.id }

// ListID returns the owning list identifier.
func (t *TodoTask) ListID() domainid.ListID { return t.listID }

// Title returns the task title value object.
func (t *TodoTask) Title() Title { return t.title }

// Description returns a defensive copy of the optional description.
func (t *TodoTask) Description() *Description { return cloneDescription(t.description) }

// Status returns the current completion status.
func (t *TodoTask) Status() Status { return t.status }

// Priority returns the current urgency priority.
func (t *TodoTask) Priority() Priority { return t.priority }

// DueDate returns a defensive copy of the optional calendar due date.
func (t *TodoTask) DueDate() *CivilDate { return cloneCivilDate(t.dueDate) }

// CompletedAt returns a defensive copy of the UTC completion timestamp, if completed.
func (t *TodoTask) CompletedAt() *time.Time { return cloneTimeUTC(t.completedAt) }

// Position returns the task's zero-based position.
func (t *TodoTask) Position() Position { return t.position }

// CreatedAt returns the UTC creation timestamp.
func (t *TodoTask) CreatedAt() time.Time { return t.createdAt }

// UpdatedAt returns the UTC last-update timestamp.
func (t *TodoTask) UpdatedAt() time.Time { return t.updatedAt }

func validateCommonFields(
	id domainid.TaskID,
	listID domainid.ListID,
	title Title,
	priority Priority,
	pos Position,
) error {
	if id.IsZero() || listID.IsZero() {
		return domainerr.InvalidInput(domainerr.CodeInvalidID, "task ID and list ID are required")
	}
	if title.String() == "" {
		return domainerr.InvalidInput(CodeInvalidTaskTitle, "task title is required")
	}
	if !priority.IsValid() {
		return domainerr.InvalidInput(CodeInvalidTaskPriority, "invalid task priority")
	}
	if pos.Int() < 0 {
		return domainerr.InvalidInput(domainerr.CodeInvalidPosition, "position must be non-negative")
	}
	return nil
}

func validateCompletionInvariant(status Status, completedAt *time.Time) error {
	if status == StatusCompleted {
		if completedAt == nil || completedAt.IsZero() {
			return domainerr.InvalidInput(
				CodeInvalidTaskStatus,
				"completed tasks must carry a non-zero completedAt timestamp",
			)
		}
		return nil
	}
	if completedAt != nil {
		return domainerr.InvalidInput(
			CodeInvalidTaskStatus,
			"pending tasks must not carry a completedAt timestamp",
		)
	}
	return nil
}

func cloneDescription(d *Description) *Description {
	if d == nil {
		return nil
	}
	cp := *d
	return &cp
}

func cloneCivilDate(d *CivilDate) *CivilDate {
	if d == nil {
		return nil
	}
	cp := *d
	return &cp
}

func cloneTimeUTC(ts *time.Time) *time.Time {
	if ts == nil {
		return nil
	}
	utc := ts.UTC()
	return &utc
}
