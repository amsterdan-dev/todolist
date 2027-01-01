package httpapi

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/go-chi/httprate"

	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/observability"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/authctx"
)

const (
	// HeaderRequestID is the correlation ID header propagated across Web proxy and API.
	HeaderRequestID = "X-Request-Id"
	// HeaderCloudTrace is the Google Cloud Run trace context header.
	HeaderCloudTrace = "X-Cloud-Trace-Context"

	maxRequestIDLen       = 64
	generatedRequestBytes = 16
)

// RequestIDMiddleware validates incoming X-Request-Id or generates a fresh correlation ID.
func RequestIDMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		reqID := strings.TrimSpace(r.Header.Get(HeaderRequestID))
		if !isValidRequestID(reqID) {
			reqID = generateRequestID()
		}
		w.Header().Set(HeaderRequestID, reqID)
		ctx := observability.WithRequestID(r.Context(), reqID)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

func isValidRequestID(id string) bool {
	if len(id) == 0 || len(id) > maxRequestIDLen {
		return false
	}
	for i := 0; i < len(id); i++ {
		if !isRequestIDByte(id[i]) {
			return false
		}
	}
	return true
}

func isRequestIDByte(b byte) bool {
	isLower := b >= 'a' && b <= 'z'
	isUpper := b >= 'A' && b <= 'Z'
	isDigit := b >= '0' && b <= '9'
	return isLower || isUpper || isDigit || b == '_' || b == '-'
}

func generateRequestID() string {
	var raw [generatedRequestBytes]byte
	_, _ = rand.Read(raw[:])
	return hex.EncodeToString(raw[:])
}

// RequestTimeoutMiddleware enforces a bounded context deadline without hijacking ResponseWriter.
func RequestTimeoutMiddleware(timeout time.Duration) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			ctx, cancel := context.WithTimeout(r.Context(), timeout)
			defer cancel()
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}

// RecoverMiddleware converts unexpected panics into RFC 9457 500 responses without leaking stack traces.
func RecoverMiddleware(logger *slog.Logger) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			defer func() {
				if rec := recover(); rec != nil {
					reqID := observability.RequestIDFromContext(r.Context())
					logger.ErrorContext(
						r.Context(),
						"unhandled panic recovered",
						"requestId", reqID,
						"path", observability.SanitizePath(r.URL.Path),
						"panic", rec,
					)
					WriteProblem(w, NewProblem(
						http.StatusInternalServerError,
						CodeInternalServerError,
						"An unexpected internal error occurred.",
						reqID,
					))
				}
			}()
			next.ServeHTTP(w, r)
		})
	}
}

type statusRecorder struct {
	http.ResponseWriter
	status int
}

func (sr *statusRecorder) WriteHeader(code int) {
	sr.status = code
	sr.ResponseWriter.WriteHeader(code)
}

// AccessLogMiddleware emits structured request logs while omitting routine healthy probe traffic.
func AccessLogMiddleware(logger *slog.Logger) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			start := time.Now()
			rec := &statusRecorder{ResponseWriter: w, status: http.StatusOK}
			next.ServeHTTP(rec, r)

			path := observability.SanitizePath(r.URL.Path)
			if isHealthyProbe(path, rec.status) {
				return
			}
			logger.InfoContext(
				r.Context(),
				"http request completed",
				"method", r.Method,
				"path", path,
				"status", rec.status,
				"durationMs", time.Since(start).Milliseconds(),
				"requestId", observability.RequestIDFromContext(r.Context()),
				"traceId", observability.ExtractCloudTraceID(r.Header.Get(HeaderCloudTrace)),
			)
		})
	}
}

func isHealthyProbe(path string, status int) bool {
	return (path == "/health" || path == "/health/ready") && status < http.StatusBadRequest
}

// NewIPRateLimiter constructs a go-chi/httprate middleware keyed by normalized client IP (/64 for IPv6).
func NewIPRateLimiter(limit int, window time.Duration, trustEdgeProxy bool) func(http.Handler) http.Handler {
	return httprate.LimitBy(
		limit,
		window,
		func(r *http.Request) (string, error) {
			return "ip:" + ResolveClientIP(r, trustEdgeProxy), nil
		},
		httprate.WithLimitHandler(rateLimitExceededHandler(window)),
	)
}

// NewUserRateLimiter constructs a go-chi/httprate middleware keyed by authctx.UserID with IP /64 fallback.
func NewUserRateLimiter(limit int, window time.Duration, trustEdgeProxy bool) func(http.Handler) http.Handler {
	return httprate.LimitBy(
		limit,
		window,
		func(r *http.Request) (string, error) {
			if uid, ok := authctx.UserID(r.Context()); ok {
				return "uid:" + uid.String(), nil
			}
			return "ip:" + ResolveClientIP(r, trustEdgeProxy), nil
		},
		httprate.WithLimitHandler(rateLimitExceededHandler(window)),
	)
}

func rateLimitExceededHandler(window time.Duration) http.HandlerFunc {
	retrySeconds := max(int(window.Seconds()), 1)
	retryAfter := strconv.Itoa(retrySeconds)
	return func(w http.ResponseWriter, r *http.Request) {
		reqID := observability.RequestIDFromContext(r.Context())
		problem := NewProblem(
			http.StatusTooManyRequests,
			CodeTooManyRequests,
			"Too many requests. Please try again later.",
			reqID,
		)
		WriteProblem(w, problem, [2]string{"Retry-After", retryAfter})
	}
}
