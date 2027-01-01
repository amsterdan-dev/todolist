# 08 — UI da v1, Estratégia de Testes e CI/CD

Este documento consolida as definições finais de interface da v1, direção visual, estratégia de testes (**`go test -race` + `postgres-test` + Firebase Auth Emulator** no backend + **Vite+ Vitest Projects** no frontend) e automação de **CI/CD** no GitHub Actions para **GHCR + Google Cloud Run + Neon**, registradas nos [ADR-003](./05-adrs/ADR-003-frontend-tanstack-start-node-26-base-ui-motion.md), [ADR-010](./05-adrs/ADR-010-qualidade-guardioes-golangci-lint-e-vite-plus.md), [ADR-012](./05-adrs/ADR-012-design-e-padroes-codigo-frontend.md), [ADR-013](./05-adrs/ADR-013-direcao-visual-home-demo-ilustracoes-svg.md), [ADR-015](./05-adrs/ADR-015-estrategia-testes-go-e-vitest-projects.md) e [ADR-016](./05-adrs/ADR-016-ci-cd-ghcr-e-google-cloud-run.md).

---

## 1. Interface, Direção Visual e Experiência do Usuário (v1)

### 1.1 Direção Visual ("CSS Awards" Sem Cara de IA), Base UI, Shadcn-First e Componentização
- **Identidade visual vibrante e autoral ([ADR-013](./05-adrs/ADR-013-direcao-visual-home-demo-ilustracoes-svg.md)):** estética colorida, expressiva e animada inspirada em sites premiados (*CSS Design Awards / Awwwards*), com tipografia open source expressiva (Fontsource), alto contraste (AA) e **zero cara de IA** (proibidas fotos de banco ou ilustrações fotorrealistas/AI-generated). Todas as ilustrações são **SVGs 2D autorais, coloridos e estilizados (não realistas)**, presentes na Home, na tela de autenticação e nos cards de listas.
- **Base CSS e Primitivos:** **React 19 padrão** + **Tailwind CSS v4** + **shadcn/ui sobre Base UI (`@base-ui/react`, `shadcn init --base base`)** integrado ao TanStack Start (`nitro/vite` v3 sobre Node 26 LTS) e Vite+.
- **Shadcn-first:** sempre usar componentes prontos do shadcn/ui (`shared/components/ui/`) antes de criar componente próprio. Notificações usam **`@base-ui/react/toast` nativo** (MIT); triggers compostos preservam a prop **`render={<Button ... />}`** e `ref` nativo do React 19.
- **Links com aparência de botão:** usar sempre `<Link className={buttonVariants(...)}>` — **nunca** `<Button render={<Link />} nativeButton={false}>`.
- **Componentização pragmática (garantida no `pnpm exec vp check`):** ≤ **150 linhas/arquivo**, ≤ **80 linhas/função `.tsx`**, ≤ **40 linhas/função `.ts`**, `max-depth: 2`, `max-params: 4` em todo código de aplicação (`routes/`, `features/`, `shared/lib/`, `shared/api/client.ts`). **Isentos do teto de 150 linhas onde faz sentido ter mais linhas:** **`shared/components/ui/**`** (preserva o fluxo oficial do `shadcn add` Base UI, mantendo `max-depth: 2` e proibição de `sidebar.tsx`), **`shared/illustrations/**`** (as 15 ilustrações 2D SVG autorais), **`shared/api/gen/**`**, `routeTree.gen.ts` e testes.
- **Padrões de código do frontend ([ADR-012](./05-adrs/ADR-012-design-e-padroes-codigo-frontend.md)):** 100% funcional (`export function` com named exports, sem `React.FC`, sem classes), composição por `children`/slots, sem `useEffect` para derivar estado, sem Redux/Zustand (TanStack Query + URL Search Params + `useState` local), tokens semânticos Tailwind v4 + `cn()` + `cva`, arquivos em `kebab-case` inglês e `index.ts` restrito à API pública das features, `shared/api/index.ts`, primitivos compostos e `shared/illustrations/index.ts`.
- **Temas sem flash (anti-FOUC em SSR):** **Claro**, **Escuro** e **Sistema** via cookie + `<ScriptOnce>` (autorizado na política **CSP** via nonce/hash) + `suppressHydrationWarning` + `@custom-variant dark`.

