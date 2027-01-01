package observability_test

import (
	"bytes"
	"context"
	"encoding/json"
	"strings"
	"testing"

	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/observability"
)

func TestNewLoggerCloudLoggingJSONAndRedaction(t *testing.T) {
	t.Parallel()

	var buf bytes.Buffer
	logger := observability.NewLogger(&buf, "production", "warn")

	logger.Info("ignored below warn")
	if buf.Len() != 0 {
		t.Fatalf("expected info log to be suppressed at warn level, got %s", buf.String())
	}

	logger.Warn(
		"request warning",
		"authorization", "Bearer super-secret-jwt",
		"cookie", "todolist_session=abc123",
		"x-serverless-authorization", "Bearer iam-token",
		"note", "postgres://user:pass@db.neon.tech/app",
		"safe", "ok-value",
	)

	var entry map[string]any
	if err := json.Unmarshal(buf.Bytes(), &entry); err != nil {
		t.Fatalf("invalid json log: %v\nraw: %s", err, buf.String())
	}
	if entry["severity"] != "WARNING" {
		t.Fatalf("got severity %v, want WARNING", entry["severity"])
	}
	if entry["message"] != "request warning" {
		t.Fatalf("got message %v, want request warning", entry["message"])
	}
	if _, ok := entry["timestamp"]; !ok {
		t.Fatalf("expected timestamp key in Cloud Logging entry")
	}
	if _, ok := entry["logging.googleapis.com/sourceLocation"]; !ok {
		t.Fatalf("expected sourceLocation key in Cloud Logging entry")
	}
	for _, key := range []string{"authorization", "cookie", "x-serverless-authorization", "note"} {
		if entry[key] != "[REDACTED]" {
			t.Fatalf("expected %s to be redacted, got %v", key, entry[key])
		}
	}
	if entry["safe"] != "ok-value" {
		t.Fatalf("expected safe value preserved, got %v", entry["safe"])
	}
}

func TestNewLoggerGroupsNotRenamedAndDevTextFormat(t *testing.T) {
	t.Parallel()

	var jsonBuf bytes.Buffer
	prodLogger := observability.NewLogger(&jsonBuf, "staging", "debug")
	prodLogger.WithGroup("nested").Error("err", "msg", "keep-key", "id_token", "raw-token")

	var entry map[string]any
	if err := json.Unmarshal(jsonBuf.Bytes(), &entry); err != nil {
		t.Fatalf("invalid json: %v", err)
	}
	if entry["severity"] != "ERROR" {
		t.Fatalf("got severity %v, want ERROR", entry["severity"])
	}
	nested, ok := entry["nested"].(map[string]any)
	if !ok {
		t.Fatalf("expected nested group map, got %T", entry["nested"])
	}
	if nested["msg"] != "keep-key" {
		t.Fatalf("expected nested msg key not renamed, got %v", nested)
	}
	if nested["id_token"] != "[REDACTED]" {
		t.Fatalf("expected nested id_token redacted, got %v", nested["id_token"])
	}

	var devBuf bytes.Buffer
	devLogger := observability.NewLogger(&devBuf, "development", "info")
	devLogger.Info("hello dev", "DATABASE_URL", "postgresql://u:p@host/db")
	out := devBuf.String()
	if !strings.Contains(out, "message=\"hello dev\"") || !strings.Contains(out, "DATABASE_URL=[REDACTED]") {
		t.Fatalf("unexpected dev text output: %s", out)
	}

	var errBuf bytes.Buffer
	errLogger := observability.NewLogger(&errBuf, "production", "error")
	errLogger.Warn("suppressed")
	if errBuf.Len() != 0 {
		t.Fatalf("expected warn suppressed at error level")
	}
}

