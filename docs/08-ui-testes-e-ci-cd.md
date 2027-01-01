# 08 — UI da v1, Estratégia de Testes, Mutation Testing e CI/CD

Este documento consolida as definições finais de interface da v1, direção visual, estratégia completa de testes + **mutation testing multi-camada** (**6 camadas Go + `gremlins@v0.10.0` + `go test -fuzz`** no backend e **3 projetos Vitest (`unit`/`ui`/`ssr`) + `v8` + `vitest-axe` + `StrykerJS v10.x`** no frontend) e automação de **CI/CD em 6 jobs** no GitHub Actions para **GHCR (`@sha256:...`) + Google Cloud Run + Neon**, registradas nos [ADR-003](./05-adrs/ADR-003-frontend-tanstack-start-node-26-base-ui-motion.md), [ADR-010](./05-adrs/ADR-010-qualidade-guardioes-golangci-lint-e-vite-plus.md), [ADR-012](./05-adrs/ADR-012-design-e-padroes-codigo-frontend.md), [ADR-013](./05-adrs/ADR-013-direcao-visual-home-demo-ilustracoes-svg.md), [ADR-015](./05-adrs/ADR-015-estrategia-testes-go-e-vitest-projects.md) e [ADR-016](./05-adrs/ADR-016-ci-cd-ghcr-e-google-cloud-run.md).

---

## 1. Interface, Direção Visual e Experiência do Usuário (v1)

### 1.1 Direção Visual ("CSS Awards" Sem Cara de IA), Base UI, Shadcn-First e Componentização
- **Identidade visual vibrante e autoral ([ADR-013](./05-adrs/ADR-013-direcao-visual-home-demo-ilustracoes-svg.md)):** estética colorida, expressiva e animada inspirada em sites premiados (*CSS Design Awards / Awwwards*), com tipografia open source expressiva (Fontsource), alto contraste (AA) e **zero cara de IA** (proibidas fotos de banco ou ilustrações fotorrealistas/AI-generated). Todas as ilustrações são **SVGs 2D autorais, coloridos e estilizados (não realistas)**, presentes na Home, na tela de autenticação e nos cards de listas.
- **Base CSS e Primitivos:** **React 19 padrão** + **Tailwind CSS v4** + **shadcn/ui sobre Base UI (`@base-ui/react`, `shadcn init --base base`)** integrado ao TanStack Start (`nitro/vite` v3 sobre Node 26 LTS) e Vite+.
- **Shadcn-first:** sempre usar componentes prontos do shadcn/ui (`shared/components/ui/`) antes de criar componente próprio. Notificações usam **`@base-ui/react/toast` nativo** (MIT); triggers compostos preservam a prop **`render={<Button ... />}`** e `ref` nativo do React 19.
- **Links com aparência de botão:** usar sempre `<Link className={buttonVariants(...)}>` — **nunca** `<Button render={<Link />} nativeButton={false}>`.
- **Componentização pragmática (garantida no `pnpm exec vp check`):** `max-lines` (**150**), `max-lines-per-function` (**80** em `.tsx`, **40** em `.ts`, `skipBlankLines: true, skipComments: true`), `max-depth: 2`, `max-params: 4` em todo código de aplicação (`routes/`, `app/`, `features/`, `shared/kernel/`, `shared/server/`, `shared/api/client.ts`, `shared/i18n/`, `shared/lib/`). **Isentos de `max-lines` E `max-lines-per-function` via `lint.overrides`:** **`shared/components/ui/**`** (preserva `shadcn add` Base UI mantendo `max-depth: 2` e proibição de `sidebar.tsx`), **`shared/illustrations/**`** (15 SVGs 2D autorais), **`**/*.spec.{ts,tsx}`**, **`src/test/**`**, **`tests/ssr/**`** e **`scripts/**`**. **Ignorados em `lint` E `fmt`:** `src/shared/api/gen/**` e `src/routeTree.gen.ts`.
- **Padrões DDD funcionais do frontend ([ADR-012](./05-adrs/ADR-012-design-e-padroes-codigo-frontend.md)):** zero classes em `src/features/**`, zero `React.FC`, `export function` com named exports, composição por `children`/slots, sem `useEffect` para derivar estado, sem Redux/Zustand, zero TanStack Router dentro de `src/features/**`, portas segregadas (`ListRepository`, `TaskRepository`, `AuthGateway`, `DemoStoragePort`) e Composition Root em `src/app/`.
- **Temas sem flash (anti-FOUC em SSR):** **Claro**, **Escuro** e **Sistema** via cookie `theme` (validado contra allowlist fechada `'light' | 'dark' | 'system'` no servidor) + `<ScriptOnce>` 100% estático (sem interpolar cookie no JS, sob nonce CSP gerado em `src/shared/server/security-headers.ts` → `src/start.ts` → `src/router.tsx`) + `dangerouslySetInnerHTML` proibido no lint + `suppressHydrationWarning` + `@custom-variant dark`.