### 1.2 Mapa de Telas e Fluxos Críticos da v1
1. **Home Pública (`/`) — 3 Seções com Demo Completa já na v1 ([ADR-013](./05-adrs/ADR-013-direcao-visual-home-demo-ilustracoes-svg.md)):**
   - **1. Header + Hero:** logo autoral + botão **"Entrar"** (nunca "Login") que navega para `/lists` (se não logado, redireciona para `/sign-in`; se já autenticado, entra direto nas listas) + apresentação colorida e animada com ilustrações 2D SVG.
   - **2. Demonstração Interativa Completa (Mini-App):** moldura de largura reduzida (`DemoAppFrame`) dentro de **`<ClientOnly>`** (evitando Hydration Mismatch no SSR), executando exatamente os mesmos componentes de `lists` e `tasks` via **`WorkspaceRepository`** sobre **o mesmo TanStack Query** (em um `QueryClient` isolado no `DemoWorkspaceProvider`) + injeção de navegação/filtros, persistido em **`localStorage`** com validação Zod v4, **TTL de 7 dias** e **limites de armazenamento** (5 listas / 20 tarefas por lista, sinalizados via `DemoLimitError` com CTA para criar conta).
   - **3. Footer:** rodapé colorido e alinhado à identidade visual do app.
2. **Autenticação (`/sign-in` e `/sign-up`):**
   - Tela rica com cores, ilustrações 2D SVG e animações, contendo **`Tabs` (shadcn/Base UI) cuja aba ativa deriva do `pathname`** (trocando entre `/sign-in` e `/sign-up` via navegação real).
   - Formulários construídos com **`<Field>` + Zod v4** (`@tanstack/react-form` ou helper único mapeando erros → `aria-invalid`, `aria-describedby` e foco no primeiro erro), autenticando no **Firebase Web SDK** (`inMemoryPersistence`, sem gravar tokens em `localStorage`) e trocando imediatamente o `idToken` por **Session Cookie `HttpOnly`** em `POST /api/auth/session`.
   - Botões de **Continuar com Google** e **Continuar com GitHub** usando provedores Firebase Auth (`GoogleAuthProvider` / `GithubAuthProvider`).
   - Erros do Firebase Web SDK (`auth/invalid-credential`, `auth/email-already-in-use`, `auth/account-exists-with-different-credential`, `auth/popup-closed-by-user`, `auth/too-many-requests`) traduzidos via **`FIREBASE_AUTH_ERROR_MESSAGES`** em `error-messages.ts`.
   - Redirecionamento automático para `/lists` se já houver sessão ativa (`GET /api/auth/me`).
3. **Tela Principal de Listas (`/lists`) e Página da Lista (`/lists/$listId`):**
   - **Proteção de rota + SSR:** `setupRouterSsrQueryIntegration` + cliente isomórfico encaminhando `Cookie`, `X-Request-Id` e IAM OIDC; diferencia **`401`** (redirect para `/sign-in`) de **`5xx`/timeout** (exibe painel de erro amigável com retry — evitando loop durante *cold start* do Neon).
   - **Logout limpo:** chama `POST /api/auth/sign-out` (que revoga refresh tokens no Firebase e limpa o cookie) + `queryClient.clear()` antes de redirecionar para `/sign-in`.
   - **Tela de Listas (`/lists`):** cards coloridos de **altura fixa** com as **15 ilustrações 2D SVG autorais já na v1** (animação viva no hover), contadores (`totalTasks`/`pendingTasks`/`completedTasks`), seletor visual das 15 ilustrações + 6 cores AA (`role="radiogroup"`), reordenação e **`ListCoverTransition`** (expansão em tela cheia em paralelo com `preload`/`navigate`; `position: absolute` dentro do `DemoAppFrame`).
   - **Exclusão de Lista em Cascata:** exige confirmação em **`AlertDialog`** mostrando a quantidade exata de tarefas; redireciona para `/lists` se a lista ativa for excluída.
   - **Área de Tarefas (`/lists/$listId`):** busca todas as tarefas da lista numa única query key gerada pelo `@hey-api/openapi-ts` e aplica filtros (`status`, `priority`) no cliente sincronizados via search params da URL. **Tarefas sem cor/imagem de card**, com pílulas semânticas AA para `status`, `priority` e `dueDate` civil (`overdue` / `today` / `upcoming` calculado de forma **timezone-safe no SSR** via cookie de fuso IANA ou cálculo pós-hidratação). Edição usa **`PUT`** (permitindo limpar `description` e `dueDate`).
   - **Tradução de erros em pt-BR travada em compilação:** `apps/web/src/shared/lib/error-messages.ts` separa `API_ERROR_MESSAGES: Record<ApiErrorCode, string>` (gerado de `contracts/openapi.json`), `FIREBASE_AUTH_ERROR_MESSAGES: Record<FirebaseAuthUiError, string>` e `DEMO_LIMIT_MESSAGES: Record<DemoLimitError, string>`.

