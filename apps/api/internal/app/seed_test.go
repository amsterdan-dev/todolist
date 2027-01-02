package app_test

import (
	"context"
	"slices"
	"testing"
	"time"

	"github.com/amsterdan-dev/todolist/apps/api/internal/app"
	authdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/auth/domain"
	listsdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/lists/domain"
	tasksdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/tasks/domain"
	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/config"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/clock"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

type memUserRepo struct {
	users map[domainid.UserID]*authdomain.User
}

func (m *memUserRepo) FindByID(_ context.Context, id domainid.UserID) (*authdomain.User, error) {
	u, ok := m.users[id]
	if !ok {
		return nil, authdomain.ErrUserNotFound
	}
	return u, nil
}

func (m *memUserRepo) Upsert(_ context.Context, user *authdomain.User) (*authdomain.User, error) {
	m.users[user.ID()] = user
	return user, nil
}

type memListRepo struct {
	lists map[domainid.ListID]*listsdomain.TodoList
}

func (m *memListRepo) LockOwnerOrdering(_ context.Context, uid domainid.UserID) (listsdomain.OwnerOrderingState, error) {
	count := 0
	for _, l := range m.lists {
		if l.UserID() == uid {
			count++
		}
	}
	pos, _ := listsdomain.NewPosition(count)
	return listsdomain.OwnerOrderingState{Count: count, NextPosition: pos}, nil
}

func (m *memListRepo) LockOwnerListIDs(_ context.Context, _ domainid.UserID) ([]domainid.ListID, error) {
	return nil, nil
}

func (m *memListRepo) Create(_ context.Context, list *listsdomain.TodoList) (*listsdomain.TodoList, error) {
	m.lists[list.ID()] = list
	return list, nil
}

func (m *memListRepo) FindByIDAndOwner(_ context.Context, id domainid.ListID, uid domainid.UserID) (*listsdomain.TodoList, error) {
	l, ok := m.lists[id]
	if !ok || l.UserID() != uid {
		return nil, listsdomain.ErrListNotFound
	}
	return l, nil
}

func (m *memListRepo) FindAllByOwner(_ context.Context, uid domainid.UserID) ([]*listsdomain.TodoList, error) {
	out := make([]*listsdomain.TodoList, 0)
	for _, l := range m.lists {
		if l.UserID() == uid {
			out = append(out, l)
		}
	}
	slices.SortFunc(out, func(a, b *listsdomain.TodoList) int { return a.Position().Int() - b.Position().Int() })
	return out, nil
}

func (m *memListRepo) Update(_ context.Context, list *listsdomain.TodoList) (*listsdomain.TodoList, error) {
	m.lists[list.ID()] = list
	return list, nil
}

func (m *memListRepo) SaveOrder(_ context.Context, _ domainid.UserID, _ []listsdomain.ReorderEntry, _ time.Time) error {
	return nil
}

func (m *memListRepo) Delete(_ context.Context, id domainid.ListID, _ domainid.UserID) error {
	delete(m.lists, id)
	return nil
}

func (m *memListRepo) ExistsForOwner(_ context.Context, id domainid.ListID, uid domainid.UserID) (bool, error) {
	l, ok := m.lists[id]
	return ok && l.UserID() == uid, nil
}

type memTaskRepo struct {
	tasks map[domainid.TaskID]*tasksdomain.TodoTask
}

func (m *memTaskRepo) LockListOrdering(_ context.Context, listID domainid.ListID) (tasksdomain.ListOrderingState, error) {
	count := 0
	for _, tk := range m.tasks {
		if tk.ListID() == listID {
			count++
		}
	}
	pos, _ := tasksdomain.NewPosition(count)
	return tasksdomain.ListOrderingState{Count: count, NextPosition: pos}, nil
}

func (m *memTaskRepo) LockListTaskIDs(_ context.Context, _ domainid.ListID) ([]domainid.TaskID, error) {
	return nil, nil
}

func (m *memTaskRepo) Create(_ context.Context, task *tasksdomain.TodoTask) (*tasksdomain.TodoTask, error) {
	m.tasks[task.ID()] = task
	return task, nil
}

func (m *memTaskRepo) FindByID(_ context.Context, id domainid.TaskID) (*tasksdomain.TodoTask, error) {
	tk, ok := m.tasks[id]
	if !ok {
		return nil, tasksdomain.ErrTaskNotFound
	}
	return tk, nil
}

func (m *memTaskRepo) FindByList(_ context.Context, listID domainid.ListID, _ tasksdomain.TaskFilter) ([]*tasksdomain.TodoTask, error) {
	out := make([]*tasksdomain.TodoTask, 0)
	for _, tk := range m.tasks {
		if tk.ListID() == listID {
			out = append(out, tk)
		}
	}
	return out, nil
}

func (m *memTaskRepo) Update(_ context.Context, task *tasksdomain.TodoTask) (*tasksdomain.TodoTask, error) {
	m.tasks[task.ID()] = task
	return task, nil
}

func (m *memTaskRepo) SaveOrder(_ context.Context, _ domainid.ListID, _ []tasksdomain.ReorderEntry, _ time.Time) error {
	return nil
}

func (m *memTaskRepo) Delete(_ context.Context, id domainid.TaskID) error {
	delete(m.tasks, id)
	return nil
}

func TestValidateSeedGuardTripleSafetyLock(t *testing.T) {
	t.Parallel()

	valid := config.ServerConfig{
		AppEnv:                   config.EnvDevelopment,
		AllowDBSeed:              true,
		FirebaseAuthEmulatorHost: "firebase-auth:9099",
		DatabaseURL:              "postgres://postgres:postgres@postgres:5432/todolist",
		FirebaseProjectID:        "demo-todolist",
	}
	if err := app.ValidateSeedGuard(valid); err != nil {
		t.Fatalf("expected valid seed config to pass, got %v", err)
	}

	cases := []struct {
		name   string
		mutate func(*config.ServerConfig)
	}{
		{"production env", func(c *config.ServerConfig) { c.AppEnv = config.EnvProduction }},
		{"staging env", func(c *config.ServerConfig) { c.AppEnv = config.EnvStaging }},
		{"allow seed false", func(c *config.ServerConfig) { c.AllowDBSeed = false }},
		{"missing emulator", func(c *config.ServerConfig) { c.FirebaseAuthEmulatorHost = "" }},
		{"missing database url", func(c *config.ServerConfig) { c.DatabaseURL = "" }},
		{"missing firebase project", func(c *config.ServerConfig) { c.FirebaseProjectID = "" }},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()
			cfg := valid
			tc.mutate(&cfg)
			if err := app.ValidateSeedGuard(cfg); err == nil {
				t.Fatalf("expected ValidateSeedGuard error for %s", tc.name)
			}
		})
	}
}