### 1.2 Mapa de Telas e Fluxos Críticos da v1
1. **Home Pública (`/`) — 3 Seções com Demo Completa Composta em `src/app/demo/` ([ADR-013](./05-adrs/ADR-013-direcao-visual-home-demo-ilustracoes-svg.md)):**
   - **1. Header + Hero:** logo autoral + botão **"Entrar"** (nunca "Login") que navega para `/lists` (se não logado, redireciona para `/sign-in`) + apresentação colorida e animada com ilustrações 2D SVG (recebidos via slots `enterLinkSlot` e `demoSlot` em `HomePage`).
   - **2. Demonstração Interativa Completa (Mini-App):** composta em **`src/app/demo/composed-demo-app.tsx`** (zero cross-feature imports em `src/features/**`) dentro de **`<ClientOnly>`** e de um `QueryClient` isolado, injetando **`demoListRepository`** e **`demoTaskRepository`** (sobre **`DemoWorkspaceStore`** + `BrowserStorageAdapter` com `try/catch` e fallback em memória para Safari privado/`QuotaExceededError`, Zod v4 `z.uuid()`, **TTL de 7 dias** e limites **5 listas / 20 tarefas** via `DemoPolicy`/`DemoLimitErrorCode` com CTA para criar conta) nos mesmos componentes `ListsWorkspace`, `TasksWorkspace` (`headerSlot={<ListDetailHeader />}`) e `CoverTransitionOverlay` dentro do `DemoAppFrame`.
   - **3. Footer:** rodapé colorido e alinhado à identidade visual do app.
2. **Autenticação (`/sign-in` e `/sign-up`):**
   - `AuthPage` com cores, ilustrações 2D SVG, animações e **`Tabs` (Base UI)** recebendo `activeTab`, `onTabChange` e `onAuthSuccess` das rotas.
   - Formulários com **`<Field>` + Zod v4** (`@tanstack/react-form` ou helper único mapeando `fieldErrors` do Huma `422` para `aria-invalid`/`aria-describedby`), consumindo a porta `AuthGateway` implementada em `features/auth/infra/` (`firebase-auth-client.ts` pré-carregado no mount com `initializeAuth` + `inMemoryPersistence` + `browserPopupRedirectResolver`, `updateProfile` + retry seguro no cadastro, `signInWithPopup` síncrono para Google/GitHub com `user:email`, troca do `idToken` em `POST /api/auth/session` e `signOut(auth)` local).
   - Erros do Firebase Web SDK traduzidos na ACL `features/auth/infra/firebase-error-mapper.ts` para `AuthErrorCode` ubíquos (sem prefixo `auth/`).
