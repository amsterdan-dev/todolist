# 03 — Arquitetura e Stack Tecnológica

Este documento registra todas as tecnologias definidas para o projeto (**Go 1.27 + Chi v5 + Huma v2** no backend, **TanStack Start / Node 26 LTS** no frontend, **Firebase Auth**, **PostgreSQL 18 / Neon** e **Google Cloud Run**), a arquitetura de **Clean Architecture + Feature-Based + DDD Irrestritos** em ambas as pontas, o contrato **OpenAPI 3.1**, o catálogo de endpoints REST, os diagramas de fluxo críticos e a estrutura canônica do monorepo híbrido.

---

## 1. Visão Macro da Arquitetura

```mermaid
flowchart LR
    subgraph Client["Navegador (Cliente)"]
        UI["UI React 19 + shadcn/ui (Base UI)\n+ Motion LazyMotion + ACL Firebase Web SDK (features/auth/infra)"]
    end

    subgraph Repo["Monorepo Híbrido (orquestrado por ./dev | contratos via OpenAPI 3.1)"]
        subgraph Web["apps/web (Cloud Run Público | Node 26 LTS + Vite+)"]
            Start["src/start.ts + src/shared/server/\n(CSP nonce + Proxy /api/$ + /api/health)"]
            WebApp["src/app/ + features/*/{ui,application,domain,infra}\n(Portas segregadas + ACL @hey-api/openapi-ts)"]
            Start --- WebApp
        end

        OpenAPI["contracts/openapi.json\n(Exportado via --export-openapi)"]

        subgraph Api["apps/api (Cloud Run Privado IAM | Go 1.27 + Chi + Huma v2)"]
            Main["cmd/api + internal/app/ (Composition Root)\nChi v5 + Huma v2 (/api/auth/* | /api/lists/* | /api/tasks/*)"]
            Features["internal/features/<feature>/\ninfra/http -> usecase (Puro) -> domain (Puro)\ninfra/postgres (sqlcgen isolado) & infra/firebase (ACL)"]
            Main --- Features
        end

        Api -. "Huma OpenAPI 3.1" .-> OpenAPI
        OpenAPI -. "@hey-api/openapi-ts (somente em infra/ e src/app/)" .-> WebApp
    end

    FB[("Firebase Auth\n(Emulator em Dev | Google em Prod)")]
    DB[("PostgreSQL 18\n(Docker em Dev | Neon aws-us-east-1)")]

    UI -->|"Login/OAuth popup (idToken curto)"| FB
    UI <-->|"Mesma origem: SSR e /api/* (Session Cookie HttpOnly)"| Start
    Start <-->|"Cloud Run IAM (OIDC) + Cookie + X-Client-IP + X-Request-Id"| Main
    Features <-->|"ACL auth/infra/firebase (6s timeout)"| FB
    Features <-->|"infra/postgres: pgx/v5 (CacheDescribe) + sqlc isolado"| DB
```

---

## 2. Stack Definida (Camada por Camada)

### 2.1 Linguagens e Runtimes
- **Backend (`apps/api`):** **Go 1.27** (`golang:1.27-trixie` / `bookworm` Debian glibc em dev, build e CI para suportar `go test -race`; binário estático `CGO_ENABLED=0` ~20 MB em **`gcr.io/distroless/static-debian12:nonroot`** em produção).
- **Frontend (`apps/web`):** **TypeScript** + **React 19 padrão** sobre **Node 26 LTS (`node:26-slim`, Active LTS até abr/2029)** + **pnpm v10+** + **Zod v4**.

### 2.2 Monorepo Híbrido e Orquestração
- Monorepo híbrido enxuto com `go.work` na raiz (`gopls`, com `GOWORK=off` em prod, testes e `gremlins`), `firebase.json` (`host: 0.0.0.0`), **1 aplicativo JS/TS** (`apps/web`), **1 módulo Go** (`apps/api`) e `contracts/openapi.json` ([ADR-001](./05-adrs/ADR-001-monorepo-hibrido-e-docker-first.md)).
- **`./dev` e `dev.ps1`** (zero dependências extras) unificam todo o fluxo diário (`up`, `verify`, `test`, `test:cov`, `test:api`, `test:web`, `test:int`, `test:ssr`, `test:fuzz`, `test:mutate`, `test:mutate:full`, `sqlc`, `openapi:gen`, `db:migrate`, `db:seed`, `ui:add`, `prod`), autodetectando host vs. Dev Container (`/.dockerenv`).

