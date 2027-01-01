# 03 — Arquitetura e Stack Tecnológica

Este documento registra todas as tecnologias definidas para o projeto (**Go 1.27 + Chi v5 + Huma v2** no backend, **TanStack Start / Node 26 LTS** no frontend, **Firebase Auth**, **PostgreSQL 18 / Neon** e **Google Cloud Run**), o padrão **Clean Vertical Slices (Feature-Based Pragmático com Domínio Rico Puro)**, o contrato **OpenAPI 3.1**, o catálogo de endpoints REST, os diagramas de fluxo críticos e a estrutura do monorepo híbrido.

---

## 1. Visão Macro da Arquitetura

```mermaid
flowchart LR
    subgraph Client["Navegador (Cliente)"]
        UI["UI React 19 + shadcn/ui (Base UI)\n+ Motion LazyMotion + Firebase Web SDK"]
    end

    subgraph Repo["Monorepo Híbrido (orquestrado por ./dev | contratos via OpenAPI 3.1)"]
        subgraph Web["apps/web (Cloud Run Público | Node 26 LTS + Vite+)"]
            Start["TanStack Start + Nitro v3 SSR\n(src/start.ts CSP nonce + Proxy /api/$ + /api/health)"]
            ApiClient["@hey-api/openapi-ts (MIT)\n+ TanStack Query + ssr-query"]
            Start --- ApiClient
        end

        OpenAPI["contracts/openapi.json\n(Exportado via --export-openapi)"]

        subgraph Api["apps/api (Cloud Run Privado IAM | Go 1.27 + Chi + Huma v2)"]
            Main["cmd/api + internal/app/\nChi v5 + Huma v2 (OpenAPI 3.1):\n/api/auth/* | /api/lists/* | /api/tasks/*"]
            Features["internal/features/<feature>/\nhttp -> usecase -> domain (Puro)"]
            Main --- Features
        end

        Api -. "Huma OpenAPI 3.1" .-> OpenAPI
        OpenAPI -. "@hey-api/openapi-ts gera src/shared/api/gen/" .-> ApiClient
    end

    FB[("Firebase Auth\n(Emulator em Dev | Google em Prod)")]
    DB[("PostgreSQL 18\n(Docker em Dev | Neon aws-us-east-1)")]

    UI -->|"Login/OAuth popup (idToken curto)"| FB
    UI <-->|"Mesma origem: SSR e /api/* (Session Cookie HttpOnly)"| Start
    Start <-->|"Cloud Run IAM (OIDC) + Cookie + X-Client-IP + X-Request-Id"| Main
    Main <-->|"firebase-admin-go (SessionCookie / Verify 4s timeout)"| FB
    Features <-->|"pgx/v5 (CacheDescribe) + sqlc (Neon Pooled)"| DB
```

---

## 2. Stack Definida (Camada por Camada)

### 2.1 Linguagens e Runtimes
- **Backend (`apps/api`):** **Go 1.27** (`golang:1.27-trixie` / `bookworm` Debian glibc em dev, build e CI para suportar `go test -race`; binário estático `CGO_ENABLED=0` ~20 MB em **`gcr.io/distroless/static-debian12:nonroot`** em produção).
- **Frontend (`apps/web`):** **TypeScript** + **React 19 padrão** sobre **Node 26 LTS (`node:26-slim`, Active LTS até abr/2029)** + **pnpm v10+** + **Zod v4**.

### 2.2 Monorepo Híbrido e Orquestração
- Monorepo híbrido enxuto com `go.work` na raiz (`gopls`), `firebase.json` (`host: 0.0.0.0`), **1 aplicativo JS/TS** (`apps/web`), **1 módulo Go** (`apps/api`) e `contracts/openapi.json` ([ADR-001](./05-adrs/ADR-001-monorepo-hibrido-e-docker-first.md)).
- **`./dev` e `dev.ps1`** (zero dependências extras) unificam todo o fluxo diário (`./dev up`, `./dev verify`, `./dev test`, `./dev test:int`, `./dev sqlc`, `./dev openapi:gen`, `./dev db:migrate`, `./dev db:seed`, `./dev ui:add`, `./dev prod`), autodetectando host vs. Dev Container (`/.dockerenv`).

