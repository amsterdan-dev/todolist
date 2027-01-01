package httpapi_test

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/go-chi/chi/v5"

	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/httpapi"
	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/observability"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/authctx"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainerr"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

func TestMapDomainErrorAndProblemMethods(t *testing.T) {
	t.Parallel()

	cases := []struct {
		name       string
		err        error
		wantStatus int
		wantCode   httpapi.ApiErrorCode
	}{
		{
			name:       "invalid input",
			err:        domainerr.InvalidInput(domainerr.CodeInvalidID, "bad id"),
			wantStatus: http.StatusBadRequest,
			wantCode:   "INVALID_ID",
		},
		{
			name:       "unauthenticated",
			err:        domainerr.Unauthenticated("UNAUTHORIZED", "missing cookie"),
			wantStatus: http.StatusUnauthorized,
			wantCode:   "UNAUTHORIZED",
		},
		{
			name:       "forbidden",
			err:        domainerr.Forbidden("EMAIL_NOT_VERIFIED", "verify"),
			wantStatus: http.StatusForbidden,
			wantCode:   "EMAIL_NOT_VERIFIED",
		},
		{
			name:       "not found",
			err:        domainerr.NotFound("LIST_NOT_FOUND", "not found"),
			wantStatus: http.StatusNotFound,
			wantCode:   "LIST_NOT_FOUND",
		},
		{
			name:       "unavailable",
			err:        domainerr.Unavailable("UPSTREAM_UNAVAILABLE", "db down"),
			wantStatus: http.StatusServiceUnavailable,
			wantCode:   "UPSTREAM_UNAVAILABLE",
		},
		{
			name:       "unknown domain kind falls back to 500",
			err:        &domainerr.Error{Code: "WEIRD", Kind: domainerr.Kind(99), Message: "weird"},
			wantStatus: http.StatusInternalServerError,
			wantCode:   "WEIRD",
		},
		{
			name:       "non-domain error masks details as 500",
			err:        errors.New("raw sql connection string leaked"),
			wantStatus: http.StatusInternalServerError,
			wantCode:   "INTERNAL_SERVER_ERROR",
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()

			prob := httpapi.MapDomainError(tc.err, "req-1")
			if prob.GetStatus() != tc.wantStatus {
				t.Fatalf("got status %d, want %d", prob.GetStatus(), tc.wantStatus)
			}
			if prob.Code != tc.wantCode {
				t.Fatalf("got code %q, want %q", prob.Code, tc.wantCode)
			}
			if prob.RequestID != "req-1" {
				t.Fatalf("got requestId %q, want req-1", prob.RequestID)
			}
			if prob.ContentType("application/json") != "application/problem+json" {
				t.Fatalf("expected application/problem+json")
			}
			if prob.ContentType("text/plain") != "text/plain" {
				t.Fatalf("expected non-json content type preserved")
			}
			if tc.name == "non-domain error masks details as 500" && strings.Contains(prob.Detail, "sql") {
				t.Fatalf("internal error detail leaked: %q", prob.Detail)
			}
		})
	}

	noDetail := httpapi.NewProblem(http.StatusBadRequest, domainerr.CodeInvalidID, "", "")
	if noDetail.Error() != "INVALID_ID" {
		t.Fatalf("got %q, want INVALID_ID", noDetail.Error())
	}
	withDetail := httpapi.NewProblem(http.StatusBadRequest, domainerr.CodeInvalidID, "bad", "")
	if withDetail.Error() != "INVALID_ID: bad" {
		t.Fatalf("got %q, want INVALID_ID: bad", withDetail.Error())
	}
}

func TestEdgeErrorCodesDefensiveCopy(t *testing.T) {
	t.Parallel()

	codes := httpapi.EdgeErrorCodes()
	if len(codes) != 8 {
		t.Fatalf("got %d edge codes, want 8", len(codes))
	}
	codes[0] = "MUTATED"
	if httpapi.EdgeErrorCodes()[0] != httpapi.CodeValidationFailed {
		t.Fatalf("expected EdgeErrorCodes to return a fresh copy")
	}
}

