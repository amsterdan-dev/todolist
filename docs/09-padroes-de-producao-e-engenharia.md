# 09 — Padrões de Produção, Qualidade e Engenharia

Este documento consolida as práticas de engenharia de produção adotadas no projeto (formalizadas nos [ADR-005](./05-adrs/ADR-005-autenticacao-firebase-auth-e-proxy-same-origin.md), [ADR-009](./05-adrs/ADR-009-politica-open-source-first-e-finops.md), [ADR-010](./05-adrs/ADR-010-qualidade-guardioes-golangci-lint-e-vite-plus.md), [ADR-014](./05-adrs/ADR-014-observabilidade-slog-healthchecks-e-shutdown.md), [ADR-015](./05-adrs/ADR-015-estrategia-testes-go-e-vitest-projects.md) e [ADR-017](./05-adrs/ADR-017-fluxo-git-idioma-seed-e-glossario.md)), garantindo **Clean Architecture, Feature-Based, DDD irrestritos e mutation testing multi-camada** em **Go 1.27 + Chi + Huma v2** e **TanStack Start (Node 26 LTS)**.

---

## 1. Guardiões Automáticos da Arquitetura (Sem Furos)

### Backend (`apps/api` — **15+ Regras `depguard` no `golangci-lint` v2 (`v2.16.0` + `GOWORK=off`) + 4 Fitness Functions**)
Configurado em `.golangci.yaml` (`version: "2"`, `linters.settings.depguard.rules.<nome>`) — **TODOS os globs `files:` usam prefixo `**/` e `{**/,}*.go` (ex.: `**/internal/features/*/domain/{**/,}*.go`), e `depguard` NUNCA é desabilitado em `*_test.go` nem em `sqlcgen/`**:
- **Anéis 1 e 2 (`list-mode: strict`):**
  1. `shared-domainerr-pure` (`$gostd` apenas);
  2. `shared-domainid-pure` (`$gostd`, `github.com/google/uuid`, `shared/domainerr`);
  3. `shared-clock-tx-pure` (`$gostd` apenas);
  4. `shared-authctx-pure` (`$gostd`, `shared/domainid`);
  5. `domain-is-pure` (`internal/features/*/domain/`: apenas `$gostd`, `shared/domainid`, `shared/domainerr` — zero `google/uuid`, `pgx`, `sqlc`, `chi`, `huma`, `firebase`, `net/http`, `usecase`, `infra`, `platform`, `app`);
  6. `usecase-auth-pure`, `usecase-lists-pure`, `usecase-tasks-pure` (`internal/features/<f>/usecase/`: apenas `$gostd`, próprio `<f>/domain`, `shared/{domainid,domainerr,clock,tx}` — zero `pgx`, `sqlc`, `huma`, `chi`, `firebase`, `net/http`, `authctx`, `infra`, `platform`, `app`).
- **Anel 3 (`list-mode: lax`):**
  7. `feature-auth-isolation`, `feature-lists-isolation`, `feature-tasks-isolation` (zero cross-feature imports e zero import de `internal/app`);
  8. `infra-http-isolation` (proíbe `domain/`, `infra/postgres`, `infra/firebase`, `platform/db`, `shared/tx`, `pgx`, `sqlcgen`, `firebase`);
  9. `infra-postgres-isolation` (proíbe `usecase/`, `infra/http`, `infra/firebase`, `platform/httpapi`, `shared/authctx`, `huma`, `chi`, `firebase`);
  10. `infra-firebase-isolation` (proíbe `usecase/`, `infra/postgres`, `infra/http`, `platform/db`, `platform/httpapi`, `pgx`, `sqlcgen`);
  11. `platform-is-feature-agnostic` (proíbe `internal/features/`, `internal/app/`, `firebase.google.com/go/v4`), mais `platform-db-no-http` e `platform-httpapi-no-db`.
- **4 Fitness Functions em `internal/app/architecture_test.go`:** `TestEveryFeatureHasDepguardRules`, `TestEveryFeatureHasGremlinsPackageThreshold`, `TestSQLQueriesRespectFeatureTableOwnership` e `TestApiErrorCodeCatalogComplete`.