### 2.3 Comunicação Frontend ↔ Backend — OpenAPI 3.1 + `ApiProblemDetails` + Proxy Same-Origin
- **Fonte da verdade no backend:** **Go 1.27 + `go-chi/chi/v5` + `Huma v2` (`humachi`, MIT)** com `config.CreateHooks = nil` e `SchemasPath = ""` (sem `$schema`/`Link`), grupos autenticados via `huma.NewGroup(...)` + `grp.UseMiddleware(...)`, validação JSON Schema retornando **`422 Unprocessable Entity` (`VALIDATION_FAILED`)** com array `[]*huma.ErrorDetail`, e exportação determinística de **`contracts/openapi.json`** via CLI **`--export-openapi`** (100% offline, sem PostgreSQL nem Firebase).
- **Documentação interativa em dev:** **Scalar** (`config.DocsRenderer = huma.DocsRendererScalar`) em `/docs` **exclusivamente quando `APP_ENV == "development"`** (fora de `development`, zerar `DocsPath`, `OpenAPIPath` e `SchemasPath`).
- **Cliente fortemente tipado no frontend (MIT):** **`@hey-api/openapi-ts`** + `@hey-api/client-fetch` + plugin `@tanstack/react-query` gera `apps/web/src/shared/api/gen/` (fachada pública única em `src/shared/api/index.ts`). `shared/api/client.ts` configura `client.setConfig({ fetch: isomorphicFetch })` uma única vez (sem mutar headers globais no SSR), usa `appendResponseHeader('set-cookie', ...)` no servidor e normaliza erros `!res.ok` em **`ApiProblemError extends Error`** (convertendo o array `errors` do Huma para `fieldErrors: Record<string, string[]>`).
- **Erros padronizados (RFC 9457):** `ApiProblemDetails` implementa `huma.StatusError` + `huma.ContentTypeFilter` (`application/problem+json`) expondo **`code` (`ApiErrorCode` via `huma.SchemaProvider` em `#/components/schemas/ApiErrorCode`)** + `errors`. O enum `ApiErrorCode` trava em compilação `API_ERROR_MESSAGES: Record<ApiErrorCode, string>` em `error-messages.ts` (separado de `FirebaseAuthUiError` e `DemoLimitError`).
- **Proxy Same-Origin blindado (`/api/$`) no TanStack Start:** allowlist de headers de entrada (removendo `authorization`, **`x-serverless-authorization`**, `proxy-authorization`, `host`, `x-forwarded-*` e `x-client-ip`), allowlist `/api/*` (exceto `/api/health`), anti-traversal, anti-SSRF, `redirect: 'manual'`, `getSetCookie()`, strip `content-encoding`/`content-length`/hop-by-hop, `body`/`duplex: 'half'` apenas em métodos com payload > 0 (`204`/`304` via `new Response(null, ...)`), **Google Cloud Run IAM OIDC Token** (`CLOUD_RUN_IAM_AUTH=true`, single-flight cache até `exp - 5m`), IP **rightmost** de `X-Forwarded-For` enviado em **`X-Client-IP`**, CSRF fail-closed separando rotas JSON vs 0-byte, `Cache-Control: private, no-store` + `Vary: Cookie, Origin`, timeout `25s` e síntese `502`/`503`/`504` em `application/problem+json`.

#### Catálogo de Endpoints REST (`apps/api`)

