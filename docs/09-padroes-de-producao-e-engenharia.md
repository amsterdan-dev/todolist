# 09 — Padrões de Produção, Qualidade e Engenharia

Este documento consolida as práticas de engenharia de produção adotadas no projeto (formalizadas nos [ADR-005](./05-adrs/ADR-005-autenticacao-firebase-auth-e-proxy-same-origin.md), [ADR-009](./05-adrs/ADR-009-politica-open-source-first-e-finops.md), [ADR-010](./05-adrs/ADR-010-qualidade-guardioes-golangci-lint-e-vite-plus.md), [ADR-014](./05-adrs/ADR-014-observabilidade-slog-healthchecks-e-shutdown.md), [ADR-015](./05-adrs/ADR-015-estrategia-testes-go-e-vitest-projects.md) e [ADR-017](./05-adrs/ADR-017-fluxo-git-idioma-seed-e-glossario.md)), equilibrando rigor profissional em **Go 1.27 + Chi + Huma v2** e **TanStack Start (Node 26 LTS)** com simplicidade sustentável.

---

## 1. Guardiões Automáticos da Arquitetura

### Backend (`apps/api` — **`depguard` no `golangci-lint` v2**)
1. **`domain-is-pure`:** pacotes `internal/features/*/domain` não podem importar `github.com/jackc/pgx/v5`, `internal/platform/db`, `net/http`, `github.com/go-chi/chi/v5`, `github.com/danielgtaylor/huma/v2` nem `firebase.google.com/go/v4`.
2. **`no-cross-feature-imports`:** `internal/features/lists`, `internal/features/tasks` e `internal/features/auth` nunca se importam mutuamente.
3. **`platform-is-feature-agnostic`:** `internal/platform/*` nunca importa `internal/features/*` nem `internal/app`.
4. **`http-uses-usecases-only`:** `internal/features/*/http` nunca importa `pgxpool` nem `sqlcgen` diretamente — delega sempre aos `usecase/` injetados por construtor.

### Frontend (`apps/web` — **`dependency-cruiser`**)
- **`no-cross-feature-imports`:** features não importam arquivos de outras features; a composição visual ocorre em `routes/`.
- **`routes-only-import-feature-public-api`:** `routes/` só importa `features/<feature>/index.ts`.
- **`shared-is-feature-agnostic`:** `shared/` nunca importa de `features/` nem de `routes/`.
- **`features-consume-api-via-public-facade`:** features consomem a API apenas via `shared/api/index.ts` (nunca direto de `shared/api/gen/*`).
- **`no-radix-ui`:** bloqueia `@radix-ui/*` e `radix-ui`, garantindo uso exclusivo de `@base-ui/react`.
- **`no-test-code-in-production`** e **`no-circular`**.

---

## 2. Qualidade de Código e Limites Pragmáticos

### Backend (`apps/api` — `golangci-lint` v2 + `gofmt` + `sqlc`)
- **`.golangci.yaml` (`version: "2"`):** `errcheck`, `govet` (`nilness`, `unusedwrite`), `staticcheck`, `unused`, `ineffassign`, **`gosec`** (análise de segurança estática), **`errorlint`** (uso correto de `errors.Is`/`errors.As`/`%w`), `revive`, `misspell`, `cyclop`, `funlen` (~45 linhas fora de testes/gerados) e **`depguard`**.
- **Formatação e SQL tipado:** `gofmt -s` / `goimports` e validação no CI de que `internal/platform/db/sqlcgen/` está sincronizado com `db/migrations/` e `db/queries/`.
- **Isenções:** `internal/platform/db/sqlcgen/**` e arquivos `*_test.go`.

### Frontend (`apps/web` — `pnpm exec vp check` sobre Vite+ 1.0 MIT)
Configurado em `apps/web/vite.config.ts` (`defineConfig` de `vite-plus`, `lint.options: { typeAware: true, typeCheck: true }`):
- `typescript/no-explicit-any: error`, `typescript/no-floating-promises: error`, `typescript/consistent-type-imports: error`, `eslint/no-console: error`, `eslint/eqeqeq: error`, `eslint/curly: error`.
- **Limites de componentização (com isenções onde faz sentido ter mais linhas):**
  - **Obrigatórios em `routes/`, `features/`, `shared/lib/` e `shared/api/client.ts`:** arquivos `.ts`/`.tsx` **`≤ 150` linhas** (ignorando vazias/comentários), funções `.tsx` **`≤ 80` linhas**, funções `.ts` **`≤ 40` linhas**, `max-depth: 2`, `max-params: 4`.
  - **Isentos do teto de 150 linhas/arquivo:** **`shared/components/ui/**`** (preserva o workflow oficial do `shadcn add` Base UI mantendo `max-depth: 2` e proibição de `sidebar.tsx`), **`shared/illustrations/**`** (15 SVGs 2D autorais), **`shared/api/gen/**`**, `src/routeTree.gen.ts` e arquivos de teste (`*.spec.ts`, `*.spec.tsx`).