### Frontend (`apps/web` — **20 Regras pnpm-safe no `.dependency-cruiser.cjs` + AST Guards via `oxlint-plugin-eslint`**)
- **20 regras `dependency-cruiser` (`pnpm run check:arch`, com `doNotFollow: { path: 'node_modules' }`, `tsConfig: { fileName: './tsconfig.json' }` e regex pnpm-safe `(?:/|^)node_modules/(?:\.pnpm/[^/]+/node_modules/)?(?:@radix-ui/|firebase/|@tanstack/react-router)`):** `shared-kernel-is-pure`, `feature-domain-is-pure`, `feature-application-no-infra-or-api`, `feature-infra-boundaries`, `feature-ui-no-infra-or-api`, `feature-public-api-no-infra`, `no-cross-feature-imports`, `features-never-depend-on-routes-or-app`, `no-router-in-features`, `routes-only-import-feature-public-api`, `app-only-import-feature-public-or-infra-entry`, `shared-is-feature-agnostic`, `features-consume-api-via-public-facade`, `only-infra-and-app-consume-shared-api`, `no-server-only-in-client-layers`, `shared-ui-and-illustrations-boundaries`, `no-direct-firebase-outside-auth-infra`, `no-radix-ui`, `no-test-code-in-production` e `no-circular`.
- **AST Guards no `vite.config.ts` (`pnpm exec vp check`):** `no-restricted-globals` (`window`, `document`, `localStorage`, `sessionStorage`, `fetch`) em `shared/kernel/**`, `features/*/domain/**` e `features/*/application/**`; **`oxlint-plugin-eslint`** em `jsPlugins` habilitando **`eslint-js/no-restricted-syntax`** para proibir `new Date()`/`crypto.randomUUID()` em `shared/kernel/**` e `features/*/domain/**`, `ClassDeclaration` em `src/features/**` e **`dangerouslySetInnerHTML`** em `apps/web/src/**`.

---

## 2. Qualidade de Código e Limites Pragmáticos

### Backend (`apps/api` — `golangci-lint` v2 + `sqlc` Isolado)
- **`.golangci.yaml` (`version: "2"`):** bloco de topo **`formatters.enable: [gofmt, goimports]`** (`golangci-lint fmt --diff`), `linters.exclusions.rules` isentando `sqlcgen/**` e `*_test.go` apenas de estilo/tamanho (**nunca** de `depguard`), e linters ativos: `errcheck`, `govet` (`nilness`, `unusedwrite`), `staticcheck`, `unused`, `ineffassign`, **`gosec`**, **`errorlint`**, `revive`, `misspell`, `cyclop` (10), `funlen` (45/30), **`exhaustive`** (`default-signifies-exhaustive: false`), **`nilerr`**, **`bodyclose`**, **`noctx`** e **`depguard`**.
- **SQL tipado sem drift:** `sqlc generate && git diff --exit-code apps/api/internal/features/`.

### Frontend (`apps/web` — `pnpm exec vp check` sobre Vite+ 1.0 MIT)
Configurado em `apps/web/vite.config.ts` (`defineConfig` de `vite-plus`, `lint.options: { typeAware: true, typeCheck: true }`):
- `typescript/no-explicit-any: error`, `typescript/no-floating-promises: error`, `typescript/consistent-type-imports: error`, `eslint/no-console: error`, `eslint/eqeqeq: error`, `eslint/curly: error` e **`no-restricted-imports`** (forçando `m` de `motion/react-m`, liberando `Reorder` apenas nos módulos de reordenação).
- **Limites de componentização (`lint.overrides` + `ignorePatterns`):**
  - **Ativados em todo código de aplicação (`routes/`, `app/`, `features/`, `shared/kernel/`, `shared/server/`, `shared/api/client.ts`, `shared/i18n/`, `shared/lib/`):** `max-lines` (**150**), `max-lines-per-function` (**80** em `.tsx`, **40** em `.ts`, `skipBlankLines`/`skipComments`), `max-depth: 2`, `max-params: 4`.
  - **Isentos de `max-lines` E `max-lines-per-function`:** **`shared/components/ui/**`** (preserva `shadcn add` Base UI mantendo `max-depth: 2` e proibição de `sidebar.tsx`), **`shared/illustrations/**`** (15 SVGs 2D autorais), **`**/*.spec.{ts,tsx}`**, **`src/test/**`**, **`tests/ssr/**`** e **`scripts/**`**.
  - **Ignorados em `lint.ignorePatterns` E `fmt.ignorePatterns`:** `src/shared/api/gen/**` e `src/routeTree.gen.ts`.