func TestHumaErrorFactoryAndWriteProblem(t *testing.T) {
	t.Parallel()

	httpapi.ConfigureHumaErrorFactory()

	statusCases := []struct {
		status   int
		wantCode httpapi.ApiErrorCode
	}{
		{http.StatusBadRequest, "VALIDATION_FAILED"},
		{http.StatusUnprocessableEntity, "VALIDATION_FAILED"},
		{http.StatusForbidden, "FORBIDDEN"},
		{http.StatusMethodNotAllowed, "METHOD_NOT_ALLOWED"},
		{http.StatusRequestEntityTooLarge, "PAYLOAD_TOO_LARGE"},
		{http.StatusTooManyRequests, "TOO_MANY_REQUESTS"},
		{http.StatusServiceUnavailable, "UPSTREAM_UNAVAILABLE"},
		{http.StatusTeapot, "INTERNAL_SERVER_ERROR"},
	}

	for _, tc := range statusCases {
		se := huma.NewError(
			tc.status,
			"validation issue",
			nil,
			&huma.ErrorDetail{Location: "body.title", Message: "too short", Value: ""},
			errors.New("plain detail"),
		)
		prob, ok := se.(*httpapi.ApiProblemDetails)
		if !ok {
			t.Fatalf("expected *ApiProblemDetails, got %T", se)
		}
		if prob.Code != tc.wantCode {
			t.Fatalf("status %d: got code %q, want %q", tc.status, prob.Code, tc.wantCode)
		}
		if len(prob.Errors) != 2 {
			t.Fatalf("expected 2 error details, got %d", len(prob.Errors))
		}
		if prob.Errors[0].Location != "body.title" || prob.Errors[1].Message != "plain detail" {
			t.Fatalf("unexpected error details: %+v", prob.Errors)
		}
	}

	noErrs := huma.NewError(http.StatusBadRequest, "bad json").(*httpapi.ApiProblemDetails)
	if noErrs.Errors != nil {
		t.Fatalf("expected nil Errors when none provided, got %+v", noErrs.Errors)
	}

	rec := httptest.NewRecorder()
	httpapi.WriteProblem(rec, noErrs, [2]string{"Retry-After", "5"}, [2]string{"", "ignored"}, [2]string{"X-Empty", ""})
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("got status %d, want 400", rec.Code)
	}
	if rec.Header().Get("Content-Type") != "application/problem+json" {
		t.Fatalf("got content-type %q", rec.Header().Get("Content-Type"))
	}
	if rec.Header().Get("Cache-Control") != "private, no-store" {
		t.Fatalf("got cache-control %q", rec.Header().Get("Cache-Control"))
	}
	if rec.Header().Get("Retry-After") != "5" {
		t.Fatalf("got Retry-After %q", rec.Header().Get("Retry-After"))
	}
	if _, exists := rec.Header()[""]; exists {
		t.Fatalf("expected empty header key to be ignored")
	}
	if _, exists := rec.Header()["X-Empty"]; exists {
		t.Fatalf("expected empty header value to be ignored")
	}
}

func TestCivilDateDTO(t *testing.T) {
	t.Parallel()

	var valid httpapi.CivilDateDTO
	if err := json.Unmarshal([]byte(`"2028-02-29"`), &valid); err != nil {
		t.Fatalf("expected leap date to pass, got %v", err)
	}
	if valid.String() != "2028-02-29" {
		t.Fatalf("got %q, want 2028-02-29", valid.String())
	}

	for _, raw := range []string{`123`, `"2027-2-1"`, `"2027-02-29"`, `"2027-02-30"`, `"not-a-date"`} {
		var d httpapi.CivilDateDTO
		if err := json.Unmarshal([]byte(raw), &d); err == nil {
			t.Fatalf("expected error for %s", raw)
		}
	}

	schema := valid.Schema(nil)
	if schema.Type != huma.TypeString || schema.Format != "date" || schema.Pattern == "" {
		t.Fatalf("unexpected CivilDateDTO schema: %+v", schema)
	}

	type putBody struct {
		DueDate *httpapi.CivilDateDTO `json:"dueDate"`
	}
	reg := huma.NewMapRegistry("#/components/schemas/", huma.DefaultSchemaNamer)
	ref := reg.Schema(reflect.TypeFor[putBody](), true, "")
	s := reg.SchemaFromRef(ref.Ref)
	if s == nil || s.Properties["dueDate"] == nil {
		t.Fatalf("expected dueDate property in schema, got ref=%+v resolved=%+v", ref, s)
	}
	rawSchema, err := json.Marshal(s.Properties["dueDate"])
	if err != nil {
		t.Fatalf("marshal dueDate schema: %v", err)
	}
	if !strings.Contains(string(rawSchema), `"null"`) || !strings.Contains(string(rawSchema), `"date"`) {
		t.Fatalf("expected nullable OpenAPI 3.1 date schema, got %s", string(rawSchema))
	}
}