| Grupo | Método e Rota | Acesso | Request / Query | Response (Huma / OpenAPI 3.1) |
| --- | --- | :---: | --- | --- |
| **Auth** | `POST /api/auth/session` | Público (`idToken` ≤ 5m) | `{ idToken, name? }` | `200` `{ id, name, email }` + `Set-Cookie` (`HttpOnly` 7d) \| `401` \| `403` \| `422` |
| **Auth** | `GET /api/auth/me` | Autenticado | — | `200` `{ id, name, email }` \| `401` |
| **Auth** | `POST /api/auth/sign-out` | Idempotente (Cookie opcional) | — (0 bytes) | `204` + revogação best-effort + limpeza do cookie (`Max-Age=-1`) |
| **Lists** | `GET /api/lists` | Autenticado | — | `200` `ListSummaryResponse[]` |
| **Lists** | `GET /api/lists/{listId}` | Autenticado | — | `200` `ListSummaryResponse` \| `404` |
| **Lists** | `POST /api/lists` | Autenticado | `{ title, color?, illustration? }` | `201` `ListResponse` \| `400` (`LIST_LIMIT_REACHED`) \| `422` |
| **Lists** | `PUT /api/lists/{listId}` | Autenticado | `{ title, color, illustration }` (todos editáveis) | `200` `ListResponse` \| `400` \| `404` \| `422` |
| **Lists** | `PUT /api/lists/reorder` | Autenticado | `{ orderedListIds }` (máx. 200) | `204` \| `400` \| `422` |
| **Lists** | `DELETE /api/lists/{listId}` | Autenticado | — (0 bytes) | `204` \| `404` |
| **Tasks** | `GET /api/lists/{listId}/tasks` | Autenticado | `?status=&priority=` (omitir quando vazios) | `200` `TaskResponse[]` \| `404` \| `422` |
| **Tasks** | `POST /api/lists/{listId}/tasks` | Autenticado | `{ title, description?, priority?, dueDate? }` | `201` `TaskResponse` \| `400` (`TASK_LIMIT_REACHED`) \| `404` \| `422` |
| **Tasks** | `PUT /api/tasks/{taskId}` | Autenticado | `{ title, description, priority, dueDate }` (aceita `null`, sem `omitempty`) | `200` `TaskResponse` \| `400` \| `404` \| `422` |
| **Tasks** | `POST /api/tasks/{taskId}/toggle` | Autenticado | — (0 bytes) | `200` `TaskResponse` \| `404` |
| **Tasks** | `PUT /api/lists/{listId}/tasks/reorder` | Autenticado | `{ orderedTaskIds }` (máx. 500) | `204` \| `400` \| `404` \| `422` |
| **Tasks** | `DELETE /api/tasks/{taskId}` | Autenticado | — (0 bytes) | `204` \| `404` |

*(Sondas operacionais: `GET /health` e `GET /health/ready` na API Go; `GET /api/health` próprio e leve no Web Nitro, fora do proxy `/api/$`.)*

### 2.4 Diagramas de Sequência Críticos

#### Fluxo 1 — Login (E-mail/Senha ou Google/GitHub) via Firebase Auth + Session Cookie `HttpOnly`

```mermaid
sequenceDiagram
    actor User as Navegador
    participant FB as Firebase Auth (ou Emulator)
    participant Web as apps/web (Proxy /api/$)
    participant API as apps/api (Go + firebase-admin-go)
    participant DB as PostgreSQL 18 (Neon)

    User->>FB: signInWithEmailAndPassword / signInWithPopup(Google/GitHub)
    FB-->>User: idToken curto (initializeAuth + inMemoryPersistence — zero IndexedDB)
    User->>Web: POST /api/auth/session { idToken, name? } (mesma origem)
    Web->>Web: Strip auth/x-serverless-auth + CSRF + IAM OIDC + X-Client-IP
    Web->>API: POST /api/auth/session
    API->>FB: VerifyIDToken (auth_time <= 5m) + SessionCookie(idToken, 7d)
    API->>DB: UPSERT users (preservando name via COALESCE/NULLIF)
    API-->>Web: 200 UserResponse + Set-Cookie: todolist_session (HttpOnly, SameSite=Lax)
    Web-->>User: Repassa 200 + Set-Cookie via getSetCookie() (cliente chama signOut local)
```

#### Fluxo 2 — Requisição SSR vs. Navegador