---

## 3. Segurança, Observabilidade, Saúde e Graceful Shutdown

### 3.1 Hardening de Autenticação (Firebase BFF), Cloud Run IAM, Proxy Same-Origin e CSP ([ADR-005](./05-adrs/ADR-005-autenticacao-firebase-auth-e-proxy-same-origin.md))
- **Firebase Auth + Session Cookie `HttpOnly`:**
  - Frontend usa `inMemoryPersistence` (zero JWT gravado no `localStorage`/`IndexedDB`) e troca imediatamente o `idToken` por cookie `todolist_session` (`HttpOnly`, `SameSite=Lax`, `Secure` quando `APP_URL` começar com `https://`, validade de 7 dias) via `POST /api/auth/session`.
  - Middleware Go valida o cookie via `SessionVerifier.VerifySessionCookieAndCheckRevoked` (evitando uso de sessões revogadas); `POST /api/auth/sign-out` revoga refresh tokens no Firebase e limpa o cookie.
  - Política de senha NIST (min 8, max 128) sincronizada entre Zod v4 e Firebase Auth; *"One account per email address"* ativo no Firebase Auth; **ADC** no Cloud Run (zero arquivo de chave JSON) e **Firebase Auth Emulator** (`FIREBASE_AUTH_EMULATOR_HOST=firebase-auth:9099`) em dev/testes.
- **API Go (Borda HTTP Privada no Cloud Run):**
  - Serviço Cloud Run configurado com **`--no-allow-unauthenticated`**; somente a Service Account do `web` recebe `roles/run.invoker`.
  - `http.Server` com timeouts explícitos (`ReadHeaderTimeout: 5s`, `ReadTimeout: 15s`, `WriteTimeout: 30s`, `IdleTimeout: 60s`), `http.MaxBytesReader` limitando payload e recuperação segura de `panic` (retornando `500 INTERNAL_SERVER_ERROR` em `ApiProblemDetails`).
  - **Rate Limit segmentado** retornando `429 TOO_MANY_REQUESTS` (`ApiProblemDetails`): política **`auth`** estrita por IP confiável em `/api/auth/session` e política **`api`** particionada por **`UserID` autenticado** (fallback IP) em `/api/lists/*` e `/api/tasks/*`.