func TestNormalizeAndResolveClientIP(t *testing.T) {
	t.Parallel()

	cases := []struct {
		raw    string
		want   string
		wantOK bool
	}{
		{"203.0.113.10", "203.0.113.10", true},
		{"203.0.113.10:54321", "203.0.113.10", true},
		{"  ::ffff:203.0.113.7  ", "203.0.113.7", true},
		{"2001:db8:abcd:0012:ffff:ffff:ffff:0001", "2001:db8:abcd:12::/64", true},
		{"[2001:db8:abcd:0012::99]:443", "2001:db8:abcd:12::/64", true},
		{"[::1]:8080", "::/64", true},
		{"", "", false},
		{"not-an-ip", "", false},
	}

	for _, tc := range cases {
		got, ok := httpapi.NormalizeClientIP(tc.raw)
		if ok != tc.wantOK || got != tc.want {
			t.Fatalf("NormalizeClientIP(%q) = (%q, %v), want (%q, %v)", tc.raw, got, ok, tc.want, tc.wantOK)
		}
	}

	req := httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/api/lists", nil)
	req.RemoteAddr = "198.51.100.1:1234"
	req.Header.Set(httpapi.HeaderClientIP, "203.0.113.42")

	if got := httpapi.ResolveClientIP(req, false); got != "198.51.100.1" {
		t.Fatalf("untrusted proxy should ignore X-Client-IP: got %q", got)
	}
	if got := httpapi.ResolveClientIP(req, true); got != "203.0.113.42" {
		t.Fatalf("trusted proxy should use X-Client-IP: got %q", got)
	}

	req.Header.Set(httpapi.HeaderClientIP, "spoofed-invalid")
	if got := httpapi.ResolveClientIP(req, true); got != "198.51.100.1" {
		t.Fatalf("invalid X-Client-IP should fall back to RemoteAddr: got %q", got)
	}

	req.RemoteAddr = "invalid"
	if got := httpapi.ResolveClientIP(req, true); got != "unknown" {
		t.Fatalf("both invalid should yield unknown: got %q", got)
	}
}

