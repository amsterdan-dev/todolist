package app

import (
	"context"
	"io"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humachi"
	"github.com/go-chi/chi/v5"

	authdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/auth/domain"
	authhttp "github.com/amsterdan-dev/todolist/apps/api/internal/features/auth/infra/http"
	authuc "github.com/amsterdan-dev/todolist/apps/api/internal/features/auth/usecase"
	listsdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/lists/domain"
	listshttp "github.com/amsterdan-dev/todolist/apps/api/internal/features/lists/infra/http"
	listsuc "github.com/amsterdan-dev/todolist/apps/api/internal/features/lists/usecase"
	tasksdomain "github.com/amsterdan-dev/todolist/apps/api/internal/features/tasks/domain"
	taskshttp "github.com/amsterdan-dev/todolist/apps/api/internal/features/tasks/infra/http"
	tasksuc "github.com/amsterdan-dev/todolist/apps/api/internal/features/tasks/usecase"
	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/httpapi"
	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/observability"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/clock"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/tx"
)

const (
	defaultRequestTimeout = 22 * time.Second
	readinessTimeout      = 10 * time.Second
	preAuthRPM            = 120
	authEndpointRPM       = 30
	authenticatedAPIRPM   = 120
)

// ReadyPinger abstracts database readiness checks for GET /health/ready.
type ReadyPinger interface {
	Ping(ctx context.Context) error
}

// RouterOptions configures the HTTP router and Huma v2 API built by the Composition Root.
type RouterOptions struct {
	AppEnv           string
	TrustEdgeProxy   bool
	Logger           *slog.Logger
	Clock            clock.Clock
	Transactor       tx.Transactor
	ReadyPinger      ReadyPinger
	UserRepo         authdomain.UserRepository
	IdentityGateway  authuc.IdentityGateway
	ListRepo         listsdomain.ListRepository
	TaskRepo         tasksdomain.TaskRepository
	TaskCountsReader listsuc.TaskCountsReader
}

type healthResponse struct {
	Body struct {
		Status string `json:"status" example:"ok"`
	}
}

// NewRouter builds the Chi router and Huma v2 API.
// When repositories/gateways are nil (e.g., --export-openapi), all OpenAPI routes are still registered 100% offline.
func NewRouter(opts RouterOptions) (chi.Router, huma.API) {
	logger := opts.Logger
	if logger == nil {
		logger = slog.New(slog.NewTextHandler(io.Discard, nil))
	}
	clk := opts.Clock
	if clk == nil {
		clk = clock.System{}
	}

	router := chi.NewRouter()
	router.Use(httpapi.RequestIDMiddleware)
	router.Use(httpapi.RecoverMiddleware(logger))
	router.Use(httpapi.AccessLogMiddleware(logger))
	router.Use(httpapi.RequestTimeoutMiddleware(defaultRequestTimeout))
	router.Use(scopedPathMiddleware("/api/", httpapi.NewIPRateLimiter(preAuthRPM, time.Minute, opts.TrustEdgeProxy)))
	router.Use(scopedExactPathsMiddleware(
		[]string{"/api/auth/session", "/api/auth/sign-out"},
		httpapi.NewIPRateLimiter(authEndpointRPM, time.Minute, opts.TrustEdgeProxy),
	))

	registerReadinessProbe(router, opts.ReadyPinger)

	api := httpapi.NewAPI(router, httpapi.APIOptions{
		AppEnv:     opts.AppEnv,
		ErrorCodes: AllErrorCodes(),
	})

	registerHealthRoute(api)
	registerFeatureRoutes(api, opts, clk)

	return router, api
}

func registerHealthRoute(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "getHealth",
		Method:      http.MethodGet,
		Path:        "/health",
		Summary:     "Liveness health check",
		Description: "Lightweight liveness probe independent of database and external services.",
		Tags:        []string{"System"},
		Errors:      []int{http.StatusInternalServerError},
	}, func(_ context.Context, _ *struct{}) (*healthResponse, error) {
		resp := &healthResponse{}
		resp.Body.Status = "ok"
		return resp, nil
	})
}