3. **Tela Principal de Listas (`/lists`) e Página da Lista (`/lists/$listId`):**
   - **Proteção de rota + SSR:** `setupRouterSsrQueryIntegration` + loaders usando `*QueryOptions(repo)` de `features/*/application/` (zero cache miss, `queries.retry = 0` no SSR); `src/shared/api/client.ts` é **100% stateless**; política central `401 UNAUTHORIZED` vive em **`src/app/session-expiration.ts`** (`queryClient.clear()` + toast + redirect seguro via `parseSafeRedirectPath` WHATWG URL anti-backslash, restrito a `/lists*`); rotas `_authenticated` possuem **`errorComponent` explícito** tratando `503 UPSTREAM_UNAVAILABLE` com botão *"Tentar novamente"* (`router.invalidate()`) sem deslogar o usuário.
   - **Logout limpo (`src/app/layout/authenticated-shell.tsx`):** `POST /api/auth/sign-out` + `signOutFirebaseIfInitialized()` + `queryClient.clear()`.
   - **Tela de Listas (`/lists`):** cards coloridos de **altura fixa** com as **15 ilustrações 2D SVG autorais já na v1** (tipadas por `IllustrationKey` de `shared/kernel/`, animação viva no hover), contadores (`totalTasks`/`pendingTasks`/`completedTasks`), seletor visual 15 SVGs + 6 cores AA (`role="radiogroup"`), reordenação e **`CoverTransitionOverlay`** (`createPortal(..., document.body)` em tela cheia; `absolute inset-0` fora do scroll no `DemoAppFrame`).
   - **Exclusão de Lista em Cascata:** confirmação em **`AlertDialog`** mostrando o total de tarefas; redireciona para `/lists` se a lista ativa for excluída.
   - **Área de Tarefas (`/lists/$listId`):** rota injeta `headerSlot={<ListDetailHeader />}` no `<TasksWorkspace />` carregando metadados via `GET /api/lists/{listId}` e tarefas numa única query (filtros `status`/`priority` via search params da URL). **Tarefas sem cor/imagem de card**, com pílulas semânticas AA e `dueDate` determinístico (`classifyTaskDueDate(dueDate, todayOrNull)` via cookie `tz` validado em `__root.tsx`). Edição `PUT` enviando explicitamente `null` quando limpo.
   - **Catálogo de traduções pt-BR travado em compilação (`src/app/error-catalog.ts`):** agrega `shared/i18n/common-error-messages.ts` + `features/{auth,lists,tasks}/ui/*-error-messages.ts` com **`satisfies Record<ApiErrorCode, string>`**.

### 1.3 Drag-and-Drop, Ilustrações SVG e Animações (Motion + Base UI + TanStack Query)
- Overlays Base UI usam transições CSS nativas; **Motion (core MIT)** com **`<LazyMotion features={domMax}>` (sem `strict`)** + `no-restricted-imports` para `motion/react-m` anima Home, Auth, hover das 15 SVGs, `CoverTransitionOverlay` e `<Reorder.Group>`/`<Reorder.Item>`, sob `<MotionConfig reducedMotion="user">`.
- Drag-and-drop seguro e acessível: cards de altura fixa + drag handle dedicado (`useDragControls`, `dragListener={false}`, `touch-action: none`), bloqueado com aviso + *"Limpar filtros"* quando filtros ativos; mutation dispara **somente no `onDragEnd`** quando a ordem muda (rollback + `invalidateQueries` em `400 INVALID_*_REORDER`); botões de teclado (*Mover para cima/baixo*) + `aria-live="polite"`.

### 1.4 Homologação (`APP_ENV=staging`) e OpenAPI em Dev
- Em `APP_ENV=staging` (via `getRuntimeConfigServerFn` em `src/shared/server/runtime-config.ts`, zero `VITE_*`): selo visual *"Ambiente de Homologação"*, `X-Robots-Tag: noindex, nofollow` e `/robots.txt` com `Disallow: /`.
- OpenAPI + **Scalar** (`DocsRendererScalar`) em `/docs` **apenas quando `APP_ENV == "development"`**.

---

## 2. Estratégia Completa de Testes e Mutation Testing Multi-Camada (100% Open-Source & Docker)

### 2.1 Backend Go 1.27 (`apps/api`) — 6 Camadas + `gremlins@v0.10.0` + `go test -fuzz`

