# 09 — Padrões de Produção, Qualidade e Engenharia

Este documento consolida as práticas de engenharia de produção adotadas no projeto (formalizadas nos [ADR-005](./05-adrs/ADR-005-autenticacao-firebase-auth-e-proxy-same-origin.md), [ADR-009](./05-adrs/ADR-009-politica-open-source-first-e-finops.md), [ADR-010](./05-adrs/ADR-010-qualidade-guardioes-golangci-lint-e-vite-plus.md), [ADR-014](./05-adrs/ADR-014-observabilidade-slog-healthchecks-e-shutdown.md), [ADR-015](./05-adrs/ADR-015-estrategia-testes-go-e-vitest-projects.md) e [ADR-017](./05-adrs/ADR-017-fluxo-git-idioma-seed-e-glossario.md)), equilibrando rigor profissional em **Go 1.27 + Chi + Huma v2** e **TanStack Start (Node 26 LTS)** com simplicidade sustentável.

---

## 1. Guardiões Automáticos da Arquitetura

### Backend (`apps/api` — **`depguard` no `golangci-lint` v2**)
Configurado em `.golangci.yaml` (`version: "2"`, `linters.settings.depguard.rules.<nome>`):
1. **`domain-is-pure` (`list-mode: strict`):** dentro de `internal/features/*/domain`, permite exclusivamente `["$gostd", "github.com/google/uuid", "<mod>/internal/platform/domainerr", "<mod>/internal/platform/domainid"]` (bloqueia automaticamente `pgx`, `sqlcgen`, `net/http`, `chi`, `huma` e `firebase`).
2. **`no-cross-feature-imports` (`list-mode: lax`):** `internal/features/{auth,lists,tasks}` nunca se importam mutuamente (`ListID`/`TaskID`/`UserID` vivem em `internal/platform/domainid/`).
3. **`platform-is-feature-agnostic` (`list-mode: lax`):** `internal/platform/*` nunca importa `internal/features/*` nem `internal/app`.
4. **`http-uses-usecases-only` (`list-mode: lax`):** `internal/features/*/http` (incluindo `auth/http`) nunca importa `pgxpool` nem `sqlcgen` diretamente — delega sempre aos `usecase/` injetados por construtor.

### Frontend (`apps/web` — **`dependency-cruiser`**)
- **`no-cross-feature-imports`:** features não importam arquivos de outras features; a composição visual ocorre em `routes/`.
- **`routes-only-import-feature-public-api`:** `routes/` só importa `features/<feature>/index.ts`.
- **`shared-is-feature-agnostic`:** `shared/` nunca importa de `features/` nem de `routes/`.
- **`features-consume-api-via-public-facade`:** features consomem a API apenas via `shared/api/index.ts` (nunca direto de `shared/api/gen/*`).
- **`no-radix-ui`:** bloqueia `@radix-ui/*` e `radix-ui`, garantindo uso exclusivo de `@base-ui/react`.
- **`no-test-code-in-production`** e **`no-circular`**.

---

## 2. Qualidade de Código e Limites Pragmáticos

### Backend (`apps/api` — `golangci-lint` v2 + `sqlc`)
- **`.golangci.yaml` (`version: "2"`):** bloco de topo **`formatters.enable: [gofmt, goimports]`** (`golangci-lint fmt --diff`), `linters.exclusions.rules` isentando `internal/platform/db/sqlcgen/**` e `*_test.go`, e linters ativos: `errcheck`, `govet` (`nilness`, `unusedwrite`), `staticcheck`, `unused`, `ineffassign`, **`gosec`**, **`errorlint`** (`errors.Is`/`errors.As`/`%w`), `revive`, `misspell`, `cyclop`, `funlen` (~45 linhas) e **`depguard`**.
- **SQL tipado sem drift:** `sqlc generate && git diff --exit-code apps/api/internal/platform/db/sqlcgen/`.