### 1.3 Drag-and-Drop, Ilustrações SVG e Animações (Motion + Base UI + TanStack Query)
- **Divisão de animações:** overlays do Base UI usam transições CSS nativas; **Motion (core MIT)** com **`<LazyMotion features={domMax} strict>`** (`motion/react-m`) anima Home, Auth, hover das 15 SVGs, `ListCoverTransition` e `<Reorder.Group>`/`<Reorder.Item>`, sob `<MotionConfig reducedMotion="user">`.
- **Drag-and-drop seguro e acessível:** cards de altura fixa + drag handle dedicado (`useDragControls`, `dragListener={false}`, `touch-action: none`), bloqueado com aviso + *"Limpar filtros"* quando filtros estão ativos; mutation dispara **somente no `onDragEnd`** quando a ordem mudou (fazendo rollback + `invalidateQueries` se ocorrer `400 INVALID_*_REORDER` por edição concorrente em duas abas); botões de teclado (*Mover para cima/baixo*) + região `aria-live="polite"`.

### 1.4 Homologação (`APP_ENV=staging`) e OpenAPI em Dev
- Em `APP_ENV=staging` (lido em runtime no loader SSR de `__root.tsx`, zero `VITE_*`): selo visual *"Ambiente de Homologação"*, header `X-Robots-Tag: noindex, nofollow` e `/robots.txt` com `Disallow: /`.
- Documentação OpenAPI + **Scalar** em `/docs` (via Huma) **exclusivamente quando `APP_ENV == "development"`**.

---

## 2. Estratégia de Testes (100% Docker)

| Camada | Ferramenta / O que Testa | Ambiente | Cobertura / Garantia |
| --- | --- | --- | --- |
| **Unitários (Backend Go)** | **`go test -race`** (*table-driven tests* stdlib) sobre `internal/features/*/domain` (`TodoList`, `TodoTask`, `ListID`, `TaskID`, `CivilDate`, invariantes, bijeção do `Reorder`) | Go 1.27 (sem banco, sem HTTP) | Cobertura travada no `domain/`: **≥ 95%** (meta: **100%**) |
| **Arquitetura & Segurança** | **`golangci-lint` v2** (**`depguard`** travando 4 regras + **`gosec`** + **`errorlint`**) e **`dependency-cruiser`** no front | Docker / CI | Fronteiras e segurança 100% travadas |
| **Integração Real (Backend)** | **`httptest.NewServer`** + `TRUNCATE ... CASCADE`: CRUD (`PUT` limpando campos), tetos 200/500 no `Create`, **concorrência real no `Reorder` com goroutines + `-race`** (`pg_advisory_xact_lock` + `unnest` + `updated_at`), `ON DELETE CASCADE`, `404` anti-enumeração, **`log/slog` com redação (buffer em memória)**, `/health/ready`, rate limit `429`, **fluxo Firebase Session Cookie real contra `firebase-auth` Emulator** e `--seed` 2x idempotente | `postgres-test` (`postgres:18-alpine` em `tmpfs`) + `firebase-auth` Emulator | Fluxos reais de SQL, concorrência e auth |
| **Sincronia `sqlc` e OpenAPI** | Comparação no CI de `sqlcgen/`, `contracts/openapi.json` (`--export-openapi`) e `apps/web/src/shared/api/gen/` (`@hey-api/openapi-ts`) | Docker / CI | Zero drift entre SQL, Go e TypeScript |
| **Frontend `unit` (`apps/web`)** | **Vitest Project `unit` (Node via `pnpm exec vp test`):** filtros, `dueDate` timezone-safe, helpers de reordenação, `error-messages.ts`, **`SameOriginProxy`** (allowlist, anti-traversal, strip `content-encoding`/`content-length`, `getSetCookie()`, CSRF fail-closed `Origin` + `Sec-Fetch-Site` + MIME + body vazio, `CLOUD_RUN_IAM_AUTH`, `TRUST_EDGE_PROXY`, síntese `502/503/504`), **`localStorageWorkspaceRepository`** (TTL 7d, 5/20, JSON corrompido) e headers (`CSP` + `COOP` + `robots.txt`) | Node 26 LTS (`vp test`) | Lógica crítica e segurança de borda |
| **Frontend `ui` (`apps/web`)** | **Vitest Project `ui` (`@testing-library/react` + `@testing-library/user-event` + `@testing-library/jest-dom` + `happy-dom`, ou Vitest Browser Mode):** `Tabs`, `Dialog`, `AlertDialog`, `Sheet`, `<Field>`, teclado/acessibilidade do `Motion Reorder`, `DemoAppFrame` + validação contra build Nitro standalone | Node 26 LTS / Browser | Evita regressões de Base UI, SSR e Motion |
| **Módulo Bônus Pós-v1** | **E2E (Playwright em Docker)** | Pós-v1 | Documentado em `docs/06` |

