// Command api runs the TodoList HTTP API server and built-in operational CLI utilities.
package main

import (
	"context"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"syscall"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/amsterdan-dev/todolist/apps/api/internal/app"
	authfirebase "github.com/amsterdan-dev/todolist/apps/api/internal/features/auth/infra/firebase"
	authpg "github.com/amsterdan-dev/todolist/apps/api/internal/features/auth/infra/postgres"
	authuc "github.com/amsterdan-dev/todolist/apps/api/internal/features/auth/usecase"
	listspg "github.com/amsterdan-dev/todolist/apps/api/internal/features/lists/infra/postgres"
	taskspg "github.com/amsterdan-dev/todolist/apps/api/internal/features/tasks/infra/postgres"
	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/config"
	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/db"
	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/observability"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/clock"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

const (
	serverReadHeaderTimeout = 5 * time.Second
	serverReadTimeout       = 15 * time.Second
	serverWriteTimeout      = 30 * time.Second
	serverIdleTimeout       = 60 * time.Second
	serverShutdownTimeout   = 8 * time.Second
	healthcheckTimeout      = 2 * time.Second
	migrateTimeout          = 2 * time.Minute
	initTimeout             = 15 * time.Second
	dirPerm                 = 0o750
	filePerm                = 0o600
)

func main() {
	if err := run(os.Args[1:]); err != nil {
		fmt.Fprintf(os.Stderr, "api error: %v\n", err)
		os.Exit(1)
	}
}

func run(args []string) error {
	fs := flag.NewFlagSet("api", flag.ContinueOnError)
	exportOpenAPI := fs.String("export-openapi", "", "export OpenAPI 3.1 JSON contract to path and exit")
	healthcheck := fs.Bool("healthcheck", false, "probe local /health endpoint and exit")
	migrate := fs.Bool("migrate", false, "apply PostgreSQL migrations and exit")
	seed := fs.Bool("seed", false, "run deterministic development seed and exit")

	if err := fs.Parse(args); err != nil {
		return err
	}

	switch {
	case *exportOpenAPI != "":
		return runExportOpenAPI(*exportOpenAPI)
	case *healthcheck:
		return runHealthcheck()
	case *migrate:
		return runMigrate()
	case *seed:
		return runSeed()
	default:
		return runServer()
	}
}

func runExportOpenAPI(outPath string) error {
	_, api := app.NewRouter(app.RouterOptions{AppEnv: "development"})
	raw, err := json.MarshalIndent(api.OpenAPI(), "", "  ")
	if err != nil {
		return fmt.Errorf("marshal openapi spec: %w", err)
	}
	raw = append(raw, '\n')

	cleanPath := filepath.Clean(outPath)
	if err := os.MkdirAll(filepath.Dir(cleanPath), dirPerm); err != nil {
		return fmt.Errorf("create output directory: %w", err)
	}
	if err := os.WriteFile(cleanPath, raw, filePerm); err != nil {
		return fmt.Errorf("write openapi spec: %w", err)
	}
	return nil
}

func runHealthcheck() error {
	port, err := config.LoadPort(os.Getenv)
	if err != nil {
		return err
	}
	ctx, cancel := context.WithTimeout(context.Background(), healthcheckTimeout)
	defer cancel()

	url := fmt.Sprintf("http://127.0.0.1:%d/health", port)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return fmt.Errorf("create healthcheck request: %w", err)
	}
	client := &http.Client{Timeout: healthcheckTimeout}
	resp, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("healthcheck request failed: %w", err)
	}
	defer func() { _ = resp.Body.Close() }()

	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("healthcheck returned status %d", resp.StatusCode)
	}
	return nil
}

func runMigrate() error {
	directURL, err := config.LoadMigrateDirectURL(os.Getenv)
	if err != nil {
		return err
	}
	ctx, cancel := context.WithTimeout(context.Background(), migrateTimeout)
	defer cancel()
	return db.MigrateUp(ctx, directURL)
}

