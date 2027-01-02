package tasksuc_test

import (
	"context"
	"errors"
	"slices"
	"testing"
	"time"

	tasksdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/tasks/domain"
	tasksuc "github.com/amsterdan-dev/todolist/apps/api/internal/features/tasks/usecase"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/clock"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

type txCtxKey struct{}

type fakeTransactor struct {
	commits   int
	rollbacks int
	err       error
}

func (f *fakeTransactor) WithinTx(ctx context.Context, fn func(context.Context) error) error {
	if f.err != nil {
		return f.err
	}
	txCtx := context.WithValue(ctx, txCtxKey{}, true)
	if err := fn(txCtx); err != nil {
		f.rollbacks++
		return err
	}
	f.commits++
	return nil
}

func requireInTx(ctx context.Context) error {
	if inTx, _ := ctx.Value(txCtxKey{}).(bool); !inTx {
		return errors.New("operation requires active transaction")
	}
	return nil
}

type fakeOwnership struct {
	owned map[domainid.ListID]domainid.UserID
	err   error
}

func (f *fakeOwnership) EnsureOwned(_ context.Context, listID domainid.ListID, userID domainid.UserID) error {
	if f.err != nil {
		return f.err
	}
	if owner, ok := f.owned[listID]; ok && owner == userID {
		return nil
	}
	return domainerr.NotFound(tasksdomain.CodeListNotFound, "list not found")
}

type fakeTaskRepo struct {
	tasks          map[domainid.TaskID]*tasksdomain.TodoTask
	overrideCount  int
	createErr      error
	findByIDErr    error
	findByListErr  error
	updateErr      error
	deleteErr      error
	lockErr        error
	lockIDsErr     error
	saveOrderErr   error
	lastFilter     tasksdomain.TaskFilter
	savedOrderList domainid.ListID
}

func newFakeTaskRepo() *fakeTaskRepo {
	return &fakeTaskRepo{tasks: make(map[domainid.TaskID]*tasksdomain.TodoTask)}
}

func (r *fakeTaskRepo) LockListOrdering(ctx context.Context, listID domainid.ListID) (tasksdomain.ListOrderingState, error) {
	if err := requireInTx(ctx); err != nil {
		return tasksdomain.ListOrderingState{}, err
	}
	if r.lockErr != nil {
		return tasksdomain.ListOrderingState{}, r.lockErr
	}
	count := 0
	maxPos := -1
	for _, t := range r.tasks {
		if t.ListID() == listID {
			count++
			if t.Position().Int() > maxPos {
				maxPos = t.Position().Int()
			}
		}
	}
	if r.overrideCount > 0 {
		count = r.overrideCount
	}
	pos, _ := tasksdomain.NewPosition(maxPos + 1)
	return tasksdomain.ListOrderingState{Count: count, NextPosition: pos}, nil
}

func (r *fakeTaskRepo) LockListTaskIDs(ctx context.Context, listID domainid.ListID) ([]domainid.TaskID, error) {
	if err := requireInTx(ctx); err != nil {
		return nil, err
	}
	if r.lockIDsErr != nil {
		return nil, r.lockIDsErr
	}
	items := r.sortedByList(listID)
	ids := make([]domainid.TaskID, 0, len(items))
	for _, item := range items {
		ids = append(ids, item.ID())
	}
	return ids, nil
}

func (r *fakeTaskRepo) Create(_ context.Context, task *tasksdomain.TodoTask) (*tasksdomain.TodoTask, error) {
	if r.createErr != nil {
		return nil, r.createErr
	}
	r.tasks[task.ID()] = task
	return task, nil
}

func (r *fakeTaskRepo) FindByID(_ context.Context, id domainid.TaskID) (*tasksdomain.TodoTask, error) {
	if r.findByIDErr != nil {
		return nil, r.findByIDErr
	}
	t, ok := r.tasks[id]
	if !ok {
		return nil, tasksdomain.ErrTaskNotFound
	}
	return t, nil
}

func (r *fakeTaskRepo) FindByList(_ context.Context, listID domainid.ListID, filter tasksdomain.TaskFilter) ([]*tasksdomain.TodoTask, error) {
	r.lastFilter = filter
	if r.findByListErr != nil {
		return nil, r.findByListErr
	}
	items := r.sortedByList(listID)
	out := make([]*tasksdomain.TodoTask, 0, len(items))
	for _, item := range items {
		if filter.Status != nil && item.Status() != *filter.Status {
			continue
		}
		if filter.Priority != nil && item.Priority() != *filter.Priority {
			continue
		}
		out = append(out, item)
	}
	return out, nil
}

func (r *fakeTaskRepo) Update(_ context.Context, task *tasksdomain.TodoTask) (*tasksdomain.TodoTask, error) {
	if r.updateErr != nil {
		return nil, r.updateErr
	}
	if _, ok := r.tasks[task.ID()]; !ok {
		return nil, tasksdomain.ErrTaskNotFound
	}
	r.tasks[task.ID()] = task
	return task, nil
}

func (r *fakeTaskRepo) SaveOrder(ctx context.Context, listID domainid.ListID, plan []tasksdomain.ReorderEntry, updatedAt time.Time) error {
	if err := requireInTx(ctx); err != nil {
		return err
	}
	if r.saveOrderErr != nil {
		return r.saveOrderErr
	}
	r.savedOrderList = listID
	for _, entry := range plan {
		if item, ok := r.tasks[entry.ID]; ok {
			_ = item.UpdatePosition(entry.Position, updatedAt)
		}
	}
	return nil
}

func (r *fakeTaskRepo) Delete(_ context.Context, id domainid.TaskID) error {
	if r.deleteErr != nil {
		return r.deleteErr
	}
	if _, ok := r.tasks[id]; !ok {
		return tasksdomain.ErrTaskNotFound
	}
	delete(r.tasks, id)
	return nil
}

func (r *fakeTaskRepo) sortedByList(listID domainid.ListID) []*tasksdomain.TodoTask {
	items := make([]*tasksdomain.TodoTask, 0)
	for _, t := range r.tasks {
		if t.ListID() == listID {
			items = append(items, t)
		}
	}
	slices.SortFunc(items, func(a, b *tasksdomain.TodoTask) int {
		return a.Position().Int() - b.Position().Int()
	})
	return items
}

func strPtr(s string) *string { return &s }

func hasCode(err error, code domainerr.Code) bool {
	var domErr *domainerr.Error
	return errors.As(err, &domErr) && domErr.Code == code
}

func TestCreateAndListTasksByList(t *testing.T) {
	t.Parallel()

	ctx := context.Background()
	userID, _ := domainid.ParseUserID("user-1")
	otherUser, _ := domainid.ParseUserID("user-2")
	listID, _ := domainid.NewListID()
	now := time.Date(2027, time.January, 2, 10, 0, 0, 0, time.UTC)

	repo := newFakeTaskRepo()
	own := &fakeOwnership{owned: map[domainid.ListID]domainid.UserID{listID: userID}}
	txMgr := &fakeTransactor{}

	createUC := tasksuc.NewCreateTask(repo, own, txMgr, clock.Fixed(now))
	listUC := tasksuc.NewListTasksByList(repo, own)

	// Empty list returns non-nil empty slice
	empty, err := listUC.Execute(ctx, tasksuc.ListTasksInput{UserID: userID, ListID: listID})
	if err != nil || empty == nil || len(empty) != 0 {
		t.Fatalf("expected non-nil empty slice, got %#v, err=%v", empty, err)
	}

	out1, err := createUC.Execute(ctx, tasksuc.CreateTaskInput{
		UserID:      userID,
		ListID:      listID,
		Title:       "Primeira tarefa",
		Description: strPtr("Detalhes"),
		Priority:    "",
		DueDate:     strPtr("2027-02-10"),
	})
	if err != nil {
		t.Fatalf("CreateTask #1: %v", err)
	}
	if out1.Priority != "medium" || out1.Status != "pending" || out1.Position != 0 ||
		out1.Description == nil || *out1.Description != "Detalhes" ||
		out1.DueDate == nil || *out1.DueDate != "2027-02-10" || out1.CompletedAt != nil {
		t.Fatalf("unexpected CreateTask output: %+v", out1)
	}
	if txMgr.commits != 1 {
		t.Fatalf("expected 1 commit, got %d", txMgr.commits)
	}

	out2, err := createUC.Execute(ctx, tasksuc.CreateTaskInput{
		UserID:   userID,
		ListID:   listID,
		Title:    "Segunda tarefa",
		Priority: "high",
	})
	if err != nil || out2.Position != 1 || out2.Description != nil || out2.DueDate != nil {
		t.Fatalf("unexpected CreateTask #2: %+v, err=%v", out2, err)
	}

	// Filter by status & priority
	filtered, err := listUC.Execute(ctx, tasksuc.ListTasksInput{
		UserID: userID, ListID: listID, Status: "pending", Priority: "high",
	})
	if err != nil || len(filtered) != 1 || filtered[0].ID != out2.ID {
		t.Fatalf("expected 1 high pending task, got %+v, err=%v", filtered, err)
	}

	// Validation & error paths
	if _, err := createUC.Execute(ctx, tasksuc.CreateTaskInput{UserID: userID, ListID: listID, Title: "   "}); !hasCode(err, tasksdomain.CodeInvalidTaskTitle) {
		t.Fatalf("expected INVALID_TASK_TITLE, got %v", err)
	}
	if _, err := createUC.Execute(ctx, tasksuc.CreateTaskInput{UserID: userID, ListID: listID, Title: "ok", Description: strPtr(string(make([]byte, 1001)))}); !hasCode(err, tasksdomain.CodeInvalidTaskDescription) {
		t.Fatalf("expected INVALID_TASK_DESCRIPTION, got %v", err)
	}
	if _, err := createUC.Execute(ctx, tasksuc.CreateTaskInput{UserID: userID, ListID: listID, Title: "ok", Priority: "bad"}); !hasCode(err, tasksdomain.CodeInvalidTaskPriority) {
		t.Fatalf("expected INVALID_TASK_PRIORITY, got %v", err)
	}
	if _, err := createUC.Execute(ctx, tasksuc.CreateTaskInput{UserID: userID, ListID: listID, Title: "ok", DueDate: strPtr("2025-02-29")}); !hasCode(err, tasksdomain.CodeInvalidTaskDueDate) {
		t.Fatalf("expected INVALID_TASK_DUE_DATE, got %v", err)
	}
	if _, err := createUC.Execute(ctx, tasksuc.CreateTaskInput{UserID: otherUser, ListID: listID, Title: "ok"}); !hasCode(err, tasksdomain.CodeListNotFound) {
		t.Fatalf("expected LIST_NOT_FOUND for foreign user, got %v", err)
	}

	// Limit 500
	repo.overrideCount = tasksdomain.MaxTasksPerList
	if _, err := createUC.Execute(ctx, tasksuc.CreateTaskInput{UserID: userID, ListID: listID, Title: "cap"}); !hasCode(err, tasksdomain.CodeTaskLimitReached) {
		t.Fatalf("expected TASK_LIMIT_REACHED, got %v", err)
	}
	repo.overrideCount = 0

	// FK 23503 race -> LIST_NOT_FOUND
	repo.createErr = tasksdomain.ErrListNotFound
	if _, err := createUC.Execute(ctx, tasksuc.CreateTaskInput{UserID: userID, ListID: listID, Title: "fk"}); !hasCode(err, tasksdomain.CodeListNotFound) {
		t.Fatalf("expected LIST_NOT_FOUND on ErrListNotFound, got %v", err)
	}
	repo.createErr = nil

	// Lock error
	repo.lockErr = errors.New("lock timeout")
	if _, err := createUC.Execute(ctx, tasksuc.CreateTaskInput{UserID: userID, ListID: listID, Title: "lock"}); err == nil {
		t.Fatalf("expected lock error")
	}
	repo.lockErr = nil

	// List filters invalid & ownership/repo errors
	if _, err := listUC.Execute(ctx, tasksuc.ListTasksInput{UserID: userID, ListID: listID, Status: "bad"}); !hasCode(err, tasksdomain.CodeInvalidTaskStatus) {
		t.Fatalf("expected INVALID_TASK_STATUS, got %v", err)
	}
	if _, err := listUC.Execute(ctx, tasksuc.ListTasksInput{UserID: userID, ListID: listID, Priority: "bad"}); !hasCode(err, tasksdomain.CodeInvalidTaskPriority) {
		t.Fatalf("expected INVALID_TASK_PRIORITY, got %v", err)
	}
	if _, err := listUC.Execute(ctx, tasksuc.ListTasksInput{UserID: otherUser, ListID: listID}); !hasCode(err, tasksdomain.CodeListNotFound) {
		t.Fatalf("expected LIST_NOT_FOUND, got %v", err)
	}
	repo.findByListErr = errors.New("db down")
	if _, err := listUC.Execute(ctx, tasksuc.ListTasksInput{UserID: userID, ListID: listID}); err == nil {
		t.Fatalf("expected repo error")
	}
}

func TestUpdateToggleReorderAndDeleteTask(t *testing.T) {
	t.Parallel()

	ctx := context.Background()
	userID, _ := domainid.ParseUserID("user-1")
	otherUser, _ := domainid.ParseUserID("user-2")
	listID, _ := domainid.NewListID()
	now := time.Date(2027, time.January, 2, 10, 0, 0, 0, time.UTC)

	repo := newFakeTaskRepo()
	own := &fakeOwnership{owned: map[domainid.ListID]domainid.UserID{listID: userID}}
	txMgr := &fakeTransactor{}

	createUC := tasksuc.NewCreateTask(repo, own, txMgr, clock.Fixed(now))
	updateUC := tasksuc.NewUpdateTask(repo, own, clock.Fixed(now.Add(time.Minute)))
	toggleUC := tasksuc.NewToggleTaskStatus(repo, own, clock.Fixed(now.Add(2*time.Minute)))
	reorderUC := tasksuc.NewReorderTasks(repo, own, txMgr, clock.Fixed(now.Add(3*time.Minute)))
	deleteUC := tasksuc.NewDeleteTask(repo, own)

	t1, _ := createUC.Execute(ctx, tasksuc.CreateTaskInput{
		UserID: userID, ListID: listID, Title: "T1", Description: strPtr("D1"), Priority: "low", DueDate: strPtr("2027-03-01"),
	})
	t2, _ := createUC.Execute(ctx, tasksuc.CreateTaskInput{
		UserID: userID, ListID: listID, Title: "T2", Priority: "high",
	})
	id1, _ := domainid.ParseTaskID(t1.ID)
	id2, _ := domainid.ParseTaskID(t2.ID)
	missingID, _ := domainid.NewTaskID()

	// Update clears description and dueDate when nil
	updated, err := updateUC.Execute(ctx, tasksuc.UpdateTaskInput{
		UserID: userID, TaskID: id1, Title: "T1 Editada", Description: nil, Priority: "high", DueDate: nil,
	})
	if err != nil || updated.Title != "T1 Editada" || updated.Description != nil || updated.DueDate != nil || updated.Priority != "high" {
		t.Fatalf("unexpected UpdateTask output: %+v, err=%v", updated, err)
	}
	if _, err := updateUC.Execute(ctx, tasksuc.UpdateTaskInput{UserID: userID, TaskID: id1, Title: "ok", Priority: ""}); !hasCode(err, tasksdomain.CodeInvalidTaskPriority) {
		t.Fatalf("PUT must reject empty priority, got %v", err)
	}
	// Anti-enumeration: another user gets TASK_NOT_FOUND (not LIST_NOT_FOUND)
	if _, err := updateUC.Execute(ctx, tasksuc.UpdateTaskInput{UserID: otherUser, TaskID: id1, Title: "ok", Priority: "low"}); !hasCode(err, tasksdomain.CodeTaskNotFound) {
		t.Fatalf("expected TASK_NOT_FOUND for foreign owner on UpdateTask, got %v", err)
	}
	if _, err := updateUC.Execute(ctx, tasksuc.UpdateTaskInput{UserID: userID, TaskID: missingID, Title: "ok", Priority: "low"}); !hasCode(err, tasksdomain.CodeTaskNotFound) {
		t.Fatalf("expected TASK_NOT_FOUND for missing task, got %v", err)
	}

	// Toggle complete -> reopen
	completed, err := toggleUC.Execute(ctx, userID, id1)
	if err != nil || completed.Status != "completed" || completed.CompletedAt == nil {
		t.Fatalf("expected completed task, got %+v, err=%v", completed, err)
	}
	reopened, err := toggleUC.Execute(ctx, userID, id1)
	if err != nil || reopened.Status != "pending" || reopened.CompletedAt != nil {
		t.Fatalf("expected reopened task, got %+v, err=%v", reopened, err)
	}
	if _, err := toggleUC.Execute(ctx, otherUser, id1); !hasCode(err, tasksdomain.CodeTaskNotFound) {
		t.Fatalf("expected TASK_NOT_FOUND for foreign user on toggle, got %v", err)
	}

	// Reorder
	if err := reorderUC.Execute(ctx, tasksuc.ReorderTasksInput{
		UserID: userID, ListID: listID, OrderedTaskIDs: []string{t2.ID, t1.ID},
	}); err != nil {
		t.Fatalf("ReorderTasks: %v", err)
	}
	if repo.savedOrderList != listID || repo.tasks[id2].Position().Int() != 0 || repo.tasks[id1].Position().Int() != 1 {
		t.Fatalf("ReorderTasks did not persist positions")
	}
	if err := reorderUC.Execute(ctx, tasksuc.ReorderTasksInput{UserID: userID, ListID: listID, OrderedTaskIDs: nil}); !hasCode(err, tasksdomain.CodeInvalidTaskReorder) {
		t.Fatalf("expected INVALID_TASK_REORDER for empty list, got %v", err)
	}
	if err := reorderUC.Execute(ctx, tasksuc.ReorderTasksInput{UserID: userID, ListID: listID, OrderedTaskIDs: []string{"bad-uuid"}}); !hasCode(err, domainerr.CodeInvalidID) {
		t.Fatalf("expected INVALID_ID for malformed UUID, got %v", err)
	}
	if err := reorderUC.Execute(ctx, tasksuc.ReorderTasksInput{UserID: otherUser, ListID: listID, OrderedTaskIDs: []string{t1.ID, t2.ID}}); !hasCode(err, tasksdomain.CodeListNotFound) {
		t.Fatalf("expected LIST_NOT_FOUND for foreign reorder, got %v", err)
	}
	if err := reorderUC.Execute(ctx, tasksuc.ReorderTasksInput{UserID: userID, ListID: listID, OrderedTaskIDs: []string{t1.ID}}); !hasCode(err, tasksdomain.CodeInvalidTaskReorder) {
		t.Fatalf("expected INVALID_TASK_REORDER for incomplete list, got %v", err)
	}

	// Delete & error propagation
	if err := deleteUC.Execute(ctx, otherUser, id1); !hasCode(err, tasksdomain.CodeTaskNotFound) {
		t.Fatalf("expected TASK_NOT_FOUND for foreign delete, got %v", err)
	}
	if err := deleteUC.Execute(ctx, userID, id1); err != nil {
		t.Fatalf("DeleteTask: %v", err)
	}
	if err := deleteUC.Execute(ctx, userID, id1); !hasCode(err, tasksdomain.CodeTaskNotFound) {
		t.Fatalf("expected TASK_NOT_FOUND on second delete, got %v", err)
	}

	// Infra error branches
	repo.findByIDErr = domainerr.Unavailable("UPSTREAM_UNAVAILABLE", "down")
	if _, err := toggleUC.Execute(ctx, userID, id2); !hasCode(err, "UPSTREAM_UNAVAILABLE") {
		t.Fatalf("expected UPSTREAM_UNAVAILABLE propagation, got %v", err)
	}
	repo.findByIDErr = nil

	own.err = domainerr.Unavailable("UPSTREAM_UNAVAILABLE", "down")
	if _, err := toggleUC.Execute(ctx, userID, id2); !hasCode(err, "UPSTREAM_UNAVAILABLE") {
		t.Fatalf("expected ownership UPSTREAM_UNAVAILABLE propagation, got %v", err)
	}
	own.err = nil

	repo.updateErr = tasksdomain.ErrTaskNotFound
	if _, err := updateUC.Execute(ctx, tasksuc.UpdateTaskInput{UserID: userID, TaskID: id2, Title: "x", Priority: "low"}); !hasCode(err, tasksdomain.CodeTaskNotFound) {
		t.Fatalf("expected TASK_NOT_FOUND on concurrent delete during update, got %v", err)
	}
	if _, err := toggleUC.Execute(ctx, userID, id2); !hasCode(err, tasksdomain.CodeTaskNotFound) {
		t.Fatalf("expected TASK_NOT_FOUND on concurrent delete during toggle, got %v", err)
	}
	repo.updateErr = errors.New("boom")
	if _, err := updateUC.Execute(ctx, tasksuc.UpdateTaskInput{UserID: userID, TaskID: id2, Title: "x", Priority: "low"}); err == nil {
		t.Fatalf("expected infra update error")
	}
	if _, err := toggleUC.Execute(ctx, userID, id2); err == nil {
		t.Fatalf("expected infra toggle error")
	}
	repo.updateErr = nil

	repo.lockIDsErr = errors.New("lock err")
	if err := reorderUC.Execute(ctx, tasksuc.ReorderTasksInput{UserID: userID, ListID: listID, OrderedTaskIDs: []string{t2.ID}}); err == nil {
		t.Fatalf("expected lockIDs error")
	}
	repo.lockIDsErr = nil

	repo.deleteErr = tasksdomain.ErrTaskNotFound
	if err := deleteUC.Execute(ctx, userID, id2); !hasCode(err, tasksdomain.CodeTaskNotFound) {
		t.Fatalf("expected TASK_NOT_FOUND on concurrent delete, got %v", err)
	}
	repo.deleteErr = nil
}