### Frontend (`apps/web` — `pnpm exec vp check` sobre Vite+ 1.0 MIT)
Configurado em `apps/web/vite.config.ts` (`defineConfig` de `vite-plus`, `lint.options: { typeAware: true, typeCheck: true }`):
- `typescript/no-explicit-any: error`, `typescript/no-floating-promises: error`, `typescript/consistent-type-imports: error`, `eslint/no-console: error`, `eslint/eqeqeq: error`, `eslint/curly: error` e **`no-restricted-imports`** (forçando `m` de `motion/react-m`, liberando `Reorder` apenas nos módulos de reordenação).
- **Limites de componentização (`lint.overrides` + `ignorePatterns`):**
  - **Ativados explicitamente em `routes/`, `features/`, `shared/lib/` e `shared/api/client.ts`:** `max-lines` (**150**), `max-lines-per-function` (**80** em `.tsx`, **40** em `.ts`, `skipBlankLines: true, skipComments: true`), `max-depth: 2`, `max-params: 4`.
  - **Isentos de `max-lines` E `max-lines-per-function`:** **`shared/components/ui/**`** (preserva `shadcn add` Base UI mantendo `max-depth: 2` e proibição de `sidebar.tsx`) e **`shared/illustrations/**`** (15 SVGs 2D autorais).
  - **Ignorados em `lint.ignorePatterns` E `fmt.ignorePatterns`:** `src/shared/api/gen/**` e `src/routeTree.gen.ts` (além de isenção de tamanho para `*.spec.ts`, `*.spec.tsx`).

---

## 3. Segurança, Observabilidade, Saúde e Graceful Shutdown

### 3.1 Hardening de Autenticação (Firebase BFF), Cloud Run IAM, Proxy Same-Origin e CSP ([ADR-005](./05-adrs/ADR-005-autenticacao-firebase-auth-e-proxy-same-origin.md))
- **Firebase Auth + Session Cookie `HttpOnly`:**
  - Frontend usa `initializeAuth(app, { persistence: inMemoryPersistence, popupRedirectResolver: browserPopupRedirectResolver })` pré-carregado no mount de `/sign-in` e `/sign-up` (zero IndexedDB/localStorage; `signInWithPopup` síncrono; proibido `signInWithRedirect`) e chama `signOut(auth)` após criar a sessão.
  - Go inicializa sempre com `&firebase.Config{ProjectID: cfg.FirebaseProjectID}` (nunca `option.WithoutAuthentication()`), bloqueando o boot se `APP_ENV == "production" && FIREBASE_AUTH_EMULATOR_HOST != ""`.
  - `POST /api/auth/session` exige `auth_time <= 5 min` (`401 INVALID_AUTH_TOKEN`), `email_verified == true` para `google.com` (`403 EMAIL_NOT_VERIFIED`), `user:email` para `github.com`, e preserva `name` no `UPSERT` (`COALESCE(NULLIF(EXCLUDED.name, ''), users.name)`).
  - Middleware Huma (`huma.NewGroup`) valida `todolist_session` via `VerifySessionCookieAndCheckRevoked` com **`context.WithTimeout(ctx, 4*time.Second)`**, separando erros semânticos (`401 UNAUTHORIZED`) de falhas de rede/timeout (`503 UPSTREAM_UNAVAILABLE`). `POST /api/auth/sign-out` é idempotente (revogação best-effort + `204` limpando o cookie com `Max-Age=-1`).
  - Política de senha NIST (min 8, max 128) sincronizada entre Zod v4 e Firebase Auth; **ADC** (`roles/firebaseauth.admin`) no Cloud Run e **Firebase Auth Emulator** (`firebase.json` `0.0.0.0:9099`) em dev/testes/CI.
- **API Go (Borda HTTP Privada no Cloud Run):**
  - Serviço Cloud Run com `--no-allow-unauthenticated` e `--ingress=all`; apenas `sa-web` possui `roles/run.invoker`.
  - `http.Server` com timeouts explícitos (`ReadHeaderTimeout: 5s`, `ReadTimeout: 15s`, `WriteTimeout: 30s`, `IdleTimeout: 60s`), timeout por request via `context.WithTimeout` (sem `chi/middleware.Timeout`), `Operation.MaxBodyBytes` nativo do Huma (`413` RFC 9457) e recovery devolvendo `500 INTERNAL_SERVER_ERROR` em `ApiProblemDetails`.
  - **IP real sem spoofing:** **zero `chi/middleware.RealIP`**; quando `TRUST_EDGE_PROXY=true`, lê `X-Client-IP` validado via `netip.ParseAddr`; caso contrário usa `r.RemoteAddr`.
  - **Rate Limit segmentado com `go-chi/httprate`:** `WithKeyFuncs` customizada + `WithLimitHandler` (`429 TOO_MANY_REQUESTS` em `application/problem+json` + `Retry-After`) — política `auth` (IP) apenas em `POST /api/auth/session` e política `api` (`UserID`, fallback IP) aplicada **após** o middleware de autenticação.
