// Package observability configures structured log/slog output for Google Cloud Logging with strict secret redaction.
package observability

import (
	"context"
	"io"
	"log/slog"
	"strings"
)

const redactedPlaceholder = "[REDACTED]"

type requestIDKey struct{}

// NewLogger creates a Cloud Logging-compatible structured logger.
// In development it uses human-readable text; in staging/production it uses JSON with severity/message/timestamp keys.
func NewLogger(w io.Writer, appEnv string, level string) *slog.Logger {
	opts := &slog.HandlerOptions{
		AddSource:   true,
		Level:       parseSlogLevel(level),
		ReplaceAttr: replaceCloudLoggingAttr,
	}
	if appEnv == "development" {
		return slog.New(slog.NewTextHandler(w, opts))
	}
	return slog.New(slog.NewJSONHandler(w, opts))
}

func parseSlogLevel(level string) slog.Level {
	switch strings.ToLower(strings.TrimSpace(level)) {
	case "debug":
		return slog.LevelDebug
	case "warn":
		return slog.LevelWarn
	case "error":
		return slog.LevelError
	default:
		return slog.LevelInfo
	}
}

func replaceCloudLoggingAttr(groups []string, attr slog.Attr) slog.Attr {
	if attr.Value.Kind() == slog.KindString {
		attr.Value = slog.StringValue(RedactValue(attr.Key, attr.Value.String()))
	}
	if len(groups) > 0 {
		return attr
	}
	switch attr.Key {
	case slog.LevelKey:
		return formatSeverityAttr(attr)
	case slog.MessageKey:
		attr.Key = "message"
	case slog.TimeKey:
		attr.Key = "timestamp"
	case slog.SourceKey:
		attr.Key = "logging.googleapis.com/sourceLocation"
	}
	return attr
}

func formatSeverityAttr(attr slog.Attr) slog.Attr {
	lvl, ok := attr.Value.Any().(slog.Level)
	if !ok {
		return slog.String("severity", attr.Value.String())
	}
	if lvl == slog.LevelWarn {
		return slog.String("severity", "WARNING")
	}
	return slog.String("severity", lvl.String())
}

// RedactValue replaces sensitive keys or secret-bearing string values with [REDACTED].
func RedactValue(key string, value string) string {
	if isSensitiveKey(key) {
		return redactedPlaceholder
	}
	if containsSensitiveValue(value) {
		return redactedPlaceholder
	}
	return value
}

func isSensitiveKey(key string) bool {
	normalized := strings.ToLower(strings.TrimSpace(key))
	switch normalized {
	case "authorization",
		"x-serverless-authorization",
		"proxy-authorization",
		"cookie",
		"set-cookie",
		"todolist_session",
		"idtoken",
		"id_token",
		"password",
		"database_url",
		"database_direct_url":
		return true
	default:
		return false
	}
}

func containsSensitiveValue(value string) bool {
	lower := strings.ToLower(value)
	if strings.Contains(lower, "todolist_session=") {
		return true
	}
	if strings.Contains(lower, "bearer ") {
		return true
	}
	if hasDSNPassword(lower) {
		return true
	}
	return false
}

func hasDSNPassword(lower string) bool {
	hasPostgresScheme := strings.Contains(lower, "postgres://") || strings.Contains(lower, "postgresql://")
	return hasPostgresScheme && strings.Contains(lower, "@")
}

// SanitizePath removes any raw query string or fragment so sensitive query values never reach logs.
func SanitizePath(rawPath string) string {
	if idx := strings.IndexAny(rawPath, "?#"); idx >= 0 {
		return rawPath[:idx]
	}
	return rawPath
}

// ExtractCloudTraceID parses the trace identifier portion of X-Cloud-Trace-Context ("TRACE_ID/SPAN_ID;o=1").
func ExtractCloudTraceID(header string) string {
	trimmed := strings.TrimSpace(header)
	if trimmed == "" {
		return ""
	}
	if idx := strings.IndexAny(trimmed, "/;"); idx >= 0 {
		trimmed = trimmed[:idx]
	}
	if trimmed == "" || len(trimmed) > 128 {
		return ""
	}
	return trimmed
}

// WithRequestID attaches a correlation request ID to ctx.
func WithRequestID(ctx context.Context, requestID string) context.Context {
	return context.WithValue(ctx, requestIDKey{}, requestID)
}

// RequestIDFromContext retrieves the correlation request ID from ctx, or "" if absent.
func RequestIDFromContext(ctx context.Context) string {
	if ctx == nil {
		return ""
	}
	id, ok := ctx.Value(requestIDKey{}).(string)
	if !ok {
		return ""
	}
	return id
}
