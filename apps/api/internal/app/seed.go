package app

import (
	"context"
	"errors"
	"fmt"

	authdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/auth/domain"
	listsdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/lists/domain"
	listsuc "github.com/amsterdan-dev/todolist/apps/api/internal/features/lists/usecase"
	tasksdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/tasks/domain"
	tasksuc "github.com/amsterdan-dev/todolist/apps/api/internal/features/tasks/usecase"
	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/config"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/clock"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/tx"
)

const (
	// SeedUserEmail is the deterministic local development seed account email.
	SeedUserEmail = "demo@todolist.dev"
	// SeedUserPassword is the deterministic local development seed account password (Emulator-only).
	SeedUserPassword = "Demo1234!" // #nosec G101 -- local Firebase Auth Emulator demo credential guarded by ValidateSeedGuard
	// SeedUserName is the display name of the local development seed account.
	SeedUserName = "Ada Demo"
)

// SeedDeps holds ports orchestrated by RunSeed without bypassing domain or usecase invariants.
type SeedDeps struct {
	EnsureAuthUser   func(ctx context.Context, email, password, displayName string) (domainid.UserID, error)
	UserRepo         authdomain.UserRepository
	ListRepo         listsdomain.ListRepository
	TaskRepo         tasksdomain.TaskRepository
	TaskCountsReader listsuc.TaskCountsReader
	Transactor       tx.Transactor
	Clock            clock.Clock
}

// SeedReport summarizes newly created entities during a seed execution.
type SeedReport struct {
	UserID       string
	ListsCreated int
	TasksCreated int
}

type seedTaskSpec struct {
	title       string
	description string
	priority    string
	dueDate     string
	completed   bool
}

type seedListSpec struct {
	title        string
	color        string
	illustration string
	tasks        []seedTaskSpec
}

// ValidateSeedGuard enforces the triple safety lock preventing --seed from ever touching staging/prod.
func ValidateSeedGuard(cfg config.ServerConfig) error {
	if cfg.AppEnv != config.EnvDevelopment {
		return fmt.Errorf("--seed refused: APP_ENV must be development (got %q)", cfg.AppEnv)
	}
	if !cfg.AllowDBSeed {
		return errors.New("--seed refused: ALLOW_DB_SEED=true is required")
	}
	if cfg.FirebaseAuthEmulatorHost == "" {
		return errors.New("--seed refused: FIREBASE_AUTH_EMULATOR_HOST must be set")
	}
	if cfg.DatabaseURL == "" {
		return errors.New("--seed refused: DATABASE_URL is required")
	}
	if cfg.FirebaseProjectID == "" {
		return errors.New("--seed refused: FIREBASE_PROJECT_ID is required")
	}
	return nil
}

// RunSeed idempotently creates the demo account, 3 lists, and 9 tasks via application use cases.
func RunSeed(ctx context.Context, deps SeedDeps) (SeedReport, error) {
	clk := deps.Clock
	if clk == nil {
		clk = clock.System{}
	}
	txMgr := deps.Transactor
	if txMgr == nil {
		txMgr = tx.Noop{}
	}
	uid, err := ensureSeedUser(ctx, deps, clk)
	if err != nil {
		return SeedReport{}, err
	}
	return seedListsAndTasks(ctx, uid, deps, txMgr, clk)
}

func ensureSeedUser(ctx context.Context, deps SeedDeps, clk clock.Clock) (domainid.UserID, error) {
	if deps.EnsureAuthUser == nil {
		return domainid.UserID{}, errors.New("seed requires EnsureAuthUser callback")
	}
	uid, err := deps.EnsureAuthUser(ctx, SeedUserEmail, SeedUserPassword, SeedUserName)
	if err != nil {
		return domainid.UserID{}, err
	}
	email, err := authdomain.ParseEmail(SeedUserEmail)
	if err != nil {
		return domainid.UserID{}, err
	}
	displayName, err := authdomain.NewDisplayName(SeedUserName)
	if err != nil {
		return domainid.UserID{}, err
	}
	user, err := authdomain.NewUser(uid, email, displayName, clk.Now())
	if err != nil {
		return domainid.UserID{}, err
	}
	if _, err := deps.UserRepo.Upsert(ctx, user); err != nil {
		return domainid.UserID{}, err
	}
	return uid, nil
}

