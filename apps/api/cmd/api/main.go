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

	"github.com/amsterdan-dev/todolist/apps/api/internal/app"
	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/config"
	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/observability"
)

const (
	serverReadHeaderTimeout = 5 * time.Second
	serverReadTimeout       = 15 * time.Second
	serverWriteTimeout      = 30 * time.Second
	serverIdleTimeout       = 60 * time.Second
	serverShutdownTimeout   = 8 * time.Second
	healthcheckTimeout      = 2 * time.Second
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
		return errors.New("--migrate is wired in Subetapa 2.1")
	case *seed:
		return errors.New("--seed is wired in Subetapa 3.2")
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

func runServer() error {
	cfg, err := config.LoadServerFromEnv(os.Getenv)
	if err != nil {
		return fmt.Errorf("load server config: %w", err)
	}
	logger := observability.NewLogger(os.Stdout, string(cfg.AppEnv), cfg.LogLevel)

	router, _ := app.NewRouter(app.RouterOptions{
		AppEnv:         string(cfg.AppEnv),
		TrustEdgeProxy: cfg.TrustEdgeProxy,
		Logger:         logger,
	})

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
