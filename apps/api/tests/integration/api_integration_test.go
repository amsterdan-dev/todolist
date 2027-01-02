//go:build integration

package integration_test

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/amsterdan-dev/todolist/apps/api/internal/app"
	authfirebase "github.com/amsterdan-dev/todolist/apps/api/internal/features/auth/infra/firebase"
	authpg "github.com/amsterdan-dev/todolist/apps/api/internal/features/auth/infra/postgres"
	listspg "github.com/amsterdan-dev/todolist/apps/api/internal/features/lists/infra/postgres"
	taskspg "github.com/amsterdan-dev/todolist/apps/api/internal/features/tasks/infra/postgres"
	"github.com/amsterdan-dev/todolist/apps/api/internal/platform/db"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/clock"
	"github.com/amsterdan-dev/todolist/apps/api/internal/shared/domainid"
)

type testEnv struct {
	pool         *pgxpool.Pool
	emulatorHost string
	projectID    string
	server       *httptest.Server
}

func setupIntegrationEnv(t *testing.T, appEnv string) *testEnv {
	t.Helper()
	dsn := os.Getenv("DATABASE_DIRECT_URL")
	if dsn == "" {
		dsn = os.Getenv("DATABASE_URL")
	}
	emulatorHost := os.Getenv("FIREBASE_AUTH_EMULATOR_HOST")
	projectID := os.Getenv("FIREBASE_PROJECT_ID")
	if dsn == "" || emulatorHost == "" || projectID == "" {
		t.Fatal("DATABASE_URL, FIREBASE_AUTH_EMULATOR_HOST, and FIREBASE_PROJECT_ID are required")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	if err := db.MigrateUp(ctx, dsn); err != nil {
		t.Fatalf("MigrateUp: %v", err)
	}
	pool, err := db.NewPool(ctx, dsn, 10)
	if err != nil {
		t.Fatalf("NewPool: %v", err)
	}
	t.Cleanup(pool.Close)

	if _, err := pool.Exec(ctx, "TRUNCATE TABLE tasks, lists, users CASCADE"); err != nil {
		t.Fatalf("truncate tables: %v", err)
	}
	clearEmulatorAccounts(t, emulatorHost, projectID)
	t.Cleanup(func() { clearEmulatorAccounts(t, emulatorHost, projectID) })

	gw, err := authfirebase.NewSDKGateway(ctx, projectID)
	if err != nil {
		t.Fatalf("NewSDKGateway: %v", err)
	}
	router, _ := app.NewRouter(app.RouterOptions{
		AppEnv:           appEnv,
		TrustEdgeProxy:   true,
		Clock:            clock.System{},
		Transactor:       db.NewPostgresTransactor(pool),
		ReadyPinger:      pool,
		UserRepo:         authpg.NewUserRepository(pool),
		IdentityGateway:  gw,
		ListRepo:         listspg.NewListRepository(pool),
		TaskRepo:         taskspg.NewTaskRepository(pool),
		TaskCountsReader: app.NewTaskCountsAdapter(taskspg.NewTaskCountsQuery(pool)),
	})
	srv := httptest.NewServer(router)
	t.Cleanup(srv.Close)

	return &testEnv{pool: pool, emulatorHost: emulatorHost, projectID: projectID, server: srv}
}

func clearEmulatorAccounts(t *testing.T, emulatorHost, projectID string) {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodDelete,
		fmt.Sprintf("http://%s/emulator/v1/projects/%s/accounts", emulatorHost, projectID), nil)
	if err != nil {
		t.Fatalf("clear accounts req: %v", err)
	}
	req.Header.Set("Authorization", "Bearer owner")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatalf("clear accounts do: %v", err)
	}
	_ = resp.Body.Close()
}