func TestMiddlewaresAndNewAPI(t *testing.T) {
	t.Parallel()

	var logBuf bytes.Buffer
	logger := observability.NewLogger(&logBuf, "production", "info")

	r := chi.NewRouter()
	r.Use(httpapi.RequestIDMiddleware)
	r.Use(httpapi.RecoverMiddleware(logger))
	r.Use(httpapi.AccessLogMiddleware(logger))
	r.Use(httpapi.RequestTimeoutMiddleware(2 * time.Second))

	r.Get("/ok", func(w http.ResponseWriter, r *http.Request) {
		if _, hasDeadline := r.Context().Deadline(); !hasDeadline {
			t.Errorf("expected context deadline from RequestTimeoutMiddleware")
		}
		w.WriteHeader(http.StatusOK)
	})
	r.Get("/panic", func(_ http.ResponseWriter, _ *http.Request) {
		panic("boom")
	})
	r.Get("/health", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Query().Get("fail") == "1" {
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		w.WriteHeader(http.StatusOK)
	})
	r.Get("/health/ready", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Query().Get("ok") == "1" {
			w.WriteHeader(http.StatusOK)
			return
		}
		w.WriteHeader(http.StatusServiceUnavailable)
	})

	// Boundary request ID: exact 64 chars covering a, z, A, Z, 0, 9, _, -
	boundaryID := "azAZ09_-" + strings.Repeat("a", 56)
	reqOK := httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/ok?secret=1", nil)
	reqOK.Header.Set(httpapi.HeaderRequestID, boundaryID)
	reqOK.Header.Set(httpapi.HeaderCloudTrace, "trace123/456;o=1")
	recOK := httptest.NewRecorder()
	r.ServeHTTP(recOK, reqOK)
	if recOK.Code != http.StatusOK || recOK.Header().Get(httpapi.HeaderRequestID) != boundaryID {
		t.Fatalf("unexpected /ok response: code=%d reqId=%q", recOK.Code, recOK.Header().Get(httpapi.HeaderRequestID))
	}
	if strings.Contains(logBuf.String(), "secret=1") {
		t.Fatalf("query string leaked to access log: %s", logBuf.String())
	}

	for _, badID := range []string{"bad/id", "bad:id", "bad@id", "bad[id", "bad`id", "bad{id", strings.Repeat("a", 65)} {
		reqBad := httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/ok", nil)
		reqBad.Header.Set(httpapi.HeaderRequestID, badID)
		recBad := httptest.NewRecorder()
		r.ServeHTTP(recBad, reqBad)
		gotID := recBad.Header().Get(httpapi.HeaderRequestID)
		if gotID == badID || len(gotID) != 32 {
			t.Fatalf("badID=%q: expected replacement 32-char hex ID, got %q", badID, gotID)
		}
	}

	logBuf.Reset()
	r.ServeHTTP(httptest.NewRecorder(), httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/health", nil))
	r.ServeHTTP(httptest.NewRecorder(), httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/health/ready?ok=1", nil))
	if logBuf.Len() != 0 {
		t.Fatalf("expected healthy probes not to be logged, got %s", logBuf.String())
	}

	r.ServeHTTP(httptest.NewRecorder(), httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/health?fail=1", nil))
	if logBuf.Len() == 0 {
		t.Fatalf("expected 400 /health probe to be logged")
	}

	logBuf.Reset()
	r.ServeHTTP(httptest.NewRecorder(), httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/health/ready", nil))
	if logBuf.Len() == 0 {
		t.Fatalf("expected failing /health/ready probe to be logged")
	}

	recPanic := httptest.NewRecorder()
	r.ServeHTTP(recPanic, httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/panic", nil))
	if recPanic.Code != http.StatusInternalServerError {
		t.Fatalf("got status %d, want 500", recPanic.Code)
	}
	if recPanic.Header().Get("Content-Type") != "application/problem+json" {
		t.Fatalf("expected application/problem+json on panic")
	}
}

func TestRateLimiters(t *testing.T) {
	t.Parallel()

	ipRouter := chi.NewRouter()
	ipRouter.Use(httpapi.RequestIDMiddleware)
	ipRouter.Use(httpapi.NewIPRateLimiter(1, time.Minute, true))
	ipRouter.Get("/ping", func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
	})

	req1 := httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/ping", nil)
	req1.Header.Set(httpapi.HeaderClientIP, "2001:db8:1:2::1")
	rec1 := httptest.NewRecorder()
	ipRouter.ServeHTTP(rec1, req1)
	if rec1.Code != http.StatusOK {
		t.Fatalf("first request got %d, want 200", rec1.Code)
	}

	// Different host in same IPv6 /64 prefix must hit the same rate-limit bucket!
	req2 := httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/ping", nil)
	req2.Header.Set(httpapi.HeaderClientIP, "2001:db8:1:2::9999")
	rec2 := httptest.NewRecorder()
	ipRouter.ServeHTTP(rec2, req2)
	if rec2.Code != http.StatusTooManyRequests {
		t.Fatalf("second request in same /64 got %d, want 429", rec2.Code)
	}
	if rec2.Header().Get("Retry-After") == "" {
		t.Fatalf("expected Retry-After header on 429")
	}

	userRouter := chi.NewRouter()
	userRouter.Use(httpapi.NewUserRateLimiter(1, time.Minute, false))
	userRouter.Get("/lists", func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
	})

	uid, err := domainid.ParseUserID("user-rate-1")
	if err != nil {
		t.Fatalf("unexpected parse error: %v", err)
	}
	uReq1 := httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/lists", nil).WithContext(authctx.WithUserID(context.Background(), uid))
	uRec1 := httptest.NewRecorder()
	userRouter.ServeHTTP(uRec1, uReq1)
	if uRec1.Code != http.StatusOK {
		t.Fatalf("first user request got %d, want 200", uRec1.Code)
	}

	uReq2 := httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/lists", nil).WithContext(authctx.WithUserID(context.Background(), uid))
	uRec2 := httptest.NewRecorder()
	userRouter.ServeHTTP(uRec2, uReq2)
	if uRec2.Code != http.StatusTooManyRequests {
		t.Fatalf("second user request got %d, want 429", uRec2.Code)
	}

	anonReq := httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/lists", nil)
	anonReq.RemoteAddr = "198.51.100.9:1111"
	anonRec := httptest.NewRecorder()
	userRouter.ServeHTTP(anonRec, anonReq)
	if anonRec.Code != http.StatusOK {
		t.Fatalf("anonymous fallback request got %d, want 200", anonRec.Code)
	}
}

func TestNewAPIDevVsProdDocsAndErrorCatalog(t *testing.T) {
	t.Parallel()

	codes := append(domainerr.BaseErrorCodes(), httpapi.EdgeErrorCodes()...)

	devRouter := chi.NewRouter()
	devAPI := httpapi.NewAPI(devRouter, httpapi.APIOptions{
		AppEnv:     "development",
		ErrorCodes: codes,
	})
	recDocs := httptest.NewRecorder()
	devRouter.ServeHTTP(recDocs, httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/docs", nil))
	if recDocs.Code != http.StatusOK {
		t.Fatalf("expected /docs enabled in development, got %d", recDocs.Code)
	}
	schema := devAPI.OpenAPI().Components.Schemas.Map()["ApiErrorCode"]
	if schema == nil || len(schema.Enum) != len(codes) {
		t.Fatalf("expected closed ApiErrorCode enum with %d entries, got %+v", len(codes), schema)
	}
	if devAPI.OpenAPI().Components.Schemas.Map()["ApiProblemDetails"] == nil {
		t.Fatalf("expected ApiProblemDetails schema registered")
	}

	prodRouter := chi.NewRouter()
	_ = httpapi.NewAPI(prodRouter, httpapi.APIOptions{
		AppEnv:     "production",
		ErrorCodes: codes,
	})
	recProdDocs := httptest.NewRecorder()
	prodRouter.ServeHTTP(recProdDocs, httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/docs", nil))
	if recProdDocs.Code != http.StatusNotFound {
		t.Fatalf("expected /docs disabled in production, got %d", recProdDocs.Code)
	}
}

func FuzzParseClientIP(f *testing.F) {
	f.Add("203.0.113.10")
	f.Add("203.0.113.10:8080")
	f.Add("2001:db8:abcd:0012:ffff::1")
	f.Add("[2001:db8:abcd:0012::99]:443")
	f.Add("::ffff:192.0.2.1")
	f.Add("garbage")

	f.Fuzz(func(t *testing.T, raw string) {
		normalized, ok := httpapi.NormalizeClientIP(raw)
		if !ok {
			if normalized != "" {
				t.Fatalf("expected empty output when ok=false, got %q", normalized)
			}
			return
		}
		if normalized == "" {
			t.Fatalf("expected non-empty output when ok=true for %q", raw)
		}
		if strings.Contains(normalized, ":") && !strings.HasSuffix(normalized, "/64") {
			t.Fatalf("IPv6 output %q from %q was not masked to /64", normalized, raw)
		}
	})
}