| Camada / Pacotes (`apps/api`) | Tipo de Teste e Ferramenta | Cobertura (`check-coverage.sh`) | Gremlins `efficacy` | Gremlins `m-cover` |
| --- | --- | :---: | :---: | :---: |
| **1A. Shared Kernel** (`internal/shared/{domainid,domainerr,clock,tx,authctx}`) | Unitário puro (`GOWORK=off go test -race`, `t.Parallel`) | **≥ 95% / pacote** (meta 100%) | **≥ 90%** | **≥ 95%** |
| **1B. Domain** (`internal/features/{auth,lists,tasks}/domain`) | Unitário puro (`New*`, `Rehydrate*`, VOs, Policies) + Fuzz | **≥ 95% / pacote** (meta 100%) | **≥ 90%** | **≥ 95%** |
| **2. UseCases** (`internal/features/{auth,lists,tasks}/usecase`) | Unitário puro com **`FakeTransactor` stateful** (snapshot/rollback + fail-fast `inTx`) e fakes in-memory | **≥ 95% / pacote** (meta 100%) | **≥ 85%** | **≥ 90%** |
| **3A. HTTP Adapters** (`internal/features/*/infra/http`) | **`humatest.New`** + stubs 1-método (sem importar `domain/` nem DB) | **≥ 85% / pacote** | **≥ 80%** | **≥ 85%** |
| **3B. Firebase ACL** (`internal/features/auth/infra/firebase`, exceto `sdk_adapter.go`) | Unitário sobre interface privada `firebaseClient` (`VerifyIDTokenAndCheckRevoked`, `6s` timeout, `401` vs `503`, claims) | **≥ 85%** *(excl. `sdk_adapter.go`)* | **≥ 80%** | **≥ 85%** |
| **3C. Platform Pura** (`internal/platform/{httpapi,config,observability}`) | Unitário + Fuzz (`MapDomainError`, `CivilDateDTO`, `ClientIP`, `httprate`, config fail-fast, `slog` `WARNING` + redação) | **≥ 85% / pacote** | **≥ 80%** | **≥ 85%** |
| **4. Fuzzing Nativo** (`apps/api/scripts/run-fuzz.sh`) | 7 alvos individuais (`FuzzParseCivilDate`, `FuzzListTitle`, `FuzzTaskTitle`, `FuzzTaskDescription`, `FuzzBuildReorderPlan`, `FuzzParseClientIP`, `FuzzLogRedactor`) | Seed em todo `go test`; 5s CI; 30s semanal | — | — |
| **5. Integração Real** (`//go:build integration -p 1`) | `postgres:18-alpine` `tmpfs` + `firebase-auth` Emulator (`DELETE .../accounts` em `t.Cleanup`): `db.RequireTx`, `WithoutCancel`, `goose.NewProvider`, `2x unnest` + goroutines `-race`, `FK 23503`, `TaskCountsQuery`, `ON DELETE CASCADE`, `Upsert`, sessão revogada, HTTP full-stack e `--seed` 2x | Excluído de `gremlins` e unit `check-coverage.sh` | — | — |
| **6. Fitness Functions & Sync** | `internal/app/architecture_test.go` (4 testes: `depguard`, `gremlins`, autonomia SQL por tabela, `ApiErrorCode`) + `sqlc` sync (`apps/api/internal/features/`) + `--export-openapi` sync | Excluído de `gremlins` | — | — |

### 2.2 Frontend TypeScript (`apps/web`) — 3 Projetos Vitest + `v8` + `vitest-axe` + `StrykerJS v10.x`