func TestRunSeedIsDeterministicAndIdempotent(t *testing.T) {
	t.Parallel()

	ctx := context.Background()
	uid, _ := domainid.ParseUserID("seed-user-1")
	now := time.Date(2027, time.January, 2, 12, 0, 0, 0, time.UTC)

	userRepo := &memUserRepo{users: map[domainid.UserID]*authdomain.User{}}
	listRepo := &memListRepo{lists: map[domainid.ListID]*listsdomain.TodoList{}}
	taskRepo := &memTaskRepo{tasks: map[domainid.TaskID]*tasksdomain.TodoTask{}}

	deps := app.SeedDeps{
		EnsureAuthUser: func(_ context.Context, _, _, _ string) (domainid.UserID, error) {
			return uid, nil
		},
		UserRepo: userRepo,
		ListRepo: listRepo,
		TaskRepo: taskRepo,
		Clock:    clock.Fixed(now),
	}

	first, err := app.RunSeed(ctx, deps)
	if err != nil {
		t.Fatalf("first RunSeed: %v", err)
	}
	if first.UserID != uid.String() || first.ListsCreated != 3 || first.TasksCreated != 9 {
		t.Fatalf("unexpected first seed report: %+v", first)
	}
	completedCount := 0
	for _, tk := range taskRepo.tasks {
		if tk.Status() == tasksdomain.StatusCompleted {
			completedCount++
		}
	}
	if completedCount != 3 {
		t.Fatalf("expected 3 completed seed tasks, got %d", completedCount)
	}

	second, err := app.RunSeed(ctx, deps)
	if err != nil {
		t.Fatalf("second RunSeed: %v", err)
	}
	if second.ListsCreated != 0 || second.TasksCreated != 0 {
		t.Fatalf("expected second RunSeed to be 100%% idempotent, got %+v", second)
	}
}