func seedListsAndTasks(
	ctx context.Context,
	uid domainid.UserID,
	deps SeedDeps,
	txMgr tx.Transactor,
	clk clock.Clock,
) (SeedReport, error) {
	counts := deps.TaskCountsReader
	if counts == nil {
		counts = NewTaskCountsAdapter(nil)
	}
	listUC := listsuc.NewListUserLists(deps.ListRepo, counts)
	createListUC := listsuc.NewCreateList(deps.ListRepo, txMgr, clk)
	ownership := listsuc.NewCheckListOwnership(deps.ListRepo)
	listTasksUC := tasksuc.NewListTasksByList(deps.TaskRepo, ownership)
	createTaskUC := tasksuc.NewCreateTask(deps.TaskRepo, ownership, txMgr, clk)
	toggleTaskUC := tasksuc.NewToggleTaskStatus(deps.TaskRepo, ownership, clk)

	existingLists, err := listUC.Execute(ctx, uid)
	if err != nil {
		return SeedReport{}, err
	}
	byTitle := make(map[string]domainid.ListID, len(existingLists))
	for _, item := range existingLists {
		if id, parseErr := domainid.ParseListID(item.ID); parseErr == nil {
			byTitle[item.Title] = id
		}
	}

	report := SeedReport{UserID: uid.String()}
	for _, spec := range defaultSeedDataset() {
		listID, created, err := ensureSeedList(ctx, uid, spec, byTitle, createListUC)
		if err != nil {
			return report, err
		}
		if created {
			report.ListsCreated++
		}
		tasksAdded, err := ensureSeedTasks(ctx, uid, listID, spec.tasks, listTasksUC, createTaskUC, toggleTaskUC)
		if err != nil {
			return report, err
		}
		report.TasksCreated += tasksAdded
	}
	return report, nil
}

func ensureSeedList(
	ctx context.Context,
	uid domainid.UserID,
	spec seedListSpec,
	byTitle map[string]domainid.ListID,
	createListUC *listsuc.CreateList,
) (domainid.ListID, bool, error) {
	if existingID, ok := byTitle[spec.title]; ok {
		return existingID, false, nil
	}
	out, err := createListUC.Execute(ctx, listsuc.CreateListInput{
		UserID:       uid,
		Title:        spec.title,
		Color:        spec.color,
		Illustration: spec.illustration,
	})
	if err != nil {
		return domainid.ListID{}, false, err
	}
	id, err := domainid.ParseListID(out.ID)
	if err != nil {
		return domainid.ListID{}, false, err
	}
	byTitle[spec.title] = id
	return id, true, nil
}

func ensureSeedTasks(
	ctx context.Context,
	uid domainid.UserID,
	listID domainid.ListID,
	specs []seedTaskSpec,
	listTasksUC *tasksuc.ListTasksByList,
	createTaskUC *tasksuc.CreateTask,
	toggleTaskUC *tasksuc.ToggleTaskStatus,
) (int, error) {
	existing, err := listTasksUC.Execute(ctx, tasksuc.ListTasksInput{UserID: uid, ListID: listID})
	if err != nil {
		return 0, err
	}
	seen := make(map[string]struct{}, len(existing))
	for _, t := range existing {
		seen[t.Title] = struct{}{}
	}
	created := 0
	for _, spec := range specs {
		if _, exists := seen[spec.title]; exists {
			continue
		}
		if err := createSeedTask(ctx, uid, listID, spec, createTaskUC, toggleTaskUC); err != nil {
			return created, err
		}
		created++
	}
	return created, nil
}

func createSeedTask(
	ctx context.Context,
	uid domainid.UserID,
	listID domainid.ListID,
	spec seedTaskSpec,
	createTaskUC *tasksuc.CreateTask,
	toggleTaskUC *tasksuc.ToggleTaskStatus,
) error {
	var descPtr, duePtr *string
	if spec.description != "" {
		d := spec.description
		descPtr = &d
	}
	if spec.dueDate != "" {
		dd := spec.dueDate
		duePtr = &dd
	}
	out, err := createTaskUC.Execute(ctx, tasksuc.CreateTaskInput{
		UserID:      uid,
		ListID:      listID,
		Title:       spec.title,
		Description: descPtr,
		Priority:    spec.priority,
		DueDate:     duePtr,
	})
	if err != nil {
		return err
	}
	if !spec.completed {
		return nil
	}
	taskID, err := domainid.ParseTaskID(out.ID)
	if err != nil {
		return err
	}
	_, err = toggleTaskUC.Execute(ctx, uid, taskID)
	return err
}

func defaultSeedDataset() []seedListSpec {
	return []seedListSpec{
		{
			title:        "Trabalho & Sprint",
			color:        "blue",
			illustration: "rocket",
			tasks: []seedTaskSpec{
				{title: "Revisar contrato OpenAPI 3.1", description: "Conferir campos nullable do PUT de tarefas.", priority: "high", dueDate: "2027-01-10", completed: true},
				{title: "Publicar release de homologação", description: "Validar smoke test e CSP no Cloud Run.", priority: "high", dueDate: "2027-01-15"},
				{title: "Atualizar notas da sprint", priority: "low"},
			},
		},
		{
			title:        "Estudos Go & Clean Arch",
			color:        "violet",
			illustration: "books",
			tasks: []seedTaskSpec{
				{title: "Estudar mutation testing com Gremlins", description: "Analisar mutantes sobreviventes nos usecases.", priority: "medium", completed: true},
				{title: "Praticar transações com pg_advisory_xact_lock", priority: "high", dueDate: "2027-01-20"},
				{title: "Ler guia de depguard v2", priority: "low"},
			},
		},
		{
			title:        "Casa & Rotina",
			color:        "emerald",
			illustration: "garden",
			tasks: []seedTaskSpec{
				{title: "Regar as plantas da varanda", priority: "medium", completed: true},
				{title: "Comprar café em grãos", description: "Torra média para coado.", priority: "low", dueDate: "2027-01-08"},
				{title: "Organizar mesa de trabalho", priority: "medium"},
			},
		},
	}
}