func signUpAndSessionCookie(t *testing.T, env *testEnv, email, name string) *http.Cookie {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	body, _ := json.Marshal(map[string]any{
		"email":             email,
		"password":          "StrongPass123!",
		"returnSecureToken": true,
	})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost,
		fmt.Sprintf("http://%s/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key", env.emulatorHost),
		bytes.NewReader(body))
	if err != nil {
		t.Fatalf("signup req: %v", err)
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatalf("signup do: %v", err)
	}
	defer func() { _ = resp.Body.Close() }()
	var fbOut struct {
		IDToken string `json:"idToken"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&fbOut); err != nil {
		t.Fatalf("decode signup: %v", err)
	}

	sessResp := doJSON(t, env.server.URL+"/api/auth/session", http.MethodPost, nil, map[string]any{
		"idToken": fbOut.IDToken,
		"name":    name,
	})
	if sessResp.status != http.StatusOK {
		t.Fatalf("POST /api/auth/session got %d", sessResp.status)
	}
	for _, c := range sessResp.cookies {
		if c.Name == "todolist_session" && c.Value != "" {
			return c
		}
	}
	t.Fatal("missing todolist_session cookie from /api/auth/session")
	return nil
}

type httpResult struct {
	status  int
	headers http.Header
	cookies []*http.Cookie
	body    []byte
}

func doJSON(t *testing.T, url, method string, cookie *http.Cookie, payload any) httpResult {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	var bodyReader io.Reader
	if payload != nil {
		raw, err := json.Marshal(payload)
		if err != nil {
			t.Fatalf("marshal payload: %v", err)
		}
		bodyReader = bytes.NewReader(raw)
	}
	req, err := http.NewRequestWithContext(ctx, method, url, bodyReader)
	if err != nil {
		t.Fatalf("new request: %v", err)
	}
	if payload != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if cookie != nil {
		req.AddCookie(cookie)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatalf("%s %s failed: %v", method, url, err)
	}
	defer func() { _ = resp.Body.Close() }()
	rawBody, err := io.ReadAll(resp.Body)
	if err != nil {
		t.Fatalf("read response body: %v", err)
	}
	return httpResult{
		status:  resp.StatusCode,
		headers: resp.Header.Clone(),
		cookies: resp.Cookies(),
		body:    rawBody,
	}
}

func TestFullEndToEndAuthListsTasksCQRSAndAntiEnumeration(t *testing.T) {
	env := setupIntegrationEnv(t, "development")
	cookie1 := signUpAndSessionCookie(t, env, "ada@example.com", "Ada Lovelace")
	cookie2 := signUpAndSessionCookie(t, env, "grace@example.com", "Grace Hopper")

	// 1. /api/auth/me returns authenticated user
	meResp := doJSON(t, env.server.URL+"/api/auth/me", http.MethodGet, cookie1, nil)
	if meResp.status != http.StatusOK {
		t.Fatalf("GET /api/auth/me got %d: %s", meResp.status, string(meResp.body))
	}

	// 2. Create list + 2 tasks, toggle 1, verify live CQRS totalTasks=2 / completedTasks=1
	listResp := doJSON(t, env.server.URL+"/api/lists", http.MethodPost, cookie1, map[string]any{
		"title": "Sprint 3", "color": "blue", "illustration": "rocket",
	})
	if listResp.status != http.StatusCreated {
		t.Fatalf("POST /api/lists got %d: %s", listResp.status, string(listResp.body))
	}
	var listObj struct {
		ID string `json:"id"`
	}
	_ = json.Unmarshal(listResp.body, &listObj)

	t1Resp := doJSON(t, env.server.URL+"/api/lists/"+listObj.ID+"/tasks", http.MethodPost, cookie1, map[string]any{
		"title": "Tarefa 1", "description": "Detalhes", "priority": "high", "dueDate": "2027-06-01",
	})
	if t1Resp.status != http.StatusCreated {
		t.Fatalf("POST task 1 got %d: %s", t1Resp.status, string(t1Resp.body))
	}
	var t1Obj struct {
		ID string `json:"id"`
	}
	_ = json.Unmarshal(t1Resp.body, &t1Obj)

	t2Resp := doJSON(t, env.server.URL+"/api/lists/"+listObj.ID+"/tasks", http.MethodPost, cookie1, map[string]any{
		"title": "Tarefa 2", "priority": "low",
	})
	if t2Resp.status != http.StatusCreated {
		t.Fatalf("POST task 2 got %d: %s", t2Resp.status, string(t2Resp.body))
	}
	var t2Obj struct {
		ID string `json:"id"`
	}
	_ = json.Unmarshal(t2Resp.body, &t2Obj)

	toggleResp := doJSON(t, env.server.URL+"/api/tasks/"+t1Obj.ID+"/toggle", http.MethodPost, cookie1, nil)
	if toggleResp.status != http.StatusOK {
		t.Fatalf("POST toggle got %d", toggleResp.status)
	}

	// Verify CQRS TaskCounts on GET /api/lists
	listsResp := doJSON(t, env.server.URL+"/api/lists", http.MethodGet, cookie1, nil)
	if listsResp.status != http.StatusOK {
		t.Fatalf("GET /api/lists got %d", listsResp.status)
	}
	var summaries []struct {
		ID             string `json:"id"`
		TotalTasks     int    `json:"totalTasks"`
		CompletedTasks int    `json:"completedTasks"`
	}
	_ = json.Unmarshal(listsResp.body, &summaries)
	if len(summaries) != 1 || summaries[0].TotalTasks != 2 || summaries[0].CompletedTasks != 1 {
		t.Fatalf("expected CQRS counts 2/1, got %+v", summaries)
	}

	// PUT explicit null clears description & dueDate
	putResp := doJSON(t, env.server.URL+"/api/tasks/"+t1Obj.ID, http.MethodPut, cookie1, map[string]any{
		"title": "Tarefa 1 Limpa", "description": nil, "priority": "medium", "dueDate": nil,
	})
	if putResp.status != http.StatusOK {
		t.Fatalf("PUT task got %d: %s", putResp.status, string(putResp.body))
	}
	var putMap map[string]any
	_ = json.Unmarshal(putResp.body, &putMap)
	if putMap["description"] != nil || putMap["dueDate"] != nil {
		t.Fatalf("expected cleared nullable fields, got %s", string(putResp.body))
	}

	// Reorder tasks
	reordResp := doJSON(t, env.server.URL+"/api/lists/"+listObj.ID+"/tasks/reorder", http.MethodPut, cookie1, map[string]any{
		"orderedTaskIds": []string{t2Obj.ID, t1Obj.ID},
	})
	if reordResp.status != http.StatusNoContent {
		t.Fatalf("PUT reorder got %d", reordResp.status)
	}

	// Anti-enumeration: user 2 gets 404 LIST_NOT_FOUND on list and 404 TASK_NOT_FOUND on task
	fListResp := doJSON(t, env.server.URL+"/api/lists/"+listObj.ID, http.MethodGet, cookie2, nil)
	if fListResp.status != http.StatusNotFound || !bytes.Contains(fListResp.body, []byte("LIST_NOT_FOUND")) {
		t.Fatalf("expected 404 LIST_NOT_FOUND, got %d: %s", fListResp.status, string(fListResp.body))
	}
	fTaskResp := doJSON(t, env.server.URL+"/api/tasks/"+t1Obj.ID+"/toggle", http.MethodPost, cookie2, nil)
	if fTaskResp.status != http.StatusNotFound || !bytes.Contains(fTaskResp.body, []byte("TASK_NOT_FOUND")) {
		t.Fatalf("expected 404 TASK_NOT_FOUND, got %d: %s", fTaskResp.status, string(fTaskResp.body))
	}

	// Sign-out revokes Firebase session (wait 1.1s across Unix second boundary)
	time.Sleep(1100 * time.Millisecond)
	signOutResp := doJSON(t, env.server.URL+"/api/auth/sign-out", http.MethodPost, cookie1, nil)
	if signOutResp.status != http.StatusNoContent {
		t.Fatalf("POST /api/auth/sign-out got %d", signOutResp.status)
	}
	revokedResp := doJSON(t, env.server.URL+"/api/auth/me", http.MethodGet, cookie1, nil)
	if revokedResp.status != http.StatusUnauthorized {
		t.Fatalf("expected 401 after sign-out revocation, got %d", revokedResp.status)
	}
}

func TestRateLimitScalarGatingAndSeedIdempotency(t *testing.T) {
	devEnv := setupIntegrationEnv(t, "development")

	// Scalar /docs enabled in development
	docsDevResp := doJSON(t, devEnv.server.URL+"/docs", http.MethodGet, nil, nil)
	if docsDevResp.status != http.StatusOK {
		t.Fatalf("expected /docs 200 in development, got %d", docsDevResp.status)
	}

	// Scalar /docs disabled (404) in production
	prodRouter, _ := app.NewRouter(app.RouterOptions{AppEnv: "production"})
	prodSrv := httptest.NewServer(prodRouter)
	defer prodSrv.Close()
	docsProdResp := doJSON(t, prodSrv.URL+"/docs", http.MethodGet, nil, nil)
	if docsProdResp.status != http.StatusNotFound {
		t.Fatalf("expected /docs 404 in production, got %d", docsProdResp.status)
	}

	// Rate limit on /api/auth/sign-out (30/min) returns 429 + Retry-After
	hit429 := false
	for range 35 {
		resp := doJSON(t, devEnv.server.URL+"/api/auth/sign-out", http.MethodPost, nil, nil)
		if resp.status == http.StatusTooManyRequests {
			if resp.headers.Get("Retry-After") == "" || !bytes.Contains(resp.body, []byte("TOO_MANY_REQUESTS")) {
				t.Fatalf("429 missing Retry-After or TOO_MANY_REQUESTS: header=%q body=%s", resp.headers.Get("Retry-After"), string(resp.body))
			}
			hit429 = true
			break
		}
	}
	if !hit429 {
		t.Fatal("expected /api/auth/sign-out to enforce 429 rate limit")
	}

	// Deterministic --seed 2x idempotency against real Emulator + Postgres
	ctx := context.Background()
	deps := app.SeedDeps{
		EnsureAuthUser: func(sCtx context.Context, email, password, displayName string) (domainid.UserID, error) {
			return authfirebase.EnsureDevSeedUser(sCtx, devEnv.projectID, email, password, displayName)
		},
		UserRepo:         authpg.NewUserRepository(devEnv.pool),
		ListRepo:         listspg.NewListRepository(devEnv.pool),
		TaskRepo:         taskspg.NewTaskRepository(devEnv.pool),
		TaskCountsReader: app.NewTaskCountsAdapter(taskspg.NewTaskCountsQuery(devEnv.pool)),
		Transactor:       db.NewPostgresTransactor(devEnv.pool),
		Clock:            clock.System{},
	}
	first, err := app.RunSeed(ctx, deps)
	if err != nil || first.ListsCreated != 3 || first.TasksCreated != 9 {
		t.Fatalf("first seed failed: report=%+v err=%v", first, err)
	}
	second, err := app.RunSeed(ctx, deps)
	if err != nil || second.ListsCreated != 0 || second.TasksCreated != 0 {
		t.Fatalf("second seed not idempotent: report=%+v err=%v", second, err)
	}
}