func runSeed() error {
	cfg, err := config.LoadServerFromEnv(os.Getenv)
	if err != nil {
		return fmt.Errorf("load seed config: %w", err)
	}
	if err := app.ValidateSeedGuard(cfg); err != nil {
		return err
	}
	ctx, cancel := context.WithTimeout(context.Background(), migrateTimeout)
	defer cancel()

	pool, err := db.NewPool(ctx, cfg.DatabaseURL, cfg.DatabasePoolMaxConns)
	if err != nil {
		return err
	}
	defer pool.Close()

	report, err := app.RunSeed(ctx, app.SeedDeps{
		EnsureAuthUser: func(sCtx context.Context, email, password, displayName string) (domainid.UserID, error) {
			return authfirebase.EnsureDevSeedUser(sCtx, cfg.FirebaseProjectID, email, password, displayName)
		},
		UserRepo:         authpg.NewUserRepository(pool),
		ListRepo:         listspg.NewListRepository(pool),
		TaskRepo:         taskspg.NewTaskRepository(pool),
		TaskCountsReader: app.NewTaskCountsAdapter(taskspg.NewTaskCountsQuery(pool)),
		Transactor:       db.NewPostgresTransactor(pool),
		Clock:            clock.System{},
	})
	if err != nil {
		return err
	}
	fmt.Printf("seed completed: user=%s listsCreated=%d tasksCreated=%d\n", report.UserID, report.ListsCreated, report.TasksCreated)
	return nil
}

func runServer() error {
	cfg, err := config.LoadServerFromEnv(os.Getenv)
	if err != nil {
		return fmt.Errorf("load server config: %w", err)
	}
	logger := observability.NewLogger(os.Stdout, string(cfg.AppEnv), cfg.LogLevel)

	initCtx, cancelInit := context.WithTimeout(context.Background(), initTimeout)
	defer cancelInit()

	if cfg.DatabaseURL == "" {
		return errors.New("DATABASE_URL is required")
	}
	pool, err := db.NewPool(initCtx, cfg.DatabaseURL, cfg.DatabasePoolMaxConns)
	if err != nil {
		return err
	}
	defer pool.Close()

	fbGateway, err := authfirebase.NewSDKGateway(initCtx, cfg.FirebaseProjectID)
	if err != nil {
		return err
	}

	router := buildServerRouter(cfg, logger, pool, fbGateway)
	srv := &http.Server{
		Addr:              fmt.Sprintf(":%d", cfg.Port),
		Handler:           router,
		ReadHeaderTimeout: serverReadHeaderTimeout,
		ReadTimeout:       serverReadTimeout,
		WriteTimeout:      serverWriteTimeout,
		IdleTimeout:       serverIdleTimeout,
	}
	return serveWithGracefulShutdown(srv, logger, cfg)
}

func buildServerRouter(
	cfg config.ServerConfig,
	logger *slog.Logger,
	pool *pgxpool.Pool,
	fbGateway authuc.IdentityGateway,
) http.Handler {
	router, _ := app.NewRouter(app.RouterOptions{
		AppEnv:           string(cfg.AppEnv),
		TrustEdgeProxy:   cfg.TrustEdgeProxy,
		Logger:           logger,
		Clock:            clock.System{},
		Transactor:       db.NewPostgresTransactor(pool),
		ReadyPinger:      pool,
		UserRepo:         authpg.NewUserRepository(pool),
		IdentityGateway:  fbGateway,
		ListRepo:         listspg.NewListRepository(pool),
		TaskRepo:         taskspg.NewTaskRepository(pool),
		TaskCountsReader: app.NewTaskCountsAdapter(taskspg.NewTaskCountsQuery(pool)),
	})
	return router
}

func serveWithGracefulShutdown(srv *http.Server, logger *slog.Logger, cfg config.ServerConfig) error {
	sigCtx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	errCh := make(chan error, 1)
	go func() {
		logger.Info("api server listening", "addr", srv.Addr, "env", string(cfg.AppEnv))
		errCh <- srv.ListenAndServe()
	}()

	select {
	case err := <-errCh:
		if errors.Is(err, http.ErrServerClosed) {
			return nil
		}
		return err
	case <-sigCtx.Done():
		logger.Info("shutdown signal received; draining connections")
		shutdownCtx, cancel := context.WithTimeout(context.Background(), serverShutdownTimeout)
		defer cancel()
		if err := srv.Shutdown(shutdownCtx); err != nil {
			return fmt.Errorf("graceful shutdown failed: %w", err)
		}
		logger.Info("api server stopped cleanly")
		return nil
	}
}