func TestRedactValueSensitivePatterns(t *testing.T) {
	t.Parallel()

	sensitiveKeys := []string{
		"Authorization", "X-Serverless-Authorization", "Proxy-Authorization",
		"Cookie", "Set-Cookie", "todolist_session", "idToken", "id_token",
		"password", "DATABASE_URL", "DATABASE_DIRECT_URL",
	}
	for _, k := range sensitiveKeys {
		if got := observability.RedactValue(k, "anything"); got != "[REDACTED]" {
			t.Fatalf("key %q was not redacted: got %q", k, got)
		}
	}

	sensitiveValues := []string{
		"header todolist_session=xyz",
		"Bearer token123",
		"postgres://u:secret@neon.tech/db",
		"postgresql://u:secret@neon.tech/db",
	}
	for _, v := range sensitiveValues {
		if got := observability.RedactValue("detail", v); got != "[REDACTED]" {
			t.Fatalf("value %q was not redacted: got %q", v, got)
		}
	}

	if got := observability.RedactValue("detail", "postgres://no-at-sign"); got != "postgres://no-at-sign" {
		t.Fatalf("expected safe string without credentials preserved, got %q", got)
	}
}

func TestSanitizePathAndTraceAndRequestID(t *testing.T) {
	t.Parallel()

	if got := observability.SanitizePath("/api/lists?token=secret#frag"); got != "/api/lists" {
		t.Fatalf("got %q, want /api/lists", got)
	}
	if got := observability.SanitizePath("/api/lists#frag"); got != "/api/lists" {
		t.Fatalf("got %q, want /api/lists", got)
	}
	if got := observability.SanitizePath("?only-query"); got != "" {
		t.Fatalf("got %q, want empty string", got)
	}
	if got := observability.SanitizePath("/api/lists"); got != "/api/lists" {
		t.Fatalf("got %q, want /api/lists", got)
	}

	maxTrace := strings.Repeat("a", 128)
	if got := observability.ExtractCloudTraceID(maxTrace); got != maxTrace {
		t.Fatalf("expected exact 128-char trace to pass, got %q", got)
	}

	if got := observability.ExtractCloudTraceID("105445aa7843bc8bf206b120001000/12345;o=1"); got != "105445aa7843bc8bf206b120001000" {
		t.Fatalf("got trace %q", got)
	}
	if got := observability.ExtractCloudTraceID("  trace-only  "); got != "trace-only" {
		t.Fatalf("got trace %q", got)
	}
	if got := observability.ExtractCloudTraceID("   "); got != "" {
		t.Fatalf("expected empty trace for blank header, got %q", got)
	}
	if got := observability.ExtractCloudTraceID("/12345"); got != "" {
		t.Fatalf("expected empty trace when leading slash, got %q", got)
	}
	if got := observability.ExtractCloudTraceID(strings.Repeat("a", 129)); got != "" {
		t.Fatalf("expected empty trace when >128 chars, got %q", got)
	}

	var nilCtx context.Context
	if got := observability.RequestIDFromContext(nilCtx); got != "" {
		t.Fatalf("expected empty request ID for nil ctx, got %q", got)
	}
	if got := observability.RequestIDFromContext(context.Background()); got != "" {
		t.Fatalf("expected empty request ID for empty ctx, got %q", got)
	}
	ctx := observability.WithRequestID(context.Background(), "req-42")
	if got := observability.RequestIDFromContext(ctx); got != "req-42" {
		t.Fatalf("got %q, want req-42", got)
	}
}

func FuzzLogRedactor(f *testing.F) {
	f.Add("authorization", "Bearer secret-jwt-value")
	f.Add("cookie", "todolist_session=secret-cookie")
	f.Add("x-serverless-authorization", "Bearer iam-secret")
	f.Add("detail", "postgres://user:secret@host:5432/db")
	f.Add("detail", "normal log message")

	f.Fuzz(func(t *testing.T, key, value string) {
		out := observability.RedactValue(key, value)
		lowerKey := strings.ToLower(strings.TrimSpace(key))
		if lowerKey == "authorization" || lowerKey == "cookie" || lowerKey == "set-cookie" || lowerKey == "todolist_session" || lowerKey == "idtoken" || lowerKey == "database_url" {
			if out != "[REDACTED]" {
				t.Fatalf("sensitive key %q leaked value %q", key, out)
			}
		}
		lowerOut := strings.ToLower(out)
		if strings.Contains(lowerOut, "todolist_session=") || strings.Contains(lowerOut, "bearer ") {
			t.Fatalf("sensitive token leaked in output %q", out)
		}
		if (strings.Contains(lowerOut, "postgres://") || strings.Contains(lowerOut, "postgresql://")) && strings.Contains(lowerOut, "@") {
			t.Fatalf("postgres DSN credentials leaked in output %q", out)
		}
	})
}