- **Proxy Same-Origin (`/api/$` no `apps/web`):**
  - **Allowlist de headers de entrada** (`accept`, `accept-language`, `content-type`, `cookie`): descarta obrigatoriamente `authorization`, **`x-serverless-authorization`** (precedência no GFE do Cloud Run!), `proxy-authorization`, `host`, `x-forwarded-*` e `x-client-ip` vindos do browser.
  - Allowlist estrita `/api/*` (excluindo `/api/health`), anti-traversal (`..`, `%2e`, `%2f`, `\`), anti-SSRF (`targetUrl.origin === internalOrigin`).
  - **Cloud Run IAM (`CLOUD_RUN_IAM_AUTH=true`):** fetch de OIDC ID Token no Metadata Server com header **`Metadata-Flavor: Google`**, `audience = new URL(API_INTERNAL_URL).origin`, cache até `exp - 5 min` e **deduplicação *single-flight promise***, enviado em `Authorization: Bearer <oidc_token>`.
  - **IP real sem auto-DoS (`TRUST_EDGE_PROXY`):** quando `true` (Cloud Run direto), extrai o **último IP válido (rightmost)** de `X-Forwarded-For` e envia em **`X-Client-IP`**; quando `false`, usa `getRequestIP({ xForwardedFor: false })` (fallback `127.0.0.1`).
  - **Hardening Undici (Node 26):** `redirect: 'manual'`, `getSetCookie()`, strip de `content-encoding`/`content-length`/hop-by-hop, anexar `body`/`duplex: 'half'` **apenas** em métodos com payload > 0 (nunca `GET`/`HEAD`), `new Response(null, { status, headers })` em `204`/`304`, timeout de **`25s`** (`< 30s` da API `< 60s` do Cloud Run) e síntese `502`/`503`/`504` em `application/problem+json` (`UPSTREAM_UNAVAILABLE`).
  - **CSRF fail-closed:** em `POST`/`PUT`/`PATCH`/`DELETE`, exige `Origin === new URL(APP_URL).origin` (redirecionando `308` da URL legada `*.a.run.app` para `APP_URL` canônica) e `Sec-Fetch-Site === 'same-origin'` (quando presente); exige `application/json` nas rotas com body, e nas rotas sem body (`DELETE *`, `POST /api/auth/sign-out`, `POST /api/tasks/{id}/toggle`) exige 0 bytes e permite `Content-Type` ausente (rejeitando `text/plain`, `form-urlencoded`, `multipart`).
  - **Cache:** respostas autenticadas `/api/*` e SSR de `/lists*` emitem **`Cache-Control: private, no-store`** + **`Vary: Cookie, Origin`**.
- **Headers de Segurança HTTP (`src/start.ts` + `shared/lib/security-headers.ts`):**
  - **CSP com nonce criptográfico por requisição** (propagado para `ssr: { nonce }` em `src/router.tsx`): `default-src 'self'`; `script-src 'self' 'nonce-<nonce>' https://apis.google.com https://www.gstatic.com`; `style-src 'self' 'unsafe-inline'`; `connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com https://<authDomain>` (+ `http://localhost:9099 ws://localhost:3000` apenas em `development`); `frame-src 'self' https://<authDomain> https://accounts.google.com` (+ `http://localhost:9099` apenas em dev); `img-src 'self' data:`; `font-src 'self'`; `object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'`.
  - **`Cross-Origin-Opener-Policy: same-origin-allow-popups`**, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Strict-Transport-Security` (quando HTTPS) e `X-Robots-Tag: noindex, nofollow` (quando `APP_ENV === 'staging'`).

### 3.2 Logs Estruturados com `log/slog` (Cloud Logging) + Redação + `X-Request-Id` ([ADR-014](./05-adrs/ADR-014-observabilidade-slog-healthchecks-e-shutdown.md))
- **Formato:** `slog.NewJSONHandler` com `ReplaceAttr` (ignorando `len(groups) > 0`): `LevelKey -> "severity"` (**`slog.LevelWarn -> "WARNING"`**), `MessageKey -> "message"`, `TimeKey -> "timestamp"`, `SourceKey -> "logging.googleapis.com/sourceLocation"` em `staging`/`production`; texto legível em `development`; silenciado em testes.
- **Redação validada por teste (buffer em memória):** garante ausência de `Authorization`, `X-Serverless-Authorization`, `Cookie`, `Set-Cookie`, `todolist_session`, `idToken`, `DATABASE_URL`, `DATABASE_DIRECT_URL` e query strings cruas.
- **Correlação:** `X-Request-Id` (`/^[A-Za-z0-9_-]{1,64}$/`) + `X-Cloud-Trace-Context`. Sondas `/health*` filtradas dos logs rotineiros.

### 3.3 Sondas de Saúde, Pool Neon e Graceful Shutdown
- **Pool `pgxpool` (Neon Scale-to-Zero):** `DefaultQueryExecMode = pgx.QueryExecModeCacheDescribe`, `MinConns = 0`, `MaxConns = 5` (`DATABASE_POOL_MAX_CONNS`), `MaxConnIdleTime = 30s`, `MaxConnLifetime = 5m`, `ConnectTimeout = 10s–15s` sobre `DATABASE_URL`; migrations `goose` (`NewProvider` + `PostgresSessionLocker`) sempre sobre `DATABASE_DIRECT_URL`.
- **`GET /health` (API) e `GET /api/health` (Web Nitro):** startup/liveness probes do Google Cloud Run.
- **`GET /health/ready` (API):** `pool.Ping(ctx)` (`5s–8s`) — **apenas para checagem pontual/pós-deploy**, nunca monitoração contínua, para preservar o *scale-to-zero* do Neon.
- **Healthchecks sem `curl`:** `/api --healthcheck` (lendo `PORT`, default `8080`) e `node -e "fetch(...).then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"`.
- **Graceful Shutdown (`SIGTERM`/`SIGINT` com PID 1):** `signal.NotifyContext` + `srv.Shutdown(8s)` + `pool.Close()` (2s de margem antes do `SIGKILL` de 10s do Cloud Run) e `SIGTERM` nativo no Nitro encerram com código `0`.

---

## 4. Confiabilidade de Testes, Seed Determinístico e Fluxo Git

- **Cobertura seletiva no `domain/`:** travada em **≥ 95%** com `go test -race -coverprofile=...` (base glibc).
- **Integração rápida em banco real:** `httptest.NewServer` + `postgres:18-alpine` em `tmpfs` (`compose.test.yaml`) + **Firebase Auth Emulator** (local e CI).
- **Seed Determinístico e Seguro (`./api --seed`):** UID fixo `demo-user-0001` (`GetUser`/`GetUserByEmail` antes de `CreateUser` com `EmailVerified(true)`) + `UPSERT` em `users` + UUIDs v7 constantes com `ON CONFLICT (id) DO NOTHING`; **recusa execução se `APP_ENV == "production"`, `ALLOW_DB_SEED != "true"` ou `FIREBASE_AUTH_EMULATOR_HOST == ""`**.
- **Fluxo Git (GitHub Flow + Ruleset + Squash Merge):** repositório **público**, `.github/ruleset-main.json` (só PR com CI verde e **Squash merge**), branches tipadas, `pr-title.yml` (Conventional Commits em inglês), `.github/pull_request_template.md`, `.github/dependabot.yml` (com actions pinadas por SHA) e tags Git por aula (`aula-MM-NN`).
- **Idioma e Convenções:** código 100% em inglês ([docs/glossary.md](./glossary.md)) e documentação em português (`pt-BR`); guia de apoio em [docs/go-para-devs-ts.md](./go-para-devs-ts.md).
