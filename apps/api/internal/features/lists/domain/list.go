package listsdomain

import (
	"time"

	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

// TodoList is the Aggregate Root of the lists Bounded Context.
type TodoList struct {
	id           domainid.ListID
	userID       domainid.UserID
	title        Title
	color        Color
	illustration Illustration
	position     Position
	createdAt    time.Time
	updatedAt    time.Time
}

// TodoListParams bundles fields for creating a new TodoList aggregate.
type TodoListParams struct {
	ID           domainid.ListID
	UserID       domainid.UserID
	Title        Title
	Color        Color
	Illustration Illustration
	Position     Position
	Now          time.Time
}

// TodoListSnapshot bundles persisted fields for rehydrating an existing TodoList aggregate.
type TodoListSnapshot struct {
	ID           domainid.ListID
	UserID       domainid.UserID
	Title        Title
	Color        Color
	Illustration Illustration
	Position     Position
	CreatedAt    time.Time
	UpdatedAt    time.Time
}

// NewTodoList constructs a new TodoList aggregate enforcing all structural invariants.
func NewTodoList(params TodoListParams) (*TodoList, error) {
	nowUTC := params.Now.UTC()
	return RehydrateTodoList(TodoListSnapshot{
		ID:           params.ID,
		UserID:       params.UserID,
		Title:        params.Title,
		Color:        params.Color,
		Illustration: params.Illustration,
		Position:     params.Position,
		CreatedAt:    nowUTC,
		UpdatedAt:    nowUTC,
	})
}

// RehydrateTodoList reconstitutes a persisted TodoList aggregate validating all invariants.
func RehydrateTodoList(snap TodoListSnapshot) (*TodoList, error) {
	if snap.ID.IsZero() {
		return nil, domainerr.InvalidInput(domainerr.CodeInvalidID, "list id is required")
	}
	if snap.UserID.IsZero() {
		return nil, domainerr.InvalidInput(domainerr.CodeInvalidUserID, "user id is required")
	}
	if snap.Title.String() == "" {
		return nil, domainerr.InvalidInput(CodeInvalidListTitle, "list title is required")
	}
	if _, err := ParseColor(string(snap.Color)); err != nil {
		return nil, err
	}
	if _, err := ParseIllustration(string(snap.Illustration)); err != nil {
		return nil, err
	}
	if snap.Position.Int() < 0 {
		return nil, domainerr.InvalidInput(domainerr.CodeInvalidPosition, "position must be non-negative")
	}
	return &TodoList{
		id:           snap.ID,
		userID:       snap.UserID,
		title:        snap.Title,
		color:        snap.Color,
		illustration: snap.Illustration,
		position:     snap.Position,
		createdAt:    snap.CreatedAt.UTC(),
		updatedAt:    snap.UpdatedAt.UTC(),
	}, nil
}

// UpdateDetails updates all editable metadata fields of the TodoList atomically.
func (l *TodoList) UpdateDetails(title Title, color Color, illustration Illustration, now time.Time) error {
	if title.String() == "" {
		return domainerr.InvalidInput(CodeInvalidListTitle, "list title is required")
	}
	if _, err := ParseColor(string(color)); err != nil {
		return err
	}
	if _, err := ParseIllustration(string(illustration)); err != nil {
		return err
	}
	l.title = title
	l.color = color
	l.illustration = illustration
	l.updatedAt = now.UTC()
	return nil
}

// UpdatePosition updates the TodoList's ordering position.
func (l *TodoList) UpdatePosition(position Position, now time.Time) error {
	if position.Int() < 0 {
		return domainerr.InvalidInput(domainerr.CodeInvalidPosition, "position must be non-negative")
	}
	l.position = position
	l.updatedAt = now.UTC()
	return nil
}

// ID returns the immutable ListID.
func (l *TodoList) ID() domainid.ListID { return l.id }

// UserID returns the immutable owner UserID.
func (l *TodoList) UserID() domainid.UserID { return l.userID }

// Title returns the list title VO.
func (l *TodoList) Title() Title { return l.title }

// Color returns the list color VO.
func (l *TodoList) Color() Color { return l.color }

// Illustration returns the list illustration VO.
func (l *TodoList) Illustration() Illustration { return l.illustration }

// Position returns the list position VO.
func (l *TodoList) Position() Position { return l.position }

// CreatedAt returns the UTC creation timestamp.
func (l *TodoList) CreatedAt() time.Time { return l.createdAt }

// UpdatedAt returns the UTC last-updated timestamp.
func (l *TodoList) UpdatedAt() time.Time { return l.updatedAt }
