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
            Start["TanStack Start + Nitro v3 SSR\n(Roteamento + Proxy /api/$ + CSP + /api/health)"]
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
    DB[("PostgreSQL 18\n(Docker em Dev | Neon em Prod)")]

    UI -->|"Login/OAuth (idToken curto)"| FB
    UI <-->|"Mesma origem: SSR e /api/* (Session Cookie HttpOnly)"| Start
    Start <-->|"Cloud Run IAM (OIDC) + Cookie + X-Request-Id"| Main
    Main <-->|"firebase-admin-go (SessionCookie / Verify)"| FB
    Features <-->|"pgx/v5 + sqlc (Neon Pooled)"| DB
```

---

## 2. Stack Definida (Camada por Camada)

### 2.1 Linguagens e Runtimes
- **Backend (`apps/api`):** **Go 1.27** (`golang:1.27-alpine` em dev/build + `air` hot reload; binário estático `CGO_ENABLED=0` ~20 MB em imagem mínima não-root em produção).
- **Frontend (`apps/web`):** **TypeScript** + **React 19 padrão** sobre **Node 26 LTS (`node:26-slim`, Active LTS até abr/2029)** + **pnpm** + **Zod v4**.

### 2.2 Monorepo Híbrido e Orquestração
- Monorepo híbrido enxuto com **1 aplicativo JS/TS** (`apps/web`), **1 módulo Go** (`apps/api`) e `contracts/openapi.json` ([ADR-001](./05-adrs/ADR-001-monorepo-hibrido-e-docker-first.md)).
- **`./dev` e `dev.ps1`** (zero dependências extras) unificam todo o fluxo diário (`./dev up`, `./dev verify`, `./dev test`, `./dev test:int`, `./dev sqlc`, `./dev openapi:gen`, `./dev db:migrate`, `./dev db:seed`, `./dev ui:add`, `./dev prod`), autodetectando host vs. Dev Container (`/.dockerenv`).

### 2.3 Comunicação Frontend ↔ Backend — OpenAPI 3.1 + `ApiProblemDetails` + Proxy Same-Origin
- **Fonte da verdade no backend:** **Go 1.27 + `go-chi/chi/v5` + `Huma v2` (`humachi`, MIT)** com validação JSON Schema via struct tags e exportação determinística de **`contracts/openapi.json`** via CLI **`--export-openapi`** (em memória, sem exigir PostgreSQL nem Firebase).
- **Documentação interativa em dev:** **Scalar** montado em `/docs` via Huma **exclusivamente quando `APP_ENV == "development"`** (desabilitado em `staging` e `production`).
- **Cliente fortemente tipado no frontend (MIT):** **`@hey-api/openapi-ts`** + `@hey-api/client-fetch` + plugin `@tanstack/react-query` gera `apps/web/src/shared/api/gen/` (fachada pública única em `src/shared/api/index.ts`), oferecendo `*Options()` prontos para `ensureQueryData` no SSR, `*QueryKey()` fortemente tipadas e erro normalizado **`ApiProblemError extends Error`**.
- **Erros padronizados (RFC 9457):** todas as respostas de erro devolvem `application/problem+json` via **`ApiProblemDetails`** expondo **`code` (enum OpenAPI `ApiErrorCode`)** + `errors` por campo em `400 VALIDATION_FAILED`. O enum `ApiErrorCode` gerado trava em compilação `API_ERROR_MESSAGES: Record<ApiErrorCode, string>` em `error-messages.ts` (separado de `FirebaseAuthUiError` e `DemoLimitError`).
- **Proxy Same-Origin blindado (`/api/$`) no TanStack Start:** allowlist `/api/*` (exceto `/api/health` local), anti-traversal, anti-SSRF, `redirect: 'manual'`, `getSetCookie()`, remoção de `content-encoding`/`content-length`/headers hop-by-hop (evita *double decompression* do Undici), `duplex: 'half'` + limite de corpo, injeção de **Google Cloud Run IAM OIDC ID Token** quando `CLOUD_RUN_IAM_AUTH=true`, `TRUST_EDGE_PROXY`, CSRF fail-closed (`Origin` + `Sec-Fetch-Site` + media type + body vazio), `Cache-Control: private, no-store`, síntese de `502/503/504` em `application/problem+json` e `X-Request-Id`.

#### Catálogo de Endpoints REST (`apps/api`)

| Grupo | Método e Rota | Acesso | Request / Query | Response (Huma / OpenAPI 3.1) |
| --- | --- | :---: | --- | --- |
| **Auth** | `POST /api/auth/session` | Público (`idToken`) | `{ idToken, name? }` | `200` `{ id, name, email }` + `Set-Cookie` (`HttpOnly` 7d) \| `401` |
| **Auth** | `GET /api/auth/me` | Autenticado | — | `200` `{ id, name, email }` \| `401` |
| **Auth** | `POST /api/auth/sign-out` | Autenticado | — | `204` + revogação no Firebase + limpeza do cookie |
| **Lists** | `GET /api/lists` | Autenticado | — | `200` `ListSummaryResponse[]` |
| **Lists** | `POST /api/lists` | Autenticado | `{ title, color?, illustration? }` | `201` `ListResponse` \| `400` (`LIST_LIMIT_REACHED`) |
| **Lists** | `PUT /api/lists/{listId}` | Autenticado | `{ title, color, illustration }` (todos editáveis) | `200` `ListResponse` \| `400` \| `404` |
| **Lists** | `PUT /api/lists/reorder` | Autenticado | `{ orderedListIds }` (máx. 200) | `204` \| `400` |
| **Lists** | `DELETE /api/lists/{listId}` | Autenticado | — | `204` \| `404` |
| **Tasks** | `GET /api/lists/{listId}/tasks` | Autenticado | `?status=&priority=` | `200` `TaskResponse[]` \| `404` |
| **Tasks** | `POST /api/lists/{listId}/tasks` | Autenticado | `{ title, description?, priority?, dueDate? }` | `201` `TaskResponse` \| `400` (`TASK_LIMIT_REACHED`) \| `404` |
| **Tasks** | `PUT /api/tasks/{taskId}` | Autenticado | `{ title, description, priority, dueDate }` (permite `null`) | `200` `TaskResponse` \| `400` \| `404` |
| **Tasks** | `POST /api/tasks/{taskId}/toggle` | Autenticado | — | `200` `TaskResponse` \| `404` |
| **Tasks** | `PUT /api/lists/{listId}/tasks/reorder` | Autenticado | `{ orderedTaskIds }` (máx. 500) | `204` \| `400` \| `404` |
| **Tasks** | `DELETE /api/tasks/{taskId}` | Autenticado | — | `204` \| `404` |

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
    FB-->>User: idToken curto (persistência inMemoryPersistence — zero localStorage)
    User->>Web: POST /api/auth/session { idToken, name? } (mesma origem)
    Web->>Web: Valida CSRF (Origin + Sec-Fetch-Site + JSON) + anexa IAM OIDC Token
    Web->>API: POST /api/auth/session
    API->>FB: VerifyIDToken + SessionCookie(idToken, 7d)
    API->>DB: UPSERT users (id=uid, email, name)
    API-->>Web: 200 UserResponse + Set-Cookie: todolist_session (HttpOnly, SameSite=Lax)
    Web-->>User: Repassa 200 + Set-Cookie via getSetCookie()
```

#### Fluxo 2 — Requisição SSR vs. Navegador

```mermaid
sequenceDiagram
    actor User as Navegador
    participant Web as apps/web (TanStack Start + Nitro v3)
    participant API as apps/api (Go 1.27 + Chi Privado)

    Note over User,API: Caminho A — Carga inicial SSR (setupRouterSsrQueryIntegration)
    User->>Web: GET /lists/123 (Cookie todolist_session)
    Web->>API: createIsomorphicFn -> GET /api/lists (IAM OIDC + Cookie + X-Request-Id)
    API-->>Web: JSON tipado + X-Request-Id (401 -> redirect /sign-in; 5xx -> ErrorBoundary)
    Web-->>User: HTML SSR + Cache-Control: private, no-store + APP_ENV/Firebase config + CSP

    Note over User,API: Caminho B — Interação no cliente (Mutation otimista)
    User->>Web: POST /api/tasks/123/toggle (mesma origem, Cookie automático)
    Web->>Web: CSRF fail-closed (Origin + Sec-Fetch-Site + body vazio) + IAM OIDC
    Web->>API: Forward p/ API_INTERNAL_URL (Cookie + IP confiável + X-Request-Id)
    API-->>Web: 200 TaskResponse + X-Request-Id
    Web-->>User: Resposta limpa (sem content-encoding duplicado) + invalidação TanStack Query
```

### 2.5 Frontend — TanStack Start (`nitro/vite` v3) + Query + shadcn/ui (Base UI) + Motion
- **Runtime:** **React 19 padrão** + **Node 26 LTS (`node:26-slim`)** + **pnpm** + **TanStack Start (`nitro/vite` v3 standalone → `.output/server/index.mjs` sem `node_modules`, `NODE_OPTIONS=--max-old-space-size=384`, `HOST=0.0.0.0`, `PORT`, `GET /api/health`)**. Em dev Docker, `nitro({ devServer: { accessControl: false } })` + `server.host: true`.
- **Regra anti-`VITE_*`:** proibido usar variáveis `VITE_*` dependentes de ambiente; `APP_ENV` e a configuração pública do Firebase Web SDK (`apiKey`, `authDomain`, `projectId`, `emulatorUrl`) são lidos em runtime no loader SSR de `__root.tsx`.
- **TanStack Query + `@tanstack/react-router-ssr-query` + `@hey-api/openapi-ts`:** `QueryClient` por requisição no SSR (`setupRouterSsrQueryIntegration`), cliente isomórfico encaminhando cookies e token IAM do Cloud Run, sem retry automático em `4xx`.
- **shadcn/ui (Base UI — `@base-ui/react`) + Tailwind CSS v4 + Motion core MIT:** `--base base` (regra `no-radix-ui`), toast nativo `@base-ui/react/toast`, triggers via `render={<Button ... />}`, `<Link className={buttonVariants(...)}>`, tema híbrido anti-FOUC, `dueDate` timezone-safe no SSR, direção visual *CSS Awards* + **15 SVGs 2D autorais já na v1** + `<LazyMotion features={domMax} strict>` + `Motion Reorder` sob `<MotionConfig reducedMotion="user">`.

### 2.6 Backend — Go 1.27 + Chi v5 + Huma v2 + `pgx`/`sqlc`/`goose` + `log/slog`
- **HTTP & OpenAPI:** `go-chi/chi/v5` + `Huma v2` (`humachi`) + `PUT` na edição + `--export-openapi` + `http.Server` com timeouts + rate limit segmentado (`auth` por IP, `api` por `UserID`) + `signal.NotifyContext` / `srv.Shutdown` (`SIGTERM`).
- **Autenticação:** `firebase.google.com/go/v4/auth` atrás da interface `SessionVerifier` (`VerifyIDToken`, `SessionCookie` 7d, `VerifySessionCookieAndCheckRevoked`, `RevokeRefreshTokens`); **Firebase Auth Emulator** em dev/testes (`FIREBASE_AUTH_EMULATOR_HOST`) e **ADC** nativo no Google Cloud Run.
- **Persistência:** `pgx/v5` (`pgxpool` sobre Neon `DATABASE_URL` pooled) + `sqlc` + `goose/v3` (`//go:embed`, `--migrate` sobre Neon `DATABASE_DIRECT_URL` em **Cloud Run Job**), `pg_advisory_xact_lock` + batch `UPDATE ... FROM unnest(...)`.
- **Observabilidade:** `log/slog` JSON (compatível com Cloud Logging) com redação rigorosa testada + `X-Request-Id`.

### 2.7 Qualidade — Backend (Go) e Frontend (Vite+)
- **Backend (`apps/api`):** `gofmt`, **`golangci-lint` v2** (`errcheck`, `govet`, `staticcheck`, `gosec`, `errorlint`, `funlen`, **`depguard`** travando as 4 regras arquiteturais), verificação de sincronia do `sqlc` e **`go test -race ./...`** (≥ 95% de cobertura no `domain/` + integração real em `postgres-test` `tmpfs` + Firebase Auth Emulator).
- **Frontend (`apps/web`):** **Vite+ (`pnpm exec vp check` MIT)**, Vitest Projects (`unit` + `ui` com `@testing-library/react`), **`dependency-cruiser`** e limites de componentização (`≤ 150` linhas/arquivo em `routes/`, `features/`, `shared/lib/`, `shared/api/client.ts`; isenção em `shared/components/ui/**`, `shared/illustrations/**`, `shared/api/gen/**`, `routeTree.gen.ts` e testes).

---

## 3. Arquitetura de Código: Clean Vertical Slices + Feature-Based

### 3.1 Estrutura de Pastas do Backend (`apps/api`)

**1 módulo Go (`go.mod`) organizado em Clean Vertical Slices**, mantendo `domain/` 100% puro e fronteiras travadas pelo `depguard`:

```text
apps/api/
├── go.mod / go.sum                      # Go 1.27
├── .golangci.yaml                       # golangci-lint v2 (depguard, gosec, errorlint, funlen, govet, staticcheck)
├── sqlc.yaml                            # Gera internal/platform/db/sqlcgen/ de db/migrations/ + db/queries/
├── .air.toml                            # Hot reload em dev Docker
├── cmd/
│   └── api/
│       └── main.go                      # Dispatch CLI (--migrate | --export-openapi | --seed | --healthcheck) + HTTP server + SIGTERM
├── db/
│   ├── migrations/                      # SQL migrations Goose (embutidas via //go:embed)
│   └── queries/                         # Queries SQL tipadas do sqlc (users.sql, lists.sql, tasks.sql)
├── internal/
│   ├── app/                             # Composition Root: DI explícita, router Chi + Huma, SeedRunner
│   ├── features/
│   │   ├── auth/                        # http.go (/api/auth/{session,me,sign-out}), service.go
│   │   ├── lists/
│   │   │   ├── domain/                  # list.go (TodoList pura, ListID UUIDv7, ListColor, ListIllustration 15 SVGs) + *_test.go
│   │   │   ├── usecase/                 # create (teto 200 + lock), list_summary, update (PUT), reorder (unnest), delete
│   │   │   └── http/                    # routes.go (operações Huma + DTOs + mapeamento DomainError -> ApiProblemDetails)
│   │   └── tasks/
│   │       ├── domain/                  # task.go (TodoTask pura, TaskID UUIDv7, TodoTaskStatus, TodoTaskPriority, CivilDate) + *_test.go
│   │       ├── usecase/                 # create (teto 500 + lock), list_by_list, update (PUT), toggle, reorder, delete
│   │       └── http/                    # routes.go (operações Huma + DTOs)
│   └── platform/                        # 100% agnóstico de features (travado pelo depguard)
│       ├── config/                      # Env parsing fail-fast (isolado de --migrate/--export-openapi/--healthcheck)
│       ├── domainerr/                   # DomainError, DomainErrorCode
│       ├── db/                          # pgxpool, sqlcgen/, migrate.go (goose + embed), tx.go (WithTx + advisory lock)
│       ├── auth/                        # SessionVerifier interface + Firebase Admin SDK (Emulator + ADC) + middleware cookie
│       ├── httpapi/                     # ApiProblemDetails, ApiErrorCode, middlewares (RequestID, RealIP, RateLimit, Logging, Recovery)
│       └── observability/               # log/slog JSON (Cloud Logging) + redação
└── tests/
    └── integration/                     # httptest + postgres-test (postgres:18-alpine tmpfs) + Firebase Auth Emulator + Reorder concorrente (-race)
```

### 3.2 Estrutura Feature-Based do Frontend (`apps/web`)

```text
apps/web/
├── package.json                   # vite-plus pinado (pnpm exec vp), @hey-api/openapi-ts, firebase, @tanstack/react-router-ssr-query, @base-ui/react, motion
├── vite.config.ts                 # defineConfig("vite-plus"), TanStack Start, nitro/vite v3, Tailwind v4, Vitest Projects
├── openapi-ts.config.ts           # Gera src/shared/api/gen/ a partir de ../../contracts/openapi.json
├── .dependency-cruiser.cjs        # no-cross-feature-imports, routes-only-import-feature-public-api, shared-is-feature-agnostic, no-radix-ui
└── src/
    ├── router.tsx                 # QueryClient por request + setupRouterSsrQueryIntegration
    ├── routes/                    # Rotas finas (/, /sign-in, /sign-up, /lists, /lists/$listId, /api/health, /robots.txt, proxy /api/$)
    ├── features/
    │   ├── home/                  # HomeHeader ("Entrar" -> /lists), HomeHero, HomeFooter + index.ts
    │   ├── demo/                  # DemoAppFrame (<ClientOnly>), localStorageWorkspaceRepository (TTL 7d, 5/20, DemoLimitError) + index.ts
    │   ├── auth/                  # AuthPage (Tabs por pathname), forms <Field> + Zod v4, Firebase Web SDK (email/Google/GitHub), AuthArtwork + index.ts
    │   ├── lists/                 # ListsWorkspace, ListCard (altura fixa + hover SVG), pickers (6 cores / 15 SVGs), Motion Reorder + index.ts
    │   └── tasks/                 # TasksWorkspace, TaskItem (pílulas semânticas + dueDate timezone-safe), filtros, Motion Reorder, Sheet + index.ts
    └── shared/
        ├── api/                   # gen/ (isento de vp lint) + client.ts (createIsomorphicFn + Cloud Run IAM + Set-Cookie + ApiProblemError) + index.ts
        ├── components/            # ui/ (Base UI, isento do teto de 150 linhas, sem sidebar.tsx) + layout/ (AppShellHeader, ListCoverTransition, ThemeToggle)
        ├── illustrations/         # 15 ilustrações 2D SVG autorais animadas já na v1 (isento do teto de 150 linhas) + registry.ts
        ├── lib/                   # firebase-client.ts (runtime config + inMemoryPersistence), workspace-repository.ts, same-origin-proxy.ts, security-headers.ts (CSP), error-messages.ts, cn.ts
        └── styles/                # Tailwind CSS v4 + paleta vibrante CSS Awards + @custom-variant dark
```

---

## 4. Estrutura Definida do Monorepo Híbrido

```text
todolist/
├── AGENTS.md                        # Regras e contexto rápido para agentes de IA
├── README.md                        # Entrada principal do projeto
├── .env.example                     # Inclui DATABASE_URL, DATABASE_DIRECT_URL, FIREBASE_*, TRUST_EDGE_PROXY, CLOUD_RUN_IAM_AUTH
├── .devcontainer/
│   ├── devcontainer.json            # Zed (OSS) e VS Code (gopls + TS/Oxlint, golang.go MIT)
│   └── compose.devcontainer.yaml    # Override leve com serviço workspace (sem tmpfs para o parser do Zed)
├── docker/
│   ├── dev.Dockerfile               # Multi-target único (node-base, go-base, web-dev, api-dev, firebase-emulator, workspace — UID/GID 1000)
│   ├── api.Dockerfile               # Multi-stage prod apps/api (golang:1.27-alpine -> imagem mínima não-root ~20 MB, --healthcheck, --migrate)
│   └── web.Dockerfile               # Multi-stage prod apps/web (node:26-slim -> .output/ sem node_modules, node -e fetch healthcheck)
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