| Tier / Camada Frontend (`apps/web`) | Projeto Vitest & Escopo | Cobertura `v8` (`perFile`) | Stryker Meta (`target`) | Stryker Quebra (`break`) |
| --- | --- | :---: | :---: | :---: |
| **Tier 1A — Shared Kernel & Domain** | `unit` (Node): `src/shared/kernel/**/*.ts`, `src/features/*/domain/**/*.ts` | **≥ 95%** (`perFile: true`) | **≥ 90%** | **85%** |
| **Tier 1B — BFF Security (`shared/server`)** | `unit` (Node): Proxy Same-Origin, CSRF fail-closed, `X-Client-IP`, IAM single-flight, CSP nonce, `COOP`, `robots.txt` | **≥ 95%** (`perFile: true`) | **≥ 90%** | **85%** |
| **Tier 2A — Application & Hooks** | `ui` (`jsdom`): `src/features/*/application/**/*.{ts,tsx}` (otimista + rollback `400` + `queryClient.clear()`) | **≥ 90%** (`perFile: true`) | **≥ 85%** | **80%** |
| **Tier 2B — Infra/ACL, API, i18n & App Composition** | `unit` (Node): `features/*/infra/**/*.ts` *(excl. `firebase-auth-client.ts`)*, `shared/api/{client,api-error-mapper}.ts`, `shared/{i18n/resolve-error-message,lib/cn}.ts`, `app/{error-catalog,session-expiration,demo/*}.ts` | **≥ 90%** (`perFile: true`) | **≥ 85%** | **80%** |
| **Tier 3 — UI Interativa Crítica** | `ui` (`jsdom` + polyfills Base UI/Motion + **`vitest-axe`**): `features/{auth,lists,tasks,demo}/ui/**/*.tsx` *(excl. `*-artwork.tsx`)* + `CoverTransitionOverlay` | **≥ 80%** | **≥ 75%** | **70%** |
| **Projeto `ssr` (Nitro Standalone)** | `tests/ssr/**/*.ssr.spec.ts` contra `.output/server/index.mjs` (`GET /api/health`, `Cache-Control: private, no-store` + nonces CSP distintos entre 2 requests em `/` e `/sign-in`, `APP_ENV=staging`, `308`, proxy `/api/auth/me` com e sem cookie, CSRF `403`, `SIGTERM`) | Fora do Stryker (`./dev test:ssr`) | — | — |
| **Módulo Bônus Pós-v1** | Playwright E2E em `compose.e2e.yaml` dedicado (compensado na v1 por `unit` + `ui` + `vitest-axe` + `ssr` + smoke `cd.yml` + checklist manual em browser real) | Pós-v1 | — | — |

*(Configurações-chave: `StrykerJS ^10.3.0` em lockstep p/ Vitest 5; `vitest.stryker.config.ts` isolado sem `tanstackStart()`/`nitro()`/`ssr` e sem `isolate: false`, com alias `'vite-plus/test'` → `'vitest'`; `src/test/vitest.d.ts` augmentando `'vitest'` e `'vite-plus/test'`; `incrementalFile: 'reports/stryker-incremental.json'` fora de `.stryker-tmp/`; 5 tiers validados por `apps/web/scripts/check-mutation-thresholds.mjs` sobre `reports/mutation/mutation.json`; `**/*-error-messages.ts` excluídos de mutação e travados por `satisfies Record<ApiErrorCode, string>`.)*

---

## 3. Pipelines de CI/CD (GitHub Actions em 6 Jobs + GHCR `@sha256:...` + Google Cloud Run + Neon)

```mermaid
flowchart LR
    Trigger["Push / PR / Schedule semanal"] --> PR["pr-title.yml\nConventional Commits"]
    Trigger --> CI["ci.yml (6 jobs, Actions pinadas por SHA)\n1. api-lint-and-unit (golangci-lint 15+ depguard, sqlc, check-coverage, fuzz, OpenAPI)\n2. api-integration (Postgres 18 tmpfs + Firebase Emulator -p 1)\n3. api-mutation (gremlins --diff PR / --schemata main)\n4. web-quality-and-tests (vp check, 20 depcruise, test:cov, build, test:ssr)\n5. web-mutation (StrykerJS --incremental PR / --force main + 5 tiers)\n6. docker-build-{api,web} (PR only, cache GHCR :buildcache)"]
    CI -->|"main | push && success (ignora schedule!)"| CD["cd.yml (concurrency: false)\nBuild linux/amd64 (cache GHCR :buildcache)\n+ Smoke Test (postgres:18 + firebase-auth + --migrate + api + web + proxy /api/auth/me 401 + CSRF 403 + SIGTERM)\n+ Push GHCR (captura @sha256:...)"]
    CD -->|"WIF OIDC: gcloud run jobs/services update @sha256:... (Job -> api -> web)"| Staging["Google Cloud Run Staging (us-east1)\n+ Projeto Neon todolist-staging + Firebase Staging"]
    Staging -->|"Aprovação humana"| Promote["promote.yml\ndocker buildx imagetools create\n(:production, :latest — mesmo @sha256:...)"]
    Promote -->|"WIF OIDC: gcloud run jobs/services update @sha256:... (Job -> api -> web)"| Prod["Google Cloud Run Production (us-east1)\n+ Projeto Neon todolist-prod + Firebase Prod"]
```