---

## 3. Pipelines de CI/CD (GitHub Actions + GHCR + Google Cloud Run + Neon)

```mermaid
flowchart LR
    Trigger["Push / Pull Request"] --> PR["pr-title.yml\nConventional Commits"]
    Trigger --> CI["ci.yml (Actions pinadas por SHA)\nGo 1.27 (gofmt, golangci-lint/depguard, sqlc sync, go test -race + >=95% domain, Postgres 18)\n+ OpenAPI sync + Web (vp check, depcruise, vp test, build)\n+ Docker Build PR (cache GHCR :buildcache)"]
    CI -->|"Sucesso na main (head_sha explícito)"| CD["cd.yml (concurrency: false)\nBuild linux/amd64 (cache GHCR :buildcache)\n+ Smoke Test (postgres:18 + firebase-auth + --migrate + api + web + CSP + SIGTERM)\n+ Push GHCR (:sha, :staging)"]
    CD -->|"WIF OIDC: Job migrate -> api privado -> web público (:<sha>)"| Staging["Google Cloud Run Staging\n+ Neon Branch staging + Firebase Staging"]
    Staging -->|"Aprovação humana"| Promote["promote.yml\ndocker buildx imagetools create\n(:production, :latest — sem rebuild)"]
    Promote -->|"WIF OIDC: Job migrate -> api privado -> web público (:<sha>)"| Prod["Google Cloud Run Production\n+ Neon Branch main + Firebase Prod"]
```

1. **`pr-title.yml` + Proteção da `main` (`.github/ruleset-main.json`):** valida títulos de PR em Conventional Commits (inglês); ruleset na `main` exige PR com todos os jobs do CI verdes e **somente `Squash merge`**. Inclui `.github/pull_request_template.md` e `.github/dependabot.yml` (`gomod`, `npm`, `docker`, `github-actions`).
2. **`ci.yml` (todo PR e push na `main` — `permissions` mínimas, `concurrency` `cancel-in-progress: true` em PRs):**
   - **Backend (Go 1.27 + `postgres:18-alpine`):** `gofmt`, `golangci-lint` v2 (`depguard` + `gosec` + `errorlint`), verificação de sincronia do `sqlc`, `go test -race` (cobertura ≥ 95% no `domain/` + integração contra Postgres 18) e verificação de sincronia de `contracts/openapi.json` (`--export-openapi`).
   - **Frontend (Node 26 LTS + pnpm):** `pnpm install --frozen-lockfile`, `pnpm exec vp check`, `depcruise`, `pnpm exec vp test`, verificação de sincronia de `src/shared/api/gen/` e `pnpm exec vp build`.
   - **Docker Build API e Web (somente em PRs):** validam `docker/api.Dockerfile` e `docker/web.Dockerfile` lendo cache **`type=registry`** do GHCR (`:buildcache`), sem duplicar o build da `main` com o `cd.yml`.
3. **`cd.yml` (após `ci.yml` verde na `main`, `concurrency: false`, checkout explícito de `head_sha`):**
   - Compila imagens **`linux/amd64`** usando cache `type=registry` no GHCR (`:buildcache`).
   - **Smoke test completo em container:** sobe `postgres:18-alpine` (`/var/lib/postgresql`) + `firebase-auth` Emulator → roda `/api --migrate` → sobe `api` e valida `--healthcheck` e `GET /health/ready` (`200`) → sobe `web` (`APP_ENV=staging`) apontando para `api`, valida `GET /api/health`, `GET /` (SSR + `CSP` + `COOP` + `X-Robots-Tag: noindex, nofollow`), `GET /sign-in`, `GET /robots.txt` e chamada via proxy → envia `docker stop` (`SIGTERM`) confirmando exit code `0` em ambos.
   - Publica no GHCR (`:<sha>` e `:staging`), autentica no GCP via **Workload Identity Federation (OIDC)** e executa deploy sequencial em `staging` por **tag imutável `:<sha>`**: Cloud Run Job `todolist-api-migrate-staging` (`--wait`) → serviço privado `todolist-api-staging` → serviço público `todolist-web-staging`.
4. **`promote.yml` (aprovação humana via `environment: production`, `concurrency: false`):**
   - Reaplica `:production` e `:latest` na mesma imagem `:<sha>` via **`docker buildx imagetools create`** (zero rebuild) e executa o deploy sequencial imutável em `production`: Cloud Run Job `todolist-api-migrate-prod` (branch `main` do Neon) → `todolist-api-prod` → `todolist-web-prod`.