### 2.3 Comunicação Frontend ↔ Backend — OpenAPI 3.1 + `ApiProblemDetails` + ACLs + Proxy Same-Origin
- **Fonte da verdade no backend:** **Go 1.27 + `go-chi/chi/v5` + `Huma v2` (`humachi`, MIT)** em `internal/features/*/infra/http/` (interfaces consumidoras mínimas de 1 método sobre os DTOs de `usecase/`), `config.CreateHooks = nil` e `SchemasPath = ""`, `huma.NewGroup(...)`, validação JSON Schema retornando **`422 Unprocessable Entity` (`VALIDATION_FAILED`)** com `[]*huma.ErrorDetail`, `*httpapi.CivilDateDTO` nullable no `PUT` (mantendo `tasksdomain.CivilDate` puro), e exportação de **`contracts/openapi.json`** via `--export-openapi` (100% offline).
- **Documentação interativa em dev:** **Scalar** (`DocsRendererScalar`) em `/docs` **apenas quando `APP_ENV == "development"`** (fora de `development`, zerar `DocsPath`, `OpenAPIPath` e `SchemasPath`).
- **Cliente fortemente tipado atrás de ACLs no frontend (MIT):** **`@hey-api/openapi-ts`** + `@hey-api/client-fetch` gera `apps/web/src/shared/api/gen/` exposto por `src/shared/api/index.ts`, **consumido exclusivamente por `src/features/*/infra/` e `src/app/`**. `src/shared/api/client.ts` é **100% stateless** (`isomorphicFetch` + `appendResponseHeader('set-cookie', ...)` + `ApiProblemError`), enquanto a política `401` vive em `src/app/session-expiration.ts`.
- **Erros padronizados (RFC 9457):** `domainerr.Error{Code, Kind, Message}` (sem HTTP status) é mapeado de forma exaustiva em `internal/platform/httpapi.MapDomainError` para `ApiProblemDetails` (`huma.StatusError` + `huma.ContentTypeFilter`, `application/problem+json`). `internal/app/error_catalog.go` compõe `ApiErrorCode` fechado (`#/components/schemas/ApiErrorCode`) e `apps/web/src/app/error-catalog.ts` trava todas as traduções pt-BR com `satisfies Record<ApiErrorCode, string>`.
- **Proxy Same-Origin blindado (`src/shared/server/` → `/api/$`):** fast-fail `401` quando sem cookie (fora de `session`/`sign-out`), allowlist de métodos (`GET`/`POST`/`PUT`/`DELETE` → `405`), teto rígido **`64 KiB`** (`413 PAYLOAD_TOO_LARGE`), canonicalização pré-decode anti-SSRF/traversal, allowlist de request headers (removendo `authorization`, **`x-serverless-authorization`**, `proxy-authorization`, `host`, `x-forwarded-*`, `x-client-ip`) e **allowlist estrita de response headers** (`content-type`, `x-request-id`, `retry-after`, `set-cookie`), **Google Cloud Run IAM OIDC Token** (`cloud-run-iam.ts`, `3s` timeout + single-flight `exp - 5m`), último segmento estrito de `X-Forwarded-For` em **`X-Client-IP`** (`client-ip.ts`), CSRF fail-closed (`csrf-guard.ts` + `createCsrfMiddleware` em `src/start.ts`), `Cache-Control: private, no-store` + `Vary: Cookie` em **TODO** HTML SSR e `/_serverFn/*`, CSP escopado por rota, timeout `25s` e síntese `502`/`503`/`504`.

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
    participant Web as apps/web (shared/server Proxy /api/$)
    participant API as apps/api (auth/infra/http -> authuc -> auth/infra/firebase)
    participant DB as PostgreSQL 18 (Neon)

    User->>FB: signInWithEmailAndPassword / signInWithPopup (ACL features/auth/infra)
    FB-->>User: idToken curto (initializeAuth + inMemoryPersistence — zero IndexedDB)
    User->>Web: POST /api/auth/session { idToken, name? } (mesma origem)
    Web->>Web: Strip auth/x-serverless-auth + CSRF + IAM OIDC + X-Client-IP
    Web->>API: POST /api/auth/session
    API->>FB: IdentityGateway.VerifyIDToken (VerifyIDTokenAndCheckRevoked) -> ValidateForSession (<= 5m) -> SessionCookie(7d)
    API->>DB: authpg.Upsert users (preservando name via COALESCE/NULLIF)
    API-->>Web: 200 UserResponse + Set-Cookie: todolist_session (HttpOnly, SameSite=Lax)
    Web-->>User: Repassa 200 + Set-Cookie via getSetCookie() (cliente chama signOut local)