```mermaid
sequenceDiagram
    actor User as Navegador
    participant Web as apps/web (TanStack Start + Nitro v3)
    participant API as apps/api (Go 1.27 + Chi Privado)

    Note over User,API: Caminho A — Carga inicial SSR (src/start.ts CSP nonce + setupRouterSsrQueryIntegration)
    User->>Web: GET /lists/123 (Cookie todolist_session)
    Web->>API: isomorphicFetch -> GET /api/lists/123 (IAM OIDC + Cookie + X-Client-IP + X-Request-Id)
    API-->>Web: JSON tipado + X-Request-Id (401 -> redirect /sign-in; 5xx -> ErrorBoundary)
    Web-->>User: HTML SSR + Cache-Control: private, no-store + Vary: Cookie, Origin + CSP nonce

    Note over User,API: Caminho B — Interação no cliente (Mutation otimista)
    User->>Web: POST /api/tasks/123/toggle (mesma origem, Cookie automático, 0 bytes)
    Web->>Web: CSRF fail-closed (Origin + Sec-Fetch-Site + 0 bytes) + IAM OIDC + X-Client-IP
    Web->>API: Forward p/ API_INTERNAL_URL (Cookie + X-Client-IP + X-Request-Id)
    API-->>Web: 200 TaskResponse + X-Request-Id
    Web-->>User: Resposta limpa (sem content-encoding duplicado) + invalidação TanStack Query
```

### 2.5 Frontend — TanStack Start (`nitro/vite` v3) + Query + shadcn/ui (Base UI) + Motion
- **Runtime:** **React 19 padrão** + **Node 26 LTS (`node:26-slim`)** + **pnpm v10+** (`onlyBuiltDependencies`) + **TanStack Start (`nitro/vite` v3 standalone → `.output/server/index.mjs` sem `node_modules`, `NODE_OPTIONS=--max-old-space-size=384`, `HOST=0.0.0.0`, `PORT`, `GET /api/health`)**. Em dev Docker: `nitro({ devServer: { accessControl: false } })`, `server.host: true` e `server.allowedHosts: ['localhost', '127.0.0.1', 'web']`.
- **Middleware global (`src/start.ts`) e regra anti-`VITE_*`:** `src/start.ts` gera nonce CSP por requisição propagado para `src/router.tsx` (`ssr: { nonce }`) e aplica headers de segurança; `APP_ENV`, cookie `tz` e configuração pública do Firebase Web SDK são carregados via **`createServerFn` em `__root.tsx`** (`staleTime: Infinity`, `shouldReload: false`), nunca lendo `process.env` no loader isomórfico nem usando `VITE_*`.
- **TanStack Query + `@tanstack/react-router-ssr-query` + `@hey-api/openapi-ts`:** `QueryClient` por requisição no SSR, mesmas `*QueryKey()` no SSR e no `WorkspaceRepository`, cliente isomórfico sem race condition (`appendResponseHeader`), interceptador `401` com redirect seguro (`^\/[^/]`).
- **shadcn/ui (Base UI — `@base-ui/react`) + Tailwind CSS v4 + Motion core MIT:** `--base base` (regra `no-radix-ui`), toast nativo `@base-ui/react/toast`, triggers via `render={<Button ... />}`, `<Link className={buttonVariants(...)}>`, tema híbrido anti-FOUC, `dueDate` timezone-safe determinístico (cookie `tz`), direção visual *CSS Awards* + **15 SVGs 2D autorais já na v1** + `<LazyMotion features={domMax}>` (sem `strict`, + `no-restricted-imports`) + `ListCoverTransition` (`createPortal` em fullscreen) + `Motion Reorder` sob `<MotionConfig reducedMotion="user">`.