---

## 3. Segurança, Observabilidade, Saúde e Graceful Shutdown

### 3.1 Hardening de Autenticação (Firebase ACL), Cloud Run IAM, Proxy Same-Origin (`src/shared/server/`) e CSP ([ADR-005](./05-adrs/ADR-005-autenticacao-firebase-auth-e-proxy-same-origin.md))
- **Firebase Auth + Session Cookie `HttpOnly`:**
  - Frontend isola Firebase SDK exclusivamente em `src/features/auth/infra/` (`firebase-auth-client.ts` com `initializeAuth` + `inMemoryPersistence` + `browserPopupRedirectResolver`, `firebase-error-mapper.ts`, `createFirebaseAuthGateway` chamando `signOut(auth)` em `INVALID_AUTH_TOKEN`), pré-carregado no mount de `/sign-in`/`/sign-up`, `signInWithPopup` síncrono (proibido `signInWithRedirect`); política `401` em `src/app/session-expiration.ts` usando `parseSafeRedirectPath` (WHATWG URL anti-backslash, restrito a `/lists*`, fallback `/lists`).
  - Go isola Firebase Admin SDK em `internal/features/auth/infra/firebase/` (`sdk_adapter.go` com `&firebase.Config{ProjectID}`, nunca `option.WithoutAuthentication()`), bloqueando o boot se `APP_ENV == "production" && FIREBASE_AUTH_EMULATOR_HOST != ""` ou se **`APP_ENV != "development"` e `APP_URL` não começar com `https://`**.
  - `POST /api/auth/session` usa **`VerifyIDTokenAndCheckRevoked`**, exige `auth_time <= 5 min` (`401 INVALID_AUTH_TOKEN`), `email_verified == true` para `google.com` (`403 EMAIL_NOT_VERIFIED`), `user:email` para `github.com`, preserva `name` no `UPSERT` e emite cookie com `MaxAge=604800`, `Domain=""`, `Path="/"`, `HttpOnly`, `SameSite=Lax`, `Secure=(APP_ENV != "development")`.
  - `authhttp.RequireSessionMiddleware` (`huma.NewGroup`) chama `authuc.AuthenticateSession` → ACL `authfirebase` (`VerifySessionCookieAndCheckRevoked` com **`6s` timeout**, separando `401` de `503 UPSTREAM_UNAVAILABLE`) e grava `domainid.UserID` em `internal/shared/authctx`. `POST /api/auth/sign-out` é idempotente (espelhando exatamente os atributos do cookie com `MaxAge=-1`).
  - Política de senha NIST (min 8, max 128) sincronizada entre `features/auth/domain` / Zod v4 e Firebase Auth; **ADC** (`roles/firebaseauth.admin`) no Cloud Run e **Firebase Auth Emulator** (`firebase.json` `0.0.0.0:9099`) em dev/testes/CI.
- **API Go (Borda HTTP Privada no Cloud Run):**
  - `--no-allow-unauthenticated` e `--ingress=all`; apenas `sa-web` possui `roles/run.invoker`.
  - `http.Server` com timeouts explícitos (`ReadHeaderTimeout: 5s`, `ReadTimeout: 15s`, `WriteTimeout: 30s`, `IdleTimeout: 60s`), `context.WithTimeout` de **`22s`** (sem `chi/middleware.Timeout`), `Operation.MaxBodyBytes` (`413 PAYLOAD_TOO_LARGE`) e recovery (`500`).
  - **IP real sem spoofing e anti-bypass IPv6:** **zero `chi/middleware.RealIP`**; quando `TRUST_EDGE_PROXY=true`, `platform/httpapi` valida `X-Client-IP` via `netip.ParseAddr`, aplica `addr.Unmap()` e mascara IPv6 para prefixo **`/64`** (`netip.PrefixFrom(addr, 64).Masked()`, coberto por `FuzzParseClientIP`); senão `r.RemoteAddr`.
  - **Rate Limit em 3 camadas (`go-chi/httprate` + IPv6 `/64`):** `pre-auth` (`120 req/min` na raiz de `/api/*` antes de `RequireSessionMiddleware`), `auth` (`15–30 req/min` em `POST /api/auth/session` **e `POST /api/auth/sign-out`**) e `api` particionado por **`internal/shared/authctx.UserID(ctx)`** (fallback IP `/64`) pós-auth, retornando `429` + `Retry-After`.