- **Proxy Same-Origin (`/api/$` no `apps/web`):**
  - Allowlist estrita para `/api/*` (excluindo `/api/health` local), rejeitando `..`, `%2e`, `%2f`, `\` e confirmando `targetUrl.origin === internalOrigin` (anti-SSRF).
  - **Cloud Run IAM (`CLOUD_RUN_IAM_AUTH=true`):** obtém e faz cache em memória de um Google OIDC ID Token no Metadata Server (`audience = API_INTERNAL_URL`) enviando `Authorization: Bearer <oidc_token>` sem conflitar com o cookie `todolist_session`.
  - **`redirect: 'manual'`**, `upstream.headers.getSetCookie()`, **`duplex: 'half'`** + limite máximo de payload, e **remoção obrigatória de `content-encoding`, `content-length` e headers hop-by-hop** (`connection`, `keep-alive`, `transfer-encoding`, `host`) evitando *double decompression* do Undici (Node 26).
  - **IP real sem auto-DoS (`TRUST_EDGE_PROXY`):** se `TRUST_EDGE_PROXY=true` (Cloud Run), extrai o IP cliente confiável de `X-Forwarded-For` entregue pelo Google Front End; se `false` (dev), usa `socket.remoteAddress`.
  - **Proteção CSRF fail-closed em `/api/*`:** em todo método não-seguro (`POST`, `PUT`, `PATCH`, `DELETE`), exige `Origin === new URL(APP_URL).origin` (rejeita ausente), valida `Sec-Fetch-Site: same-origin` quando presente, faz parsing real do media type (`application/json`) e exige body realmente vazio nos endpoints sem payload (`/api/auth/sign-out` e `/api/tasks/{id}/toggle`) → `403 FORBIDDEN`.
  - **Cache e Resiliência:** respostas autenticadas `/api/*` e SSR de `/lists*` emitem **`Cache-Control: private, no-store`** + `Vary: Cookie`; falhas de rede/timeout sintetizam `502`/`503`/`504` em `application/problem+json` (`UPSTREAM_UNAVAILABLE`).
- **Headers de Segurança HTTP (`apps/web`):** **`Content-Security-Policy` (CSP)** (com nonce/hash para `<ScriptOnce>` e endpoints Firebase Auth em `connect-src`, `object-src 'none'; frame-ancestors 'none'; base-uri 'self'`), **`Cross-Origin-Opener-Policy: same-origin-allow-popups`**, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Strict-Transport-Security` (quando HTTPS) e `X-Robots-Tag: noindex, nofollow` (quando `APP_ENV === 'staging'`).

### 3.2 Logs Estruturados com `log/slog` + Redação Real + `X-Request-Id` ([ADR-014](./05-adrs/ADR-014-observabilidade-slog-healthchecks-e-shutdown.md))
- **Formato:** `slog.NewJSONHandler` compatível com Google Cloud Logging (`severity`, `message`, `request_id`) em `staging`/`production`; texto legível em `APP_ENV == "development"`; silenciado em testes.
- **Redação validada por teste:** nunca logar `Authorization`, `Cookie`, `Set-Cookie`, `idToken`, query strings sensíveis ou `DATABASE_URL` — validado por teste automatizado capturando saída JSON do `slog` em buffer.
- **Correlação (`X-Request-Id`):** gerado ou validado (`/^[A-Za-z0-9_-]{1,64}$/`) na borda do proxy, propagado à API Go e devolvido na resposta. Sondas `/health*` filtradas dos logs rotineiros.

### 3.3 Sondas de Saúde, Pool Neon e Graceful Shutdown
- **Pool `pgxpool` (Neon Scale-to-Zero):** `MinConns = 0`, `MaxConnIdleTime = 30s`, `MaxConnLifetime = 5m` sobre `DATABASE_URL` (pooled); migrations `goose` sempre sobre `DATABASE_DIRECT_URL` (direct).
- **`GET /health` (API) e `GET /api/health` (Web Nitro):** *liveness* leve (`200`), usado nas probes do Google Cloud Run.
- **`GET /health/ready` (API):** `pool.Ping(ctx)` com timeout controlado, retornando `200` ou `503 NOT_READY` (`ApiProblemDetails`).
- **Healthchecks sem `curl`:** `/api --healthcheck` na API Go e `node -e "fetch(...)"` no Web.
- **Graceful Shutdown (`SIGTERM`/`SIGINT` com PID 1):** `signal.NotifyContext` + `srv.Shutdown(ctx)` + `pool.Close()` no Go e `SIGTERM` nativo no Nitro encerram com código `0`.

---

## 4. Confiabilidade de Testes, Seed Seguro e Fluxo Git

- **Cobertura seletiva no `domain/`:** travada em **≥ 95%** com `go test -race -coverprofile=...`.
- **Integração rápida em banco real:** `httptest.NewServer` + `postgres:18-alpine` em `tmpfs` (`compose.test.yaml`) + **Firebase Auth Emulator**.
- **Seed Idempotente e Seguro (`./api --seed`):** cria usuário demo no Firebase Emulator (`CreateUser`) + tabela `users` + 3 listas com tarefas, é idempotente (2x seguidas sem duplicar) e **recusa execução se `APP_ENV == "production"`, `ALLOW_DB_SEED != "true"` ou `FIREBASE_AUTH_EMULATOR_HOST` estiver ausente**.
- **Fluxo Git (GitHub Flow + Ruleset + Squash Merge):** repositório **público**, `.github/ruleset-main.json` (só PR com CI verde e **Squash merge**), branches tipadas, `pr-title.yml` (Conventional Commits em inglês), `.github/pull_request_template.md`, `.github/dependabot.yml` (com actions pinadas por SHA) e tags Git por aula (`aula-MM-NN`).
- **Idioma e Convenções:** código 100% em inglês ([docs/glossary.md](./glossary.md)) e documentação em português (`pt-BR`); guia de apoio em [docs/go-para-devs-ts.md](./go-para-devs-ts.md).