### 2.6 Backend — Go 1.27 + Chi v5 + Huma v2 + `pgx`/`sqlc`/`goose` + `log/slog`
- **HTTP & OpenAPI:** `go-chi/chi/v5` + `Huma v2` (`humachi`, `huma.NewGroup`, `MaxBodyBytes`, `422` RFC 9457, `PUT` sem `omitempty`) + `--export-openapi` + `http.Server` com timeouts escalonados (`WriteTimeout: 30s`) + **`go-chi/httprate`** (`auth` por IP em `/api/auth/session`, `api` por `UserID` pós-auth) + `signal.NotifyContext` / `srv.Shutdown(8s)` + `pool.Close()` (`SIGTERM`). Sem `chi/middleware.Timeout` nem `chi/middleware.RealIP`.
- **Autenticação:** `firebase.google.com/go/v4/auth` (`&firebase.Config{ProjectID}`, nunca `WithoutAuthentication()`) atrás da interface `SessionVerifier` (`auth_time <= 5m`, `VerifySessionCookieAndCheckRevoked` com timeout `4s` separando `401` de `503`); **Firebase Auth Emulator** em dev/testes/CI e **ADC** (`roles/firebaseauth.admin`) no Cloud Run.
- **Persistência:** `pgx/v5` (`pgxpool` com `QueryExecModeCacheDescribe` sobre Neon `DATABASE_URL` pooled) + `sqlc` (subconsulta com dois `unnest` de 1 argumento) + `goose/v3` (`lock.NewPostgresSessionLocker()` + `goose.NewProvider` + `//go:embed`, `--migrate` sobre Neon `DATABASE_DIRECT_URL` em **Cloud Run Job**), `db.WithTx` (`lock_timeout=5s`, `statement_timeout=15s`, rollback via `context.WithoutCancel`).
- **Observabilidade:** `log/slog` JSON com `ReplaceAttr` mapeado para Google Cloud Logging (`LevelWarn -> "WARNING"`, `severity`, `message`, `timestamp`, `sourceLocation`, `X-Cloud-Trace-Context`) + redação testada + `X-Request-Id`.

### 2.7 Qualidade — Backend (Go) e Frontend (Vite+)
- **Backend (`apps/api`):** **`golangci-lint` v2** (`version: "2"`, `formatters.enable: [gofmt, goimports]`, `errcheck`, `govet`, `staticcheck`, `gosec`, `errorlint`, `funlen`, **`depguard`** com `domain-is-pure` em `list-mode: strict` e 3 regras `deny` em `lax`), sincronia `sqlc` (`sqlc generate && git diff --exit-code`) e **`go test -race ./...`** (≥ 95% no `domain/` + integração em `postgres-test` `tmpfs` + Firebase Auth Emulator).
- **Frontend (`apps/web`):** **Vite+ (`pnpm exec vp check` MIT)**, Vitest Projects (`unit` Node + `ui` **`jsdom`** com `vitest.setup.ts` polyfills para `@base-ui/react`), **`dependency-cruiser`** e `lint.overrides` (`max-lines` 150 / `max-lines-per-function` 80 `.tsx` / 40 `.ts` em `routes/`, `features/`, `shared/lib/`, `shared/api/client.ts`; isenção de `max-lines` E `max-lines-per-function` em `shared/components/ui/**` e `shared/illustrations/**`; ignore em `lint` e `fmt` para `src/shared/api/gen/**` e `src/routeTree.gen.ts`).

---

## 3. Arquitetura de Código: Clean Vertical Slices + Feature-Based

### 3.1 Estrutura de Pastas do Backend (`apps/api`)

**1 módulo Go (`go.mod`) organizado em Clean Vertical Slices**, mantendo `domain/` + `domainid/` 100% puros e fronteiras travadas pelo `depguard`:

```text
apps/api/
├── go.mod / go.sum                      # Go 1.27
├── .golangci.yaml                       # golangci-lint v2 (version: "2", formatters, depguard strict/lax, gosec, errorlint)
├── sqlc.yaml                            # Overrides uuid.UUID/time.Time/*string -> internal/platform/db/sqlcgen/
├── .air.toml                            # Hot reload Docker (tmp_dir="/tmp/air", poll=true, send_interrupt=true)
├── cmd/
│   └── api/
│       └── main.go                      # Dispatch CLI (--migrate | --export-openapi | --seed | --healthcheck) + HTTP server + SIGTERM (8s)
├── db/
│   ├── migrations/                      # DDL SQL puro Goose (-- +goose Up / -- +goose Down, embutido via //go:embed)
│   └── queries/                         # Queries SQL tipadas do sqlc (users.sql, lists.sql, tasks.sql)
├── internal/
│   ├── app/                             # Composition Root: DI explícita, Chi + Huma v2 (huma.NewGroup), SeedRunner
│   ├── features/
│   │   ├── auth/
│   │   │   ├── usecase/                 # create_session (auth_time <= 5m, email_verified), get_me, sign_out (idempotente)
│   │   │   └── http/                    # routes.go (/api/auth/{session,me,sign-out}, SetCookie []*http.Cookie)
│   │   ├── lists/
│   │   │   ├── domain/                  # list.go (TodoList pura, ListColor, ListIllustration 15 SVGs) + *_test.go
│   │   │   ├── usecase/                 # create (teto 200 + lock), list_summary, get_by_id, update (PUT), reorder (2x unnest), delete
│   │   │   └── http/                    # routes.go (operações Huma + DTOs + mapeamento domainerr.Error -> ApiProblemDetails)
│   │   └── tasks/
│   │       ├── domain/                  # task.go (TodoTask pura, TodoTaskStatus, TodoTaskPriority, CivilDate) + *_test.go
│   │       ├── usecase/                 # create (teto 500 + lock), list_by_list, update (PUT), toggle, reorder (2x unnest), delete
│   │       └── http/                    # routes.go (operações Huma + DTOs sem omitempty no PUT)
│   └── platform/                        # 100% agnóstico de features (travado pelo depguard)
│       ├── config/                      # Env parsing fail-fast (bloqueia Emulator em production; isolado dos ramos CLI)
│       ├── domainerr/                   # Error, Code (puro — zero dependências externas)
│       ├── domainid/                    # ListID, TaskID (uuid.NewV7()), UserID (puro — evita import cruzado entre features)
│       ├── db/                          # pgxpool (CacheDescribe), sqlcgen/, migrate.go (NewProvider + PostgresSessionLocker), tx.go (WithTx + WithoutCancel)
│       ├── auth/                        # SessionVerifier interface + Firebase Admin SDK (4s timeout, ProjectID) + Huma auth middleware
│       ├── httpapi/                     # ApiProblemDetails (StatusError + ContentTypeFilter), ApiErrorCode (SchemaProvider), RequestID, ClientIP, httprate
│       └── observability/               # log/slog JSON (ReplaceAttr Cloud Logging) + redação
└── tests/
    └── integration/                     # httptest + postgres-test (postgres:18-alpine tmpfs) + Firebase Auth Emulator + Reorder concorrente (-race)
```

### 3.2 Estrutura Feature-Based do Frontend (`apps/web`)