func registerReadinessProbe(router chi.Router, pinger ReadyPinger) {
	router.Get("/health/ready", func(w http.ResponseWriter, r *http.Request) {
		if pinger == nil {
			httpapi.WriteProblem(w, httpapi.NewProblem(
				http.StatusServiceUnavailable,
				httpapi.CodeNotReady,
				"Database readiness probe is not configured.",
				observability.RequestIDFromContext(r.Context()),
			))
			return
		}
		pingCtx, cancel := context.WithTimeout(r.Context(), readinessTimeout)
		defer cancel()
		if err := pinger.Ping(pingCtx); err != nil {
			httpapi.WriteProblem(w, httpapi.NewProblem(
				http.StatusServiceUnavailable,
				httpapi.CodeNotReady,
				"Database is not ready.",
				observability.RequestIDFromContext(r.Context()),
			))
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"status":"ready"}`))
	})
}

func registerFeatureRoutes(api huma.API, opts RouterOptions, clk clock.Clock) {
	authDeps := authhttp.HandlerDeps{
		CreateSession:  authuc.NewCreateSession(opts.UserRepo, opts.IdentityGateway, clk),
		GetCurrentUser: authuc.NewGetCurrentUser(opts.UserRepo),
		SignOut:        authuc.NewSignOut(opts.IdentityGateway),
		SecureCookie:   opts.AppEnv != "development",
	}
	authhttp.RegisterPublicRoutes(api, authDeps)

	authGroup := huma.NewGroup(api)
	authGroup.UseMiddleware(authhttp.RequireSessionMiddleware(api, authuc.NewAuthenticateSession(opts.IdentityGateway)))
	authGroup.UseMiddleware(humaHTTPMiddleware(
		httpapi.NewUserRateLimiter(authenticatedAPIRPM, time.Minute, opts.TrustEdgeProxy),
	))
	authhttp.RegisterAuthenticatedRoutes(authGroup, authDeps)

	txMgr := opts.Transactor
	if txMgr == nil {
		txMgr = tx.Noop{}
	}
	taskCounts := opts.TaskCountsReader
	if taskCounts == nil {
		taskCounts = NewTaskCountsAdapter(nil)
	}
	listshttp.RegisterRoutes(authGroup, listshttp.HandlerDeps{
		CreateList:    listsuc.NewCreateList(opts.ListRepo, txMgr, clk),
		ListUserLists: listsuc.NewListUserLists(opts.ListRepo, taskCounts),
		GetListByID:   listsuc.NewGetListByID(opts.ListRepo, taskCounts),
		UpdateList:    listsuc.NewUpdateList(opts.ListRepo, clk),
		ReorderLists:  listsuc.NewReorderLists(opts.ListRepo, txMgr, clk),
		DeleteList:    listsuc.NewDeleteList(opts.ListRepo),
	})

	listOwnership := listsuc.NewCheckListOwnership(opts.ListRepo)
	taskshttp.RegisterRoutes(authGroup, taskshttp.HandlerDeps{
		CreateTask:       tasksuc.NewCreateTask(opts.TaskRepo, listOwnership, txMgr, clk),
		ListTasksByList:  tasksuc.NewListTasksByList(opts.TaskRepo, listOwnership),
		UpdateTask:       tasksuc.NewUpdateTask(opts.TaskRepo, listOwnership, clk),
		ToggleTaskStatus: tasksuc.NewToggleTaskStatus(opts.TaskRepo, listOwnership, clk),
		ReorderTasks:     tasksuc.NewReorderTasks(opts.TaskRepo, listOwnership, txMgr, clk),
		DeleteTask:       tasksuc.NewDeleteTask(opts.TaskRepo, listOwnership),
	})
}

func scopedPathMiddleware(prefix string, mw func(http.Handler) http.Handler) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		wrapped := mw(next)
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if strings.HasPrefix(r.URL.Path, prefix) {
				wrapped.ServeHTTP(w, r)
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

func scopedExactPathsMiddleware(paths []string, mw func(http.Handler) http.Handler) func(http.Handler) http.Handler {
	pathSet := make(map[string]struct{}, len(paths))
	for _, p := range paths {
		pathSet[p] = struct{}{}
	}
	return func(next http.Handler) http.Handler {
		wrapped := mw(next)
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if _, ok := pathSet[r.URL.Path]; ok {
				wrapped.ServeHTTP(w, r)
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

func humaHTTPMiddleware(mw func(http.Handler) http.Handler) func(huma.Context, func(huma.Context)) {
	return func(hctx huma.Context, next func(huma.Context)) {
		req, res := humachi.Unwrap(hctx)
		reqWithCtx := req.WithContext(hctx.Context())
		mw(http.HandlerFunc(func(_ http.ResponseWriter, r *http.Request) {
			next(huma.WithContext(hctx, r.Context()))
		})).ServeHTTP(res, reqWithCtx)
	}
}
