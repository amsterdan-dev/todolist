package tasksdomain

import (
	"fmt"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
)

const (
	// MinTitleRunes is the minimum trimmed rune count for a task title.
	MinTitleRunes = 1
	// MaxTitleRunes is the maximum trimmed rune count for a task title.
	MaxTitleRunes = 160
	// MaxDescriptionRunes is the maximum trimmed rune count for a task description.
	MaxDescriptionRunes = 1000
	civilDateLayout     = "2006-01-02"
	civilDateLength     = 10
)

// Title is an immutable trimmed task title (1..160 UTF-8 runes).
type Title struct {
	value string
}

// NewTitle trims whitespace and validates that a task title contains 1..160 UTF-8 runes.
func NewTitle(raw string) (Title, error) {
	trimmed := strings.TrimSpace(raw)
	length := utf8.RuneCountInString(trimmed)
	if length < MinTitleRunes || length > MaxTitleRunes {
		return Title{}, domainerr.InvalidInput(
			CodeInvalidTaskTitle,
			"task title must be between 1 and 160 characters",
		)
	}
	return Title{value: trimmed}, nil
}

// String returns the validated task title.
func (t Title) String() string {
	return t.value
}

// Description is an immutable optional trimmed task description (1..1000 UTF-8 runes when present).
type Description struct {
	value string
}

// NewDescription trims raw text, normalizing empty/whitespace-only values to nil.
func NewDescription(raw *string) (*Description, error) {
	if raw == nil {
		return nil, nil
	}
	trimmed := strings.TrimSpace(*raw)
	if trimmed == "" {
		return nil, nil
	}
	if utf8.RuneCountInString(trimmed) > MaxDescriptionRunes {
		return nil, domainerr.InvalidInput(
			CodeInvalidTaskDescription,
			"task description must not exceed 1000 characters",
		)
	}
	d := Description{value: trimmed}
	return &d, nil
}

// String returns the validated task description.
func (d Description) String() string {
	return d.value
}

// Status is the closed completion state of a task.
type Status string

const (
	// StatusPending indicates an incomplete task.
	StatusPending Status = "pending"
	// StatusCompleted indicates a completed task with a non-nil completedAt timestamp.
	StatusCompleted Status = "completed"
)

// ParseStatus validates a raw task status against the closed enum.
func ParseStatus(raw string) (Status, error) {
	s := Status(strings.TrimSpace(raw))
	if !s.IsValid() {
		return "", domainerr.InvalidInput(
			CodeInvalidTaskStatus,
			"task status must be pending or completed",
		)
	}
	return s, nil
}

// IsValid reports whether s is a supported task status.
func (s Status) IsValid() bool {
	switch s {
	case StatusPending, StatusCompleted:
		return true
	default:
		return false
	}
}

// Priority is the closed urgency level of a task.
type Priority string

const (
	// PriorityLow represents a low-priority task.
	PriorityLow Priority = "low"
	// PriorityMedium represents the default medium-priority task.
	PriorityMedium Priority = "medium"
	// PriorityHigh represents a high-priority task.
	PriorityHigh Priority = "high"
)

// ParsePriority validates a raw priority against low|medium|high.
func ParsePriority(raw string) (Priority, error) {
	p := Priority(strings.TrimSpace(raw))
	if !p.IsValid() {
		return "", domainerr.InvalidInput(
			CodeInvalidTaskPriority,
			"task priority must be low, medium, or high",
		)
	}
	return p, nil
}

// ParsePriorityOrDefault parses raw priority, defaulting blank input to PriorityMedium.
func ParsePriorityOrDefault(raw string) (Priority, error) {
	if strings.TrimSpace(raw) == "" {
		return PriorityMedium, nil
	}
	return ParsePriority(raw)
}

// IsValid reports whether p is a supported task priority.
func (p Priority) IsValid() bool {
	switch p {
	case PriorityLow, PriorityMedium, PriorityHigh:
		return true
	default:
		return false
	}
}

// Position is a non-negative zero-based ordering index within a list.
type Position struct {
	value int
}

// NewPosition constructs a Position, rejecting negative integers.
func NewPosition(v int) (Position, error) {
	if v < 0 {
		return Position{}, domainerr.InvalidInput(
			domainerr.CodeInvalidPosition,
			"position must be greater than or equal to zero",
		)
	}
	return Position{value: v}, nil
}

// Int returns the zero-based position integer.
func (p Position) Int() int {
	return p.value
}

// CivilDate represents a pure timezone-free Gregorian calendar date (YYYY-MM-DD).
type CivilDate struct {
	year  int
	month time.Month
	day   int
}

// ParseCivilDate validates an exact YYYY-MM-DD calendar date using pure stdlib without timezone drift.
func ParseCivilDate(raw string) (CivilDate, error) {
	if len(raw) != civilDateLength || raw[4] != '-' || raw[7] != '-' {
		return CivilDate{}, domainerr.InvalidInput(
			CodeInvalidTaskDueDate,
			"dueDate must be a valid YYYY-MM-DD calendar date",
		)
	}
	parsed, err := time.Parse(civilDateLayout, raw)
	if err != nil || parsed.Format(civilDateLayout) != raw || parsed.Year() < 1 {
		return CivilDate{}, domainerr.InvalidInput(
			CodeInvalidTaskDueDate,
			"dueDate must be a valid YYYY-MM-DD calendar date",
		)
	}
	return CivilDate{
		year:  parsed.Year(),
		month: parsed.Month(),
		day:   parsed.Day(),
	}, nil
}

// ParseOptionalCivilDate parses a nullable YYYY-MM-DD string pointer.
func ParseOptionalCivilDate(raw *string) (*CivilDate, error) {
	if raw == nil {
		return nil, nil
	}
	parsed, err := ParseCivilDate(*raw)
	if err != nil {
		return nil, err
	}
	return &parsed, nil
}

// CivilDateFromTime extracts the calendar date components from a time.Time value.
func CivilDateFromTime(t time.Time) (CivilDate, error) {
	if t.IsZero() {
		return CivilDate{}, domainerr.InvalidInput(
			CodeInvalidTaskDueDate,
			"dueDate must be a valid calendar date",
		)
	}
	return ParseCivilDate(t.UTC().Format(civilDateLayout))
}

// String formats the date in canonical YYYY-MM-DD notation.
func (d CivilDate) String() string {
	return fmt.Sprintf("%04d-%02d-%02d", d.year, int(d.month), d.day)
}

// Year returns the 4-digit year.
func (d CivilDate) Year() int {
	return d.year
}

// Month returns the calendar month.
func (d CivilDate) Month() time.Month {
	return d.month
}

// Day returns the day of the month.
func (d CivilDate) Day() int {
	return d.day
}

// ToTimeUTC converts the calendar date to midnight UTC for SQL DATE binding.
func (d CivilDate) ToTimeUTC() time.Time {
	return time.Date(d.year, d.month, d.day, 0, 0, 0, 0, time.UTC)
}