- **Proxy Same-Origin (`src/shared/server/` → `/api/$`):**
  - **Fast-fail sem cookie:** fora de `POST /api/auth/session` e `POST /api/auth/sign-out`, se `todolist_session` estiver ausente/vazio, retorna `401 UNAUTHORIZED` localmente sem acordar a API Go nem buscar token IAM.
  - **Allowlist de métodos, teto `64 KiB`, canonicalização pré-decode e allowlist de request/response headers (`same-origin-proxy.ts`):** aceita apenas `GET`/`POST`/`PUT`/`DELETE` (`405 METHOD_NOT_ALLOWED`), limita body a **`64 KiB`** (`413 PAYLOAD_TOO_LARGE`, contando bytes em streams `chunked`), rejeita `..`/`//`/`\`/`%2e`/`%2f`/`%5c`/`%00` antes de decodificar, valida rotas na allowlist, aceita na entrada apenas `accept`/`accept-language`/`content-type`/`cookie` (removendo `authorization`, **`x-serverless-authorization`**, `proxy-authorization`, `host`, `x-forwarded-*`, `x-client-ip`) e encaminha na resposta apenas **`content-type`, `x-request-id`, `retry-after` e `set-cookie`**.
  - **Cloud Run IAM (`cloud-run-iam.ts`):** `Metadata-Flavor: Google`, **`AbortSignal.timeout(3_000)`** limpando promise single-flight em `.finally()`, `audience = new URL(API_INTERNAL_URL).origin`, cache até `exp - 5 min`.
  - **IP real (`client-ip.ts`):** `TRUST_EDGE_PROXY=true` extrai estritamente o último segmento de `x-forwarded-for` (`parts.at(-1)?.trim()`) validado por `net.isIP()` (fail-closed se inválido, nunca retrocedendo à esquerda) → **`X-Client-IP`**.
  - **Hardening Undici (Node 26):** `redirect: 'manual'`, `getSetCookie()`, `body`/`duplex: 'half'` apenas com payload > 0 (`204`/`304` via `new Response(null, ...)`), `AbortSignal.timeout(25_000)` (também no ramo `.server()` SSR de `shared/api/client.ts`, com `X-Client-IP`) e síntese `502`/`503`/`504`.
  - **CSRF fail-closed (`csrf-guard.ts` + `src/start.ts`):** **`createCsrfMiddleware`** habilitado em `src/start.ts` para `/_serverFn/*`; em `/api/$`, exige `Origin === new URL(APP_URL).origin` (rejeitando ausente/`Origin: null`) + `Sec-Fetch-Site === 'same-origin'` + media-type estrito `contentType.split(';', 1)[0].trim().toLowerCase() === 'application/json'` nas rotas JSON vs 0 bytes nas rotas 0-byte; redirect `308` em `src/start.ts` lê apenas `Host` (`*.a.run.app`) e aplica apenas em `GET`/`HEAD` ancorado em `APP_URL`.
  - **Cache:** **TODAS** as respostas HTML SSR (`/`, `/sign-in`, `/sign-up`, `/lists*`, páginas de erro), `/_serverFn/*` e `/api/*` emitem **`Cache-Control: private, no-store`** + **`Vary: Cookie`** (cache público `immutable` apenas em `/assets/*`).
- **Headers de Segurança (`src/shared/server/security-headers.ts` + `src/start.ts` → `src/router.tsx`):**
  - **CSP escopado por rota com nonce por requisição:** fora de `/sign-in` e `/sign-up`, usa `script-src 'self' 'nonce-<nonce>'` e `frame-src 'none'` (sem `apis.google.com`/`gstatic.com`); em `/sign-in` e `/sign-up`, libera hosts Firebase/Google (+ `localhost:9099`/`ws://` apenas em `development`, travado em teste); **`COOP: same-origin-allow-popups`**, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `HSTS` (HTTPS) e `X-Robots-Tag: noindex, nofollow` (`staging`).

### 3.2 Logs Estruturados (`log/slog` Cloud Logging) + Redação + `X-Request-Id` ([ADR-014](./05-adrs/ADR-014-observabilidade-slog-healthchecks-e-shutdown.md))
- `slog.NewJSONHandler` em `internal/platform/observability/` com `ReplaceAttr` (`LevelKey -> "severity"` mapeando **`slog.LevelWarn -> "WARNING"`**, `MessageKey -> "message"`, `TimeKey -> "timestamp"`, `SourceKey -> "logging.googleapis.com/sourceLocation"`).
- Redação testada em buffer + `FuzzLogRedactor` + `gremlins` cobrindo `Authorization`, `X-Serverless-Authorization`, `Cookie`, `Set-Cookie`, `todolist_session`, `idToken`, `DATABASE_URL`, `DATABASE_DIRECT_URL` e query strings cruas.
- Correlação `X-Request-Id` + `X-Cloud-Trace-Context`; `/health*` filtradas dos logs rotineiros.

### 3.3 Sondas de Saúde, Pool Neon e Graceful Shutdown
- `pgxpool`: `QueryExecModeCacheDescribe`, `MinConns = 0`, `MaxConns = 5` (`DATABASE_POOL_MAX_CONNS`), `HealthCheckPeriod = 30s`, `MaxConnIdleTime = 30s`, `MaxConnLifetime = 5m`, `MaxConnLifetimeJitter = 30s`, `ConnectTimeout = 12s`, `TCP KeepAlive = 30s`; queda/indisponibilidade do Neon mapeada para **`503 UPSTREAM_UNAVAILABLE` + `Retry-After: 5`**; `goose.NewProvider` + `PostgresSessionLocker` + retry 3x `PingContext` sobre `DATABASE_DIRECT_URL`.
- `GET /health` (API) e `GET /api/health` (Web Nitro) para startup (`2s`) / liveness (`30s`) probes; `GET /health/ready` (**`10s`**) **apenas pontual/pós-deploy** (preservando *scale-to-zero* do Neon).
- Healthchecks sem `curl` (`/api --healthcheck` e `node -e "fetch(...)"` validando `!r.ok`) + Graceful Shutdown (`srv.Shutdown(8s)` + `pool.Close()`, `SIGTERM` exit `0`).

---

## 4. Gates de Testes/Mutação, Seed Determinístico e Fluxo Git

- **Gates Multi-Camada de Cobertura e Mutação ([ADR-015](./05-adrs/ADR-015-estrategia-testes-go-e-vitest-projects.md)):**
  - Go: `apps/api/scripts/check-coverage.sh` (≥95% `shared`/`domain`/`usecase`, ≥85% `infra/http`/`authfirebase`/`platform`), `apps/api/scripts/run-fuzz.sh` (7 alvos), `gremlins@v0.10.0` (90/85/80%, `GOWORK=off`, `--schemata`) e integração `//go:build integration -p 1` contra `postgres:18-alpine` (`tmpfs`) + **Firebase Auth Emulator** (`DELETE .../accounts` em `t.Cleanup`).
  - Frontend: `@vitest/coverage-v8` (`perFile: true`: ≥95% kernel/domain/server, ≥90% app/infra/api/demo, ≥80% ui), `vitest-axe`, projeto `ssr` contra `.output/server/index.mjs` e `StrykerJS v10.x` + `scripts/check-mutation-thresholds.mjs` (5 tiers: 90/85% Tier 1, 85/80% Tier 2, 75/70% Tier 3).
- **Seed Determinístico e Seguro (`internal/app/seed.go` via `./api --seed`):** orquestra `authfirebase` + `listsuc` + `tasksuc` preservando 100% das invariantes de domínio e limites Clean Arch (`demo-user-0001` + `EmailVerified(true)` + UUIDs v7 constantes idempotentes); **recusa execução se `APP_ENV == "production"`, `ALLOW_DB_SEED != "true"` ou `FIREBASE_AUTH_EMULATOR_HOST == ""`**.
- **Fluxo Git (GitHub Flow + Ruleset + Squash Merge):** repositório **público**, `.github/ruleset-main.json` exigindo os **8 checks obrigatórios** (`pr-title`, `api-lint-and-unit`, `api-integration`, `api-mutation`, `web-quality-and-tests`, `web-mutation`, `docker-build-api`, `docker-build-web`) e **Squash merge**, branches tipadas, `.github/pull_request_template.md`, `.github/dependabot.yml` e tags Git por aula (`aula-MM-NN`).
- **Idioma e Convenções:** código 100% em inglês ([docs/glossary.md](./glossary.md)) e documentação em português (`pt-BR`); guia de apoio em [docs/go-para-devs-ts.md](./go-para-devs-ts.md).