```

#### Fluxo 2 — Requisição SSR vs. Navegador

```mermaid
sequenceDiagram
    actor User as Navegador
    participant Web as apps/web (TanStack Start + Nitro v3)
    participant API as apps/api (Go 1.27 + Chi Privado)

    Note over User,API: Caminho A — Carga inicial SSR (src/start.ts CSP nonce + createCsrfMiddleware + queries.retry=0)
    User->>Web: GET /lists/123 (Cookie todolist_session — se ausente, redirect local p/ /sign-in sem chamar API)
    Web->>API: HttpListRepository -> isomorphicFetch (25s timeout + IAM OIDC + Cookie + X-Client-IP + X-Request-Id)
    API-->>Web: JSON tipado + X-Request-Id (401 -> redirect /sign-in; 503 -> errorComponent sem deslogar)
    Web-->>User: HTML SSR + Cache-Control: private, no-store + Vary: Cookie + CSP nonce (todo HTML SSR!)

    Note over User,API: Caminho B — Interação no cliente (Mutation otimista sobre TaskRepository)
    User->>Web: POST /api/tasks/123/toggle (mesma origem, Cookie automático, 0 bytes)
    Web->>Web: CSRF fail-closed (Origin + Sec-Fetch-Site + 0 bytes) + IAM OIDC + X-Client-IP
    Web->>API: Forward p/ API_INTERNAL_URL (Cookie + X-Client-IP + X-Request-Id)
    API-->>Web: 200 TaskResponse + X-Request-Id
    Web-->>User: Resposta limpa (sem content-encoding duplicado) + invalidação TanStack Query
```

### 2.5 Qualidade, Guardiões e Mutation Testing Multi-Camada
- **Backend (`apps/api`):** **`golangci-lint` v2** (**15+ regras `depguard`** nunca desligadas em `*_test.go`/`sqlcgen/`, `exhaustive`, `nilerr`, `bodyclose`, `noctx`, `gosec`, `errorlint`, `formatters`), **`internal/app/architecture_test.go`** (4 fitness functions), `sqlc` sync em `apps/api/internal/features/`, **`apps/api/scripts/check-coverage.sh`** (≥95% `shared`/`domain`/`usecase`, ≥85% adapters/platform), **`go test -fuzz`** (`scripts/run-fuzz.sh`), **`go-gremlins/gremlins@v0.10.0`** (90/85/80%, `GOWORK=off`, `--schemata`) e integração `//go:build integration -p 1` com `postgres:18-alpine` (`tmpfs`) + Emulator.
- **Frontend (`apps/web`):** **Vite+ (`pnpm exec vp check` MIT)** com `no-restricted-globals`/`no-restricted-syntax` em camadas puras, **20 regras `dependency-cruiser`**, **3 Projetos Vitest** (`unit` Node, `ui` `jsdom` com polyfills Base UI + `vitest-axe`, `ssr` Nitro standalone), `@vitest/coverage-v8` por glob (`perFile: true`: 95/90/80%) e **`StrykerJS v10.x`** (`vitest.stryker.config.ts` isolado + `scripts/check-mutation-thresholds.mjs` em 5 tiers: 90/85/75%).

