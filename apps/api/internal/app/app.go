package app

import (
	"context"
	"io"
	"log/slog"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/go-chi/chi/v5"

	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/httpapi"
)

const (
	defaultRequestTimeout = 22 * time.Second
	preAuthRPM            = 120
)

// RouterOptions configures the HTTP router and Huma v2 API built by the Composition Root.
type RouterOptions struct {
	AppEnv         string
	TrustEdgeProxy bool
	Logger         *slog.Logger
}

type healthResponse struct {
	Body struct {
		Status string `json:"status" example:"ok"`
	}
}

// NewRouter builds the Chi router and Huma v2 API without requiring database or Firebase connectivity.
func NewRouter(opts RouterOptions) (chi.Router, huma.API) {
	logger := opts.Logger
	if logger == nil {
		logger = slog.New(slog.NewTextHandler(io.Discard, nil))
	}

	router := chi.NewRouter()
	router.Use(httpapi.RequestIDMiddleware)
	router.Use(httpapi.RecoverMiddleware(logger))
	router.Use(httpapi.AccessLogMiddleware(logger))
	router.Use(httpapi.RequestTimeoutMiddleware(defaultRequestTimeout))

	api := httpapi.NewAPI(router, httpapi.APIOptions{
		AppEnv:     opts.AppEnv,
		ErrorCodes: AllErrorCodes(),
	})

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

	// Pre-auth IP rate limiter reserved on /api prefix for upcoming feature groups (Subetapas 2.1, 2.3, 3.1).
	router.Route("/api", func(r chi.Router) {
		r.Use(httpapi.NewIPRateLimiter(preAuthRPM, time.Minute, opts.TrustEdgeProxy))
	})

	return router, api
}