1. **`pr-title.yml` + `.github/ruleset-main.json`:** valida títulos de PR em Conventional Commits; ruleset na `main` exige **Squash merge** e todos os **8 checks obrigatórios** (`pr-title`, `api-lint-and-unit`, `api-integration`, `api-mutation`, `web-quality-and-tests`, `web-mutation`, `docker-build-api`, `docker-build-web`). Inclui `.github/pull_request_template.md` e `.github/dependabot.yml`.
2. **`ci.yml` (6 jobs + `schedule: cron: '0 6 * * 1'` — `permissions: {}` no topo, `persist-credentials: false` em todos os checkouts, actions por SHA, `concurrency` em PRs):**
   - `api-lint-and-unit`: `GOWORK=off golangci-lint` v2 (`v2.16.0`, fmt + 15+ regras `depguard` com `**/`), `sqlc` sync (`apps/api/internal/features/`), `check-coverage.sh` (`-race` + `architecture_test.go`), `run-fuzz.sh` (`5s` PR/push; `30s` semanal) e `--export-openapi` sync.
   - `api-integration`: `postgres:18-alpine` (`tmpfs /var/lib/postgresql`) + `firebase-auth` Emulator (`127.0.0.1:9099`) → `GOWORK=off go test -race -tags=integration -p 1 -count=1 -v ./...`.
   - `api-mutation` (`needs: [api-lint-and-unit]`): `fetch-depth: 0`, `gremlins@v0.10.0` (`GOWORK=off`); PR executa `run-gremlins-diff.sh origin/${{ github.base_ref }}` (`--threshold-min-mutants=3`); `main`/semanal executa `gremlins unleash --schemata --workers 2 --test-cpu 1 --output reports/gremlins-full.json` (+ artifact).
   - `web-quality-and-tests`: Node 26 LTS + `pnpm@10.x` (`npm install -g`), `pnpm install --frozen-lockfile`, `vp check`, `check:arch` (20 regras), `openapi:gen` sync, `test:cov`, `build`, `test:ssr`.
   - `web-mutation` (`needs: [web-quality-and-tests]`): `NODE_OPTIONS=--max-old-space-size=2048`; PR usa **`actions/cache/restore@<SHA>`** (read-only) em `apps/web/reports/stryker-incremental.json` (`restore-keys: stryker-web-<head>- / stryker-web-main-`) e executa `test:mutate`; `main`/semanal executa `test:mutate:full` (`--incremental --force`), atualiza o cache `stryker-web-main-${{ github.sha }}` e publica relatórios HTML/JSON (`retention-days: 14`).
   - `docker-build-api` & `docker-build-web` (apenas em PRs, somente `cache-from: type=registry` sem `cache-to`).
3. **`cd.yml` (`on.workflow_run.branches: [main]` + guarda `conclusion == 'success' && event == 'push' && head_branch == 'main' && head_repository.full_name == github.repository`):** build `linux/amd64` → smoke test pré-push (`postgres:18` + `firebase-auth` + `--migrate` + `api` + `web` + `GET /api/auth/me` sem cookie `401` proxy e com cookie inválido `401` API + CSRF `403` + `SIGTERM` exit `0`) → push GHCR → captura `@sha256:...` → WIF OIDC → `gcloud run jobs/services update --image=...@sha256:...` (`migrate-staging` no projeto Neon **`todolist-staging`** → `api-staging` → `web-staging`) → **smoke check pós-deploy na URL real via IAM** (sem acordar o Neon).
4. **`promote.yml` (`environment: production`):** `docker buildx imagetools create` (zero rebuild) → `gcloud run jobs/services update --image=...@sha256:...` (`migrate-prod` no projeto Neon **`todolist-prod`** → `api-prod` → `web-prod`) + smoke pós-deploy via IAM. Rollback em produção sempre em ordem reversa (`web` → `api`, zero `goose down`).