---

## 3. Arquitetura de Código: Clean Architecture + Feature-Based + DDD Irrestritos

### 3.1 Estrutura Canônica do Backend (`apps/api` — 4 Anéis + 3 Bounded Contexts)

```text
apps/api/
├── go.mod / go.sum                      # Go 1.27 (módulo único; go.work na raiz p/ gopls; GOWORK=off em prod/testes/gremlins)
├── .golangci.yaml                       # golangci-lint v2 (version: "2", 15+ regras depguard strict/lax)
├── .gremlins.yaml                       # Gremlins v0.10.0 multi-camada (Apache-2.0, schemata: true)
├── sqlc.yaml                            # 3 blocos isolados: auth.sql, lists.sql, tasks.sql
├── .air.toml                            # Hot reload Docker (tmp_dir="/tmp/air", poll=true)
├── scripts/
│   ├── check-coverage.sh                # Gate de cobertura por pacote em 1 passada (filtra sqlcgen/ e sdk_adapter.go)
│   ├── run-fuzz.sh                      # Descobre e executa cada alvo Fuzz* individualmente
│   └── run-gremlins-diff.sh             # Pré-filtro seguro de diff Go para PRs (evita erro "nothing judged")
├── cmd/api/main.go                      # CLI (--migrate | --export-openapi | --seed | --healthcheck) + HTTP server + SIGTERM (8s)
├── db/
│   ├── migrations/                      # DDL puro Goose (//go:embed em platform/db)
│   └── queries/
│       ├── auth.sql                     # SOMENTE tabela users -> features/auth/infra/postgres/sqlcgen
│       ├── lists.sql                    # SOMENTE tabela lists -> features/lists/infra/postgres/sqlcgen
│       └── tasks.sql                    # SOMENTE tabela tasks -> features/tasks/infra/postgres/sqlcgen
├── internal/
│   ├── shared/                          # [RING 1/2 — SHARED KERNEL PURO]
│   │   ├── domainid/                    # package domainid  — UserID, ListID, TaskID (structs imutáveis; único no núcleo com google/uuid)
│   │   ├── domainerr/                   # package domainerr — Error{Code, Kind, Message} (zero HTTP status), BaseErrorCodes()
│   │   ├── clock/                       # package clock     — Clock interface { Now() time.Time } + System + Fixed + Func (UTC)
│   │   ├── tx/                          # package tx        — Transactor interface { WithinTx(ctx, func(ctx) error) error }
│   │   └── authctx/                     # package authctx   — WithUserID / UserID / MustUserID (APENAS infra/http e platform/httpapi)
│   ├── features/                        # [BOUNDED CONTEXTS ISOLADOS — ZERO IMPORTS ENTRE FEATURES]
│   │   ├── auth/
│   │   │   ├── domain/                  # package authdomain   — [RING 1] User (New/Rehydrate/SyncProfile), Email, DisplayName, AuthProvider, VerifiedIdentity, SessionPolicy, UserRepository
│   │   │   ├── usecase/                 # package authuc       — [RING 2] IdentityGateway port + CreateSession, GetCurrentUser, SignOut, AuthenticateSession + DTOs
│   │   │   └── infra/                   # [RING 3]
│   │   │       ├── firebase/            # package authfirebase — ACL Firebase Admin SDK (identity_gateway.go, error_mapper.go, sdk_adapter.go ~20 linhas)
│   │   │       ├── postgres/            # package authpg       — UserRepository + sqlcgen/
│   │   │       └── http/                # package authhttp     — Rotas Huma (/api/auth/*) + RequireSessionMiddleware + interfaces 1-método
│   │   ├── lists/
│   │   │   ├── domain/                  # package listsdomain  — [RING 1] TodoList (New/Rehydrate), Title, Color (6), Illustration (15), Position, EnsureWithinLimit (200), BuildReorderPlan, ListRepository
│   │   │   ├── usecase/                 # package listsuc      — [RING 2] TaskCountsReader port + ListSummary + 7 UseCases (incl. CheckListOwnership) + DTOs
│   │   │   └── infra/                   # [RING 3]
│   │   │       ├── postgres/            # package listspg      — ListRepository (db.RequireTx + lock + 2x unnest) + sqlcgen/
│   │   │       └── http/                # package listshttp    — Rotas Huma (/api/lists/*) + interfaces 1-método (NUNCA importa listsdomain/listspg)
│   │   └── tasks/
│   │       ├── domain/                  # package tasksdomain  — [RING 1] TodoTask (New/Rehydrate), Title, Description, Status, Priority, CivilDate (puro stdlib), Position, EnsureWithinLimit (500), BuildReorderPlan, TaskRepository
│   │       ├── usecase/                 # package tasksuc      — [RING 2] ListOwnershipChecker port + 6 UseCases + DTOs
│   │       └── infra/                   # [RING 3]
│   │           ├── postgres/            # package taskspg      — TaskRepository (db.RequireTx + lock + 2x unnest + FK 23503) + TaskCountsQuery + sqlcgen/
│   │           └── http/                # package taskshttp    — Rotas Huma (/api/lists/{listId}/tasks, /api/tasks/*) + *httpapi.CivilDateDTO + interfaces 1-método
│   ├── platform/                        # [RING 3/4 — INFRAESTRUTURA AGNÓSTICA DE FEATURES E SEM FIREBASE SDK]
│   │   ├── config/                      # Env parsing fail-fast (bloqueia Emulator em production; isolado dos ramos CLI)
│   │   ├── db/                          # pgxpool (CacheDescribe), PostgresTransactor, DBTX/ConnFromContext/RequireTx, goose NewProvider + PostgresSessionLocker, IsForeignKeyViolation
│   │   ├── httpapi/                     # ApiProblemDetails, ApiErrorCode, MapDomainError (exhaustive), CivilDateDTO, RequestID, ClientIP, httprate (authctx.UserID)
│   │   └── observability/               # log/slog JSON Cloud Logging (LevelWarn -> "WARNING") + redação testada + FuzzLogRedactor
│   └── app/                             # [RING 4 — COMPOSITION ROOT ÚNICO]
│       ├── app.go                       # Wiring explícito (repositórios, ACLs, UseCases, Chi + Huma groups, Scalar só em dev)
│       ├── wiring_adapters.go           # taskCountsAdapter (taskspg -> listsuc.TaskCountsReader; zeroTaskCountsReader na 2.2) + asserções em compilação
│       ├── error_catalog.go             # Agrega shared/domainerr + authdomain + listsdomain + tasksdomain + httpapi.EdgeErrorCodes -> ApiErrorCode fechado
│       ├── seed.go                      # SeedRunner (--seed, bloqueado em prod/sem Emulator) orquestrando authfirebase + listsuc + tasksuc
│       └── architecture_test.go         # 4 fitness functions: depguard, gremlins, autonomia SQL por tabela, exaustividade ApiErrorCode
└── tests/integration/                   # //go:build integration — httptest + postgres:18-alpine (tmpfs) + Firebase Auth Emulator (-p 1)
```