```text
apps/web/
├── package.json                   # vite-plus pinado (pnpm exec vp), onlyBuiltDependencies, @hey-api/openapi-ts, firebase, @tanstack/react-router-ssr-query, @base-ui/react, motion
├── vite.config.ts                 # defineConfig("vite-plus"), lint.overrides + ignorePatterns (lint & fmt), TanStack Start, nitro/vite v3, Tailwind v4, Vitest Projects (unit + ui jsdom)
├── vitest.setup.ts                # Polyfills jsdom p/ @base-ui/react (Element.prototype.getAnimations, ResizeObserver, matchMedia)
├── openapi-ts.config.ts           # Gera src/shared/api/gen/ a partir de ../../contracts/openapi.json
├── .dependency-cruiser.cjs        # no-cross-feature-imports, routes-only-import-feature-public-api, shared-is-feature-agnostic, features-consume-api-via-public-facade, no-radix-ui
└── src/
    ├── start.ts                   # createStart + requestMiddleware (nonce CSP por request, headers globais, redirect 308 URL legada)
    ├── router.tsx                 # QueryClient por request + setupRouterSsrQueryIntegration + ssr: { nonce }
    ├── routes/                    # Rotas finas (__root.tsx com getRuntimeConfigServerFn, /, /sign-in, /sign-up, /lists, /lists/$listId, /api/health, /robots.txt, proxy /api/$)
    ├── features/
    │   ├── home/                  # HomeHeader ("Entrar" -> /lists), HomeHero, HomeFooter + index.ts
    │   ├── demo/                  # DemoAppFrame (<ClientOnly>, overlay fora do scroll), localStorageWorkspaceRepository (try/catch + fallback memória, z.uuid(), TTL 7d, 5/20, DemoLimitError) + index.ts
    │   ├── auth/                  # AuthPage (Tabs por pathname, pré-load Firebase no mount), forms <Field> + Zod v4, OAuth popup síncrono, AuthArtwork + index.ts
    │   ├── lists/                 # ListsWorkspace, ListCard (altura fixa + hover SVG), pickers (6 cores / 15 SVGs), Motion Reorder + index.ts
    │   └── tasks/                 # TasksWorkspace, TaskItem (pílulas semânticas + dueDate determinístico cookie tz), filtros, Motion Reorder, Sheet + index.ts
    └── shared/
        ├── api/                   # gen/ (ignorado em lint/fmt) + client.ts (isomorphicFetch + appendResponseHeader + ApiProblemError + 401 redirect) + index.ts
        ├── components/            # ui/ (Base UI, isento de max-lines/max-lines-per-function, sem sidebar.tsx) + layout/ (AppShellHeader, ListCoverTransition com createPortal, ThemeToggle)
        ├── illustrations/         # 15 ilustrações 2D SVG autorais já na v1 (isento de max-lines/max-lines-per-function) + index.ts
        ├── lib/                   # firebase-client.ts (initializeAuth + inMemoryPersistence + browserPopupRedirectResolver), workspace-repository.ts, same-origin-proxy.ts, security-headers.ts (CSP), error-messages.ts, cn.ts
        └── styles/                # Tailwind CSS v4 + paleta vibrante CSS Awards + @custom-variant dark
```

---

## 4. Estrutura Definida do Monorepo Híbrido

```text
todolist/
├── AGENTS.md                        # Regras e contexto rápido para agentes de IA
├── README.md                        # Entrada principal do projeto
├── go.work                          # Workspace Go 1.27 (use ./apps/api) para gopls no Zed/VS Code (GOWORK=off em prod)
├── firebase.json                    # Config do Firebase Auth Emulator (host: 0.0.0.0, port: 9099, ui.enabled: false)
├── .env.example                     # Matriz completa de variáveis (dev, test, prod)
├── .devcontainer/
│   ├── devcontainer.json            # Zed (OSS) e VS Code (gopls + TS/Oxlint, golang.go MIT)
│   └── compose.devcontainer.yaml    # Override leve com serviço workspace (sem tmpfs para o parser do Zed)
├── docker/
│   ├── dev.Dockerfile               # Multi-target único glibc (node-base, go-base, web-dev, api-dev, firebase-emulator, workspace — UID/GID 1000)
│   ├── api.Dockerfile               # Multi-stage prod apps/api (golang:1.27-trixie/bookworm -> gcr.io/distroless/static-debian12:nonroot ~20 MB, --healthcheck, --migrate)
│   └── web.Dockerfile               # Multi-stage prod apps/web (node:26-slim -> .output/ sem node_modules, node -e fetch healthcheck validando r.ok)
├── compose.yaml                     # Top-level name: todolist; postgres:18-alpine (/var/lib/postgresql), firebase-auth, api, web, cli + --profile prod
├── compose.test.yaml                # Override de testes: postgres-test (postgres:18-alpine, tmpfs /var/lib/postgresql) + cli-test
├── dev                              # Wrapper POSIX sh (autodetecta host vs. Dev Container)
├── dev.ps1                          # Wrapper PowerShell equivalente para Windows
├── contracts/
│   └── openapi.json                 # Contrato OpenAPI 3.1 exportado pela API (--export-openapi)
├── docs/                            # Documentação completa, ADRs (001–018), glossário, error-codes e go-para-devs-ts
└── apps/
    ├── api/                         # Backend Go 1.27 + Chi v5 + Huma v2 (Clean Vertical Slices)
    └── web/                         # Frontend TanStack Start (Node 26 LTS + Vite+ + Base UI + Motion)
```
