package tasksdomain_test

import (
	"errors"
	"strings"
	"testing"
	"time"

	tasksdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/tasks/domain"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

func hasCode(err error, code domainerr.Code) bool {
	var domErr *domainerr.Error
	return errors.As(err, &domErr) && domErr.Code == code
}

func strPtr(s string) *string { return &s }

func mustTaskID(t *testing.T) domainid.TaskID {
	t.Helper()
	id, err := domainid.NewTaskID()
	if err != nil {
		t.Fatalf("new task id: %v", err)
	}
	return id
}

func mustListID(t *testing.T) domainid.ListID {
	t.Helper()
	id, err := domainid.NewListID()
	if err != nil {
		t.Fatalf("new list id: %v", err)
	}
	return id
}

func TestErrorCodesCatalog(t *testing.T) {
	t.Parallel()
	codes := tasksdomain.ErrorCodes()
	if len(codes) != 8 {
		t.Fatalf("got %d error codes, want 8", len(codes))
	}
}

func TestTitleValidation(t *testing.T) {
	t.Parallel()

	title, err := tasksdomain.NewTitle("  Revisar PR  ")
	if err != nil || title.String() != "Revisar PR" {
		t.Fatalf("unexpected title result: %q, err=%v", title.String(), err)
	}
	exactMax := strings.Repeat("é", tasksdomain.MaxTitleRunes)
	if got, err := tasksdomain.NewTitle(exactMax); err != nil || got.String() != exactMax {
		t.Fatalf("expected 160 runes to pass, err=%v", err)
	}
	for _, bad := range []string{"", "   \t\n ", strings.Repeat("a", tasksdomain.MaxTitleRunes+1)} {
		_, err := tasksdomain.NewTitle(bad)
		if !hasCode(err, tasksdomain.CodeInvalidTaskTitle) {
			t.Fatalf("expected INVALID_TASK_TITLE for %q, got %v", bad, err)
		}
	}
}

func TestDescriptionValidation(t *testing.T) {
	t.Parallel()

	if d, err := tasksdomain.NewDescription(nil); err != nil || d != nil {
		t.Fatalf("expected nil for nil input, got %v, %v", d, err)
	}
	if d, err := tasksdomain.NewDescription(strPtr("   \n\t ")); err != nil || d != nil {
		t.Fatalf("expected nil for blank input, got %v, %v", d, err)
	}
	exactMax := strings.Repeat("ç", tasksdomain.MaxDescriptionRunes)
	d, err := tasksdomain.NewDescription(&exactMax)
	if err != nil || d == nil || d.String() != exactMax {
		t.Fatalf("expected 1000 runes to pass, got %v, err=%v", d, err)
	}
	tooLong := strings.Repeat("a", tasksdomain.MaxDescriptionRunes+1)
	if _, err := tasksdomain.NewDescription(&tooLong); !hasCode(err, tasksdomain.CodeInvalidTaskDescription) {
		t.Fatalf("expected INVALID_TASK_DESCRIPTION, got %v", err)
	}
}

func TestStatusPriorityAndPositionValidation(t *testing.T) {
	t.Parallel()

	for _, valid := range []tasksdomain.Status{tasksdomain.StatusPending, tasksdomain.StatusCompleted} {
		parsed, err := tasksdomain.ParseStatus(" " + string(valid) + " ")
		if err != nil || parsed != valid || !parsed.IsValid() {
			t.Fatalf("ParseStatus(%q) failed: %v", valid, err)
		}
	}
	if _, err := tasksdomain.ParseStatus("archived"); !hasCode(err, tasksdomain.CodeInvalidTaskStatus) {
		t.Fatalf("expected INVALID_TASK_STATUS, got %v", err)
	}

	for _, valid := range []tasksdomain.Priority{tasksdomain.PriorityLow, tasksdomain.PriorityMedium, tasksdomain.PriorityHigh} {
		parsed, err := tasksdomain.ParsePriority(" " + string(valid) + " ")
		if err != nil || parsed != valid || !parsed.IsValid() {
			t.Fatalf("ParsePriority(%q) failed: %v", valid, err)
		}
	}
	if p, err := tasksdomain.ParsePriorityOrDefault("   "); err != nil || p != tasksdomain.PriorityMedium {
		t.Fatalf("expected medium default, got %q, %v", p, err)
	}
	if p, err := tasksdomain.ParsePriorityOrDefault("high"); err != nil || p != tasksdomain.PriorityHigh {
		t.Fatalf("expected high, got %q, %v", p, err)
	}
	if _, err := tasksdomain.ParsePriority("urgent"); !hasCode(err, tasksdomain.CodeInvalidTaskPriority) {
		t.Fatalf("expected INVALID_TASK_PRIORITY, got %v", err)
	}

	pos, err := tasksdomain.NewPosition(0)
	if err != nil || pos.Int() != 0 {
		t.Fatalf("expected position 0, got %d, %v", pos.Int(), err)
	}
	if _, err := tasksdomain.NewPosition(-1); !hasCode(err, domainerr.CodeInvalidPosition) {
		t.Fatalf("expected INVALID_POSITION, got %v", err)
	}
}

func TestCivilDateParsingAndConversion(t *testing.T) {
	t.Parallel()

	d, err := tasksdomain.ParseCivilDate("2024-02-29")
	if err != nil {
		t.Fatalf("leap year date failed: %v", err)
	}
	if d.String() != "2024-02-29" || d.Year() != 2024 || d.Month() != time.February || d.Day() != 29 {
		t.Fatalf("unexpected date parts: %+v", d)
	}
	wantUTC := time.Date(2024, time.February, 29, 0, 0, 0, 0, time.UTC)
	if !d.ToTimeUTC().Equal(wantUTC) {
		t.Fatalf("ToTimeUTC() = %v, want %v", d.ToTimeUTC(), wantUTC)
	}

	fromTime, err := tasksdomain.CivilDateFromTime(time.Date(2027, time.January, 2, 15, 30, 0, 0, time.UTC))
	if err != nil || fromTime.String() != "2027-01-02" {
		t.Fatalf("CivilDateFromTime unexpected: %v, %v", fromTime, err)
	}
	if _, err := tasksdomain.CivilDateFromTime(time.Time{}); !hasCode(err, tasksdomain.CodeInvalidTaskDueDate) {
		t.Fatalf("expected INVALID_TASK_DUE_DATE for zero time, got %v", err)
	}

	if opt, err := tasksdomain.ParseOptionalCivilDate(nil); err != nil || opt != nil {
		t.Fatalf("expected nil optional date, got %v, %v", opt, err)
	}
	if opt, err := tasksdomain.ParseOptionalCivilDate(strPtr("2027-12-31")); err != nil || opt == nil || opt.String() != "2027-12-31" {
		t.Fatalf("expected 2027-12-31, got %v, %v", opt, err)
	}
	if _, err := tasksdomain.ParseOptionalCivilDate(strPtr("bad")); !hasCode(err, tasksdomain.CodeInvalidTaskDueDate) {
		t.Fatalf("expected INVALID_TASK_DUE_DATE, got %v", err)
	}

	for _, bad := range []string{"", "2025-02-29", "2025-13-01", "2025-00-10", "2025/01/02", "2025-1-2", "0000-01-01", "2025-01-32", "2025-01-02T00:00:00Z"} {
		if _, err := tasksdomain.ParseCivilDate(bad); !hasCode(err, tasksdomain.CodeInvalidTaskDueDate) {
			t.Fatalf("expected INVALID_TASK_DUE_DATE for %q, got %v", bad, err)
		}
	}
}

func TestTodoTaskAggregateLifecycleAndInvariants(t *testing.T) {
	t.Parallel()

	taskID := mustTaskID(t)
	listID := mustListID(t)
	title, _ := tasksdomain.NewTitle("Escrever testes")
	desc, _ := tasksdomain.NewDescription(strPtr("Cobrir todos os fluxos"))
	due, _ := tasksdomain.ParseCivilDate("2027-02-15")
	pos, _ := tasksdomain.NewPosition(2)
	brt := time.FixedZone("BRT", -3*3600)
	now := time.Date(2027, time.January, 2, 10, 0, 0, 0, brt)

	task, err := tasksdomain.NewTodoTask(tasksdomain.TodoTaskParams{
		ID:          taskID,
		ListID:      listID,
		Title:       title,
		Description: desc,
		Priority:    tasksdomain.PriorityHigh,
		DueDate:     &due,
		Position:    pos,
		Now:         now,
	})
	if err != nil {
		t.Fatalf("NewTodoTask: %v", err)
	}
	if task.ID() != taskID || task.ListID() != listID || task.Title() != title ||
		task.Description().String() != "Cobrir todos os fluxos" ||
		task.Status() != tasksdomain.StatusPending || task.Priority() != tasksdomain.PriorityHigh ||
		task.DueDate().String() != "2027-02-15" || task.CompletedAt() != nil ||
		task.Position().Int() != 2 || task.CreatedAt().Location() != time.UTC ||
		!task.CreatedAt().Equal(now.UTC()) || !task.UpdatedAt().Equal(now.UTC()) {
		t.Fatalf("unexpected initial task state: %+v", task)
	}

	// Complete & idempotency
	t1 := now.Add(time.Hour)
	if err := task.ToggleStatus(t1); err != nil {
		t.Fatalf("ToggleStatus(complete): %v", err)
	}
	if task.Status() != tasksdomain.StatusCompleted || task.CompletedAt() == nil || !task.CompletedAt().Equal(t1.UTC()) {
		t.Fatalf("expected completed at t1, got status=%s completedAt=%v", task.Status(), task.CompletedAt())
	}
	t2 := t1.Add(time.Hour)
	if err := task.Complete(t2); err != nil {
		t.Fatalf("idempotent Complete: %v", err)
	}
	if !task.CompletedAt().Equal(t1.UTC()) || !task.UpdatedAt().Equal(t1.UTC()) {
		t.Fatalf("idempotent Complete must preserve original timestamps")
	}

	// Reopen & idempotency
	if err := task.ToggleStatus(t2); err != nil {
		t.Fatalf("ToggleStatus(reopen): %v", err)
	}
	if task.Status() != tasksdomain.StatusPending || task.CompletedAt() != nil || !task.UpdatedAt().Equal(t2.UTC()) {
		t.Fatalf("expected pending after toggle, got status=%s completedAt=%v", task.Status(), task.CompletedAt())
	}
	t3 := t2.Add(time.Hour)
	if err := task.Reopen(t3); err != nil {
		t.Fatalf("idempotent Reopen: %v", err)
	}
	if !task.UpdatedAt().Equal(t2.UTC()) {
		t.Fatalf("idempotent Reopen must preserve updatedAt")
	}

	// UpdateDetails clearing nullable fields
	newTitle, _ := tasksdomain.NewTitle("Atualizada")
	if err := task.UpdateDetails(newTitle, nil, tasksdomain.PriorityLow, nil, t3); err != nil {
		t.Fatalf("UpdateDetails: %v", err)
	}
	if task.Title() != newTitle || task.Description() != nil || task.Priority() != tasksdomain.PriorityLow ||
		task.DueDate() != nil || !task.UpdatedAt().Equal(t3.UTC()) {
		t.Fatalf("UpdateDetails did not clear nullable fields properly")
	}

	// UpdatePosition
	newPos, _ := tasksdomain.NewPosition(5)
	t4 := t3.Add(time.Minute)
	if err := task.UpdatePosition(newPos, t4); err != nil {
		t.Fatalf("UpdatePosition: %v", err)
	}
	if task.Position().Int() != 5 || !task.UpdatedAt().Equal(t4.UTC()) {
		t.Fatalf("UpdatePosition failed: pos=%d updatedAt=%v", task.Position().Int(), task.UpdatedAt())
	}
}

func TestTodoTaskValidationAndRehydrationErrors(t *testing.T) {
	t.Parallel()

	taskID := mustTaskID(t)
	listID := mustListID(t)
	title, _ := tasksdomain.NewTitle("Valida")
	pos, _ := tasksdomain.NewPosition(0)
	now := time.Date(2027, time.January, 2, 12, 0, 0, 0, time.UTC)

	if _, err := tasksdomain.NewTodoTask(tasksdomain.TodoTaskParams{ListID: listID, Title: title, Priority: tasksdomain.PriorityMedium, Position: pos, Now: now}); !hasCode(err, domainerr.CodeInvalidID) {
		t.Fatalf("expected INVALID_ID for zero task ID, got %v", err)
	}
	if _, err := tasksdomain.NewTodoTask(tasksdomain.TodoTaskParams{ID: taskID, Title: title, Priority: tasksdomain.PriorityMedium, Position: pos, Now: now}); !hasCode(err, domainerr.CodeInvalidID) {
		t.Fatalf("expected INVALID_ID for zero list ID, got %v", err)
	}
	if _, err := tasksdomain.NewTodoTask(tasksdomain.TodoTaskParams{ID: taskID, ListID: listID, Priority: tasksdomain.PriorityMedium, Position: pos, Now: now}); !hasCode(err, tasksdomain.CodeInvalidTaskTitle) {
		t.Fatalf("expected INVALID_TASK_TITLE for zero title, got %v", err)
	}
	if _, err := tasksdomain.NewTodoTask(tasksdomain.TodoTaskParams{ID: taskID, ListID: listID, Title: title, Priority: "bad", Position: pos, Now: now}); !hasCode(err, tasksdomain.CodeInvalidTaskPriority) {
		t.Fatalf("expected INVALID_TASK_PRIORITY, got %v", err)
	}
	if _, err := tasksdomain.NewTodoTask(tasksdomain.TodoTaskParams{ID: taskID, ListID: listID, Title: title, Priority: tasksdomain.PriorityMedium, Position: pos}); !hasCode(err, tasksdomain.CodeInvalidTaskStatus) {
		t.Fatalf("expected error for zero Now, got %v", err)
	}

	// Rehydrate invariant checks: status == StatusCompleted <=> completedAt != nil
	rehydrated, err := tasksdomain.RehydrateTodoTask(tasksdomain.TodoTaskSnapshot{
		ID: taskID, ListID: listID, Title: title, Status: tasksdomain.StatusCompleted,
		Priority: tasksdomain.PriorityMedium, CompletedAt: &now, Position: pos, CreatedAt: now, UpdatedAt: now,
	})
	if err != nil || rehydrated.Status() != tasksdomain.StatusCompleted || rehydrated.CompletedAt() == nil {
		t.Fatalf("valid completed rehydration failed: %v", err)
	}
	if _, err := tasksdomain.RehydrateTodoTask(tasksdomain.TodoTaskSnapshot{
		ID: taskID, ListID: listID, Title: title, Status: tasksdomain.StatusCompleted,
		Priority: tasksdomain.PriorityMedium, CompletedAt: nil, Position: pos, CreatedAt: now, UpdatedAt: now,
	}); !hasCode(err, tasksdomain.CodeInvalidTaskStatus) {
		t.Fatalf("expected completed without completedAt to fail, got %v", err)
	}
	zeroTime := time.Time{}
	if _, err := tasksdomain.RehydrateTodoTask(tasksdomain.TodoTaskSnapshot{
		ID: taskID, ListID: listID, Title: title, Status: tasksdomain.StatusCompleted,
		Priority: tasksdomain.PriorityMedium, CompletedAt: &zeroTime, Position: pos, CreatedAt: now, UpdatedAt: now,
	}); !hasCode(err, tasksdomain.CodeInvalidTaskStatus) {
		t.Fatalf("expected completed with zero completedAt to fail, got %v", err)
	}
	if _, err := tasksdomain.RehydrateTodoTask(tasksdomain.TodoTaskSnapshot{
		ID: taskID, ListID: listID, Title: title, Status: tasksdomain.StatusPending,
		Priority: tasksdomain.PriorityMedium, CompletedAt: &now, Position: pos, CreatedAt: now, UpdatedAt: now,
	}); !hasCode(err, tasksdomain.CodeInvalidTaskStatus) {
		t.Fatalf("expected pending with completedAt to fail, got %v", err)
	}
	if _, err := tasksdomain.RehydrateTodoTask(tasksdomain.TodoTaskSnapshot{
		ID: taskID, ListID: listID, Title: title, Status: "bad",
		Priority: tasksdomain.PriorityMedium, Position: pos, CreatedAt: now, UpdatedAt: now,
	}); !hasCode(err, tasksdomain.CodeInvalidTaskStatus) {
		t.Fatalf("expected invalid status to fail, got %v", err)
	}
	if _, err := tasksdomain.RehydrateTodoTask(tasksdomain.TodoTaskSnapshot{
		ID: taskID, ListID: listID, Title: title, Status: tasksdomain.StatusPending,
		Priority: tasksdomain.PriorityMedium, Position: pos, CreatedAt: time.Time{}, UpdatedAt: now,
	}); !hasCode(err, tasksdomain.CodeInvalidTaskStatus) {
		t.Fatalf("expected zero CreatedAt to fail, got %v", err)
	}
	if _, err := tasksdomain.RehydrateTodoTask(tasksdomain.TodoTaskSnapshot{
		ID: taskID, ListID: listID, Title: title, Status: tasksdomain.StatusPending,
		Priority: tasksdomain.PriorityMedium, Position: pos, CreatedAt: now, UpdatedAt: time.Time{},
	}); !hasCode(err, tasksdomain.CodeInvalidTaskStatus) {
		t.Fatalf("expected zero UpdatedAt to fail, got %v", err)
	}

	// Method validation guards
	if err := rehydrated.Complete(time.Time{}); !hasCode(err, tasksdomain.CodeInvalidTaskStatus) {
		t.Fatalf("expected zero timestamp rejection on Complete, got %v", err)
	}
	if err := rehydrated.Reopen(time.Time{}); !hasCode(err, tasksdomain.CodeInvalidTaskStatus) {
		t.Fatalf("expected zero timestamp rejection on Reopen, got %v", err)
	}
	if err := rehydrated.UpdateDetails(tasksdomain.Title{}, nil, tasksdomain.PriorityLow, nil, now); !hasCode(err, tasksdomain.CodeInvalidTaskTitle) {
		t.Fatalf("expected zero title rejection on UpdateDetails, got %v", err)
	}
	if err := rehydrated.UpdateDetails(title, nil, "bad", nil, now); !hasCode(err, tasksdomain.CodeInvalidTaskPriority) {
		t.Fatalf("expected invalid priority rejection on UpdateDetails, got %v", err)
	}
	if err := rehydrated.UpdateDetails(title, nil, tasksdomain.PriorityLow, nil, time.Time{}); !hasCode(err, tasksdomain.CodeInvalidTaskStatus) {
		t.Fatalf("expected zero time rejection on UpdateDetails, got %v", err)
	}
	if err := rehydrated.UpdatePosition(pos, time.Time{}); !hasCode(err, tasksdomain.CodeInvalidTaskStatus) {
		t.Fatalf("expected zero time rejection on UpdatePosition, got %v", err)
	}
}

func TestPoliciesLimitAndBuildReorderPlan(t *testing.T) {
	t.Parallel()

	if err := tasksdomain.EnsureWithinLimit(tasksdomain.MaxTasksPerList - 1); err != nil {
		t.Fatalf("expected 499 to be allowed, got %v", err)
	}
	if err := tasksdomain.EnsureWithinLimit(tasksdomain.MaxTasksPerList); !hasCode(err, tasksdomain.CodeTaskLimitReached) {
		t.Fatalf("expected TASK_LIMIT_REACHED at 500, got %v", err)
	}

	id1, id2, id3 := mustTaskID(t), mustTaskID(t), mustTaskID(t)
	plan, err := tasksdomain.BuildReorderPlan([]domainid.TaskID{id1, id2}, []domainid.TaskID{id2, id1})
	if err != nil || len(plan) != 2 || plan[0].ID != id2 || plan[0].Position.Int() != 0 || plan[1].ID != id1 || plan[1].Position.Int() != 1 {
		t.Fatalf("unexpected reorder plan: %+v, err=%v", plan, err)
	}

	// Empty, size mismatch, foreign ID, duplicate ID, and >500 cap
	if _, err := tasksdomain.BuildReorderPlan(nil, nil); !hasCode(err, tasksdomain.CodeInvalidTaskReorder) {
		t.Fatalf("expected empty reorder to fail, got %v", err)
	}
	if _, err := tasksdomain.BuildReorderPlan([]domainid.TaskID{id1, id2}, []domainid.TaskID{id1}); !hasCode(err, tasksdomain.CodeInvalidTaskReorder) {
		t.Fatalf("expected missing ID reorder to fail, got %v", err)
	}
	if _, err := tasksdomain.BuildReorderPlan([]domainid.TaskID{id1, id2}, []domainid.TaskID{id1, id3}); !hasCode(err, tasksdomain.CodeInvalidTaskReorder) {
		t.Fatalf("expected foreign ID reorder to fail, got %v", err)
	}
	if _, err := tasksdomain.BuildReorderPlan([]domainid.TaskID{id1, id2}, []domainid.TaskID{id1, id1}); !hasCode(err, tasksdomain.CodeInvalidTaskReorder) {
		t.Fatalf("expected duplicate ID reorder to fail, got %v", err)
	}
	overLimit := make([]domainid.TaskID, tasksdomain.MaxTasksPerList+1)
	for i := range overLimit {
		overLimit[i] = mustTaskID(t)
	}
	if _, err := tasksdomain.BuildReorderPlan(overLimit, overLimit); !hasCode(err, tasksdomain.CodeInvalidTaskReorder) {
		t.Fatalf("expected >500 reorder to fail, got %v", err)
	}
}