**Regra da Dependência (Sentido Único):** Anel 1 (`shared/`, `features/*/domain/`) → nada externo (exceto `google/uuid` só em `shared/domainid`); Anel 2 (`features/*/usecase/`) → próprio `domain/` + `shared/{domainid,domainerr,clock,tx}`; Anel 3 (`infra/{http,postgres,firebase}`, `platform/*`) → adapta portas para detalhes técnicos sem cruzar features nem camadas irmãs; Anel 4 (`internal/app/`, `cmd/api/`) → Composition Root único.

---

### 3.2 Estrutura Canônica do Frontend (`apps/web` — Clean Arch + Feature-Based + DDD Funcional)

```text
apps/web/
├── package.json                         # vite-plus pinado, vitest + @vitest/coverage-v8 alinhados, @stryker-mutator/*, vitest-axe, @hey-api/openapi-ts, firebase, @base-ui/react, motion
├── vite.config.ts                       # defineConfig("vite-plus"), !process.env.VITEST p/ tanstackStart()/nitro(), lint.overrides (DDD + 150 linhas), 3 projetos Vitest (unit/ui/ssr) + v8 thresholds
├── vitest.setup.ts                      # jest-dom/matchers sobre vite-plus/test, afterEach(cleanup), polyfills Base UI + Motion (getAnimations, ResizeObserver, matchMedia, PointerEvent, pointerCapture, scrollIntoView)
├── vitest.stryker.config.ts             # Config isolada para StrykerJS (sem tanstackStart()/nitro()/ssr; alias vite-plus/test -> vitest)
├── stryker.config.mjs                   # StrykerJS v10.x (typescript checker, incrementalFile: reports/stryker-incremental.json fora de .stryker-tmp/)
├── openapi-ts.config.ts                 # Gera src/shared/api/gen/ a partir de ../../contracts/openapi.json
├── .dependency-cruiser.cjs              # 20 regras pnpm-safe travando Clean Arch + Feature-Based + DDD
├── scripts/
│   └── check-mutation-thresholds.mjs    # Valida os 5 tiers granulares sobre reports/mutation/mutation.json
├── tests/ssr/                           # Projeto Vitest ssr (*.ssr.spec.ts contra .output/server/index.mjs real)
└── src/
    ├── start.ts                         # [RING 4] createStart + requestMiddleware (nonce CSP, headers, redirect 308)
    ├── router.tsx                       # [RING 4] QueryClient por request + setupRouterSsrQueryIntegration + ssr.nonce + 401 handler
    ├── routeTree.gen.ts                 # Gerado (ignorado em lint/fmt/stryker)
    ├── test/
    │   ├── render-with-providers.tsx    # Helper de teste UI (bloqueado de produção por no-test-code-in-production)
    │   └── vitest.d.ts                  # Augment TestingLibraryMatchers + AxeMatchers em 'vitest' e 'vite-plus/test'
    ├── app/                             # [RING 4 — COMPOSITION ROOT ÚNICO]
    │   ├── container.ts                 # Instancia HttpListRepository, HttpTaskRepository, FirebaseAuthGateway para RouterContext/SSR
    │   ├── session-expiration.ts        # Política central 401 UNAUTHORIZED (queryClient.clear + toast + parseSafeRedirectPath)
    │   ├── error-catalog.ts             # Agrega common + auth + lists + tasks messages com `satisfies Record<ApiErrorCode, string>`
    │   ├── providers/app-providers.tsx  # MotionConfig + LazyMotion(domMax sem strict) + ToastProvider + Repository/Gateway Providers
    │   ├── layout/authenticated-shell.tsx # Compõe AppShellHeader + useSignOut
    │   └── demo/                        # Composição da Demo na Home (ZERO cross-feature imports em src/features/**)
    │       ├── demo-workspace-store.ts  # Engine funcional (Zod v4 z.uuid(), TTL 7d, 5/20, cascade, ListSummary sobre DemoStoragePort+Clock+IdGenerator)
    │       ├── demo-list-repository.ts  # Implementa ListRepository (features/lists) sobre DemoWorkspaceStore
    │       ├── demo-task-repository.ts  # Implementa TaskRepository (features/tasks) sobre DemoWorkspaceStore
    │       └── composed-demo-app.tsx    # <ClientOnly> + QueryClient isolado + Providers Demo + DemoAppFrame (slots lists/tasks/overlay)
    ├── routes/                          # [RING 4 — Rotas finas: __root.tsx, /, /sign-in, /sign-up, _authenticated{,/lists,/lists.$listId}, robots.txt, api/{health,$}]
    ├── features/                        # [BOUNDED CONTEXTS ISOLADOS — ZERO CROSS-FEATURE IMPORTS & ZERO ROUTER]
    │   ├── lists/{domain,application,infra,ui,index.ts}
    │   ├── tasks/{domain,application,infra,ui,index.ts}
    │   ├── auth/{domain,application,infra,ui,index.ts}    # ÚNICO local com Firebase Web SDK (infra/)
    │   ├── demo/{domain,application,infra,ui,index.ts}
    │   └── home/{ui,index.ts}           # Puramente apresentacional (slots enterLinkSlot e demoSlot)
    └── shared/                          # [100% AGNÓSTICO DE FEATURES]
        ├── kernel/                      # [RING 1 PURO] ids.ts, civil-date.ts, appearance.ts (6 cores + 15 IllustrationKey), domain-error.ts, text.ts, ports.ts, index.ts
        ├── api/                         # [RING 3 — consumido APENAS por features/*/infra/ e src/app/] gen/, client.ts (stateless), api-error-mapper.ts, index.ts
        ├── server/                      # [RING 3/4 — SERVER-ONLY BFF] same-origin-proxy.ts, csrf-guard.ts, client-ip.ts, cloud-run-iam.ts, security-headers.ts, runtime-config.ts
        ├── i18n/                        # common-error-messages.ts + resolve-error-message.ts
        ├── components/{ui,layout}/      # Base UI (isento de max-lines/max-lines-per-function; sem sidebar.tsx) + AppShellHeader, CoverTransitionOverlay, ThemeToggle
        ├── illustrations/               # 15 SVGs 2D autorais tipados por IllustrationKey de shared/kernel/ (isento de max-lines/max-lines-per-function)
        ├── lib/cn.ts                    # clsx + tailwind-merge
        └── styles/                      # Tailwind CSS v4 + paleta vibrante CSS Awards + @custom-variant dark
```

---

## 4. Estrutura Definida do Monorepo Híbrido

```text
todolist/
├── AGENTS.md                        # Regras e contexto rápido para agentes de IA
├── README.md                        # Entrada principal do projeto
├── go.work                          # Workspace Go 1.27 (use ./apps/api) para gopls no Zed/VS Code (GOWORK=off em prod/testes/gremlins)
├── firebase.json                    # Config do Firebase Auth Emulator (host: 0.0.0.0, port: 9099, ui.enabled: false)
├── .env.example                     # Matriz completa de variáveis (dev, test, prod)
├── .devcontainer/
│   ├── devcontainer.json            # Zed (OSS) e VS Code (desacoplado de ../compose.yaml; target workspace + volumes todolist_*)
│   └── compose.devcontainer.yaml    # Opcional autossuficiente sem ../compose.yaml, profiles nem tmpfs
├── docker/
│   ├── dev.Dockerfile               # Multi-target único glibc (node-base, go-base + gremlins@v0.10.0, web-dev, api-dev, firebase-emulator, workspace)
│   ├── api.Dockerfile               # Multi-stage prod apps/api (golang:1.27-trixie/bookworm -> gcr.io/distroless/static-debian12:nonroot ~20 MB, sem gremlins)
│   └── web.Dockerfile               # Multi-stage prod apps/web (node:26-slim -> .output/ sem node_modules nem stryker/vitest/jsdom)
├── compose.yaml                     # Top-level name: todolist; postgres:18-alpine (/var/lib/postgresql), firebase-auth, api, web, cli + --profile prod
├── compose.test.yaml                # Override de testes: postgres-test (postgres:18-alpine, tmpfs /var/lib/postgresql) + cli-test
├── dev                              # Wrapper POSIX sh (autodetecta host vs. Dev Container)
├── dev.ps1                          # Wrapper PowerShell equivalente para Windows
├── contracts/
│   └── openapi.json                 # Contrato OpenAPI 3.1 exportado pela API (--export-openapi)
├── docs/                            # Documentação completa, ADRs (001–018), glossário, error-codes e go-para-devs-ts
└── apps/
    ├── api/                         # Backend Go 1.27 + Chi v5 + Huma v2 (Clean Arch + Feature-Based + DDD + .gremlins.yaml + scripts/)
    └── web/                         # Frontend TanStack Start (Node 26 LTS + Vite+ + Base UI + Motion + stryker.config.mjs + vitest.stryker.config.ts + scripts/)
```
