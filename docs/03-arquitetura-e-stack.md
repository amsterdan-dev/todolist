# 03 — Arquitetura e Stack Tecnológica

Este documento registra todas as tecnologias definidas para o projeto, o padrão **Clean Architecture + Feature-Based**, a comunicação **oRPC Contract-First**, o catálogo de procedures, os diagramas de fluxo críticos e a estrutura final do monorepo.

---

## 1. Visão Macro da Arquitetura

```mermaid
flowchart LR
    subgraph Client["Navegador (Cliente)"]
        UI["UI React via TanStack Redact\n+ shadcn/ui (Base UI) + Motion"]
    end

    subgraph Monorepo["Monorepo (Turborepo + pnpm | Qualidade: Vite+)"]
        subgraph Web["apps/web (Docker — Único ponto público | Nitro SSR)"]
            Start["TanStack Start\n(SSR + Roteamento + Proxy /rpc/* e /api/auth/*\n+ GET /api/health)"]
            OrpcClient["@orpc/client + TanStack Query"]
            Start --- OrpcClient
        end

        Contracts["packages/contracts\n(@orpc/contract + Zod v4)"]

        subgraph Api["apps/api (Docker — Rede Interna IPv6 | Clean Arch)"]
            Main["src/main/ (Composition Root)\nFastify plugins separados:\n/rpc/* (@orpc/server/fastify)\n/api/auth/* (Better Auth)"]
            Features["features/<feature>/\ninfra → app → domain"]
            Main --- Features
        end

        OrpcClient -. "Tipos do contrato" .- Contracts
        Main -. "Implementa contrato" .- Contracts
    end

    DB[("PostgreSQL\n(Docker em Dev | Railway em Prod)")]

    UI <-->|"Mesma origem: SSR, /rpc/* e /api/auth/*"| Start
    Start <-->|"Rede interna IPv6 (oRPC + Better Auth + cookies + x-request-id)"| Main
    Features <-->|"Repositórios Drizzle"| DB
    Main <-->|"Sessões Better Auth"| DB
```

---

## 2. Stack Definida (Camada por Camada)

### 2.1 Linguagem e Validação — TypeScript End-to-End + Zod v4
- **TypeScript:** única linguagem em todo o projeto (frontend, backend, contratos, migrations e testes).
- **Zod v4:** versão padronizada em todo o monorepo ([ADR-013](./05-adrs/ADR-013-zod-validacao-contratos.md)), exigida para interoperabilidade plena com `@orpc/zod` e `better-auth`.

### 2.2 Monorepo e Gerenciador de Pacotes — Turborepo + pnpm
- **Turborepo:** orquestra grafo e cache de tarefas (`build`, `test`, `arch`, `//#check`).
- **pnpm:** workspaces (`pnpm-workspace.yaml`) com resolução estrita. Executa exclusivamente dentro dos containers Docker.

### 2.3 Comunicação Frontend ↔ Backend — oRPC v1 (`^1.x`) Contract-First + Proxy Same-Origin
- **`packages/contracts` (`@orpc/contract ^1.x` + Zod v4):** define inputs, outputs, o erro base **`VALIDATION_FAILED: { status: 400 }`** e os códigos de erro de domínio via `.errors({ <CODE>: { status } })`, exportando também o union type **`ApiErrorCode`** para travar traduções pt-BR em tempo de compilação no frontend ([ADR-010](./05-adrs/ADR-010-comunicacao-orpc-contract-first.md)). Falhas de validação Zod são convertidas via interceptor `onError` para `VALIDATION_FAILED` (`400`) com `details`.
- **Backend (`@orpc/server/fastify`):** o `RPCHandler` é montado em `/rpc/*` dentro de um **plugin Fastify encapsulado** (`fastify.register`), separado do plugin de `/api/auth/*` para evitar que `addContentTypeParser('*')` interfira no body parser do Better Auth. Limite de tamanho de payload é aplicado no proxy e no plugin oRPC.
- **Documentação OpenAPI em dev ([ADR-017](./05-adrs/ADR-017-ui-v1-tailwind-tema-motion-reorder-e-openapi-dev.md)):** `OpenAPIHandler` + **Scalar** (somente core MIT, sem recursos pagos Cloud/Enterprise) montado em `/docs` **exclusivamente quando `APP_ENV === 'development'`** (desabilitado em `staging` e `production`).
- **Proxy Same-Origin no TanStack Start ([ADR-015](./05-adrs/ADR-015-autenticacao-better-auth-e-proxy-same-origin.md)):** o navegador sempre chama `/rpc/*` e `/api/auth/*` na origem pública (URL relativa `""`), encaminhados para `API_INTERNAL_URL` com allowlist estrita, `redirect: 'manual'`, `getSetCookie()`, validação CSRF em mutations e propagação do IP real do cliente e `x-request-id`.
- **Contingência:** **tRPC** permanece registrado apenas como fallback caso haja bloqueio técnico comprovado.

#### Catálogo Preliminar de Procedures oRPC (`packages/contracts`)

| Namespace | Procedure | Acesso | Input Principal | Output / Comportamento |
| --- | --- | :---: | --- | --- |
| `auth` | `auth.getEnabledProviders` | Público | — | `{ google: boolean, github: boolean }` |
| `lists` | `lists.list` | Autenticado | — | `ListSummary[]` (ordenadas por `position`, com contadores) |
| `lists` | `lists.create` | Autenticado | `{ title, color?, illustration? }` | `ListOutput` |
| `lists` | `lists.update` | Autenticado | `{ listId, title?, color?, illustration? }` | `ListOutput` |
| `lists` | `lists.reorder` | Autenticado | `{ orderedListIds }` (máx. 200) | `{ ok: true }` |
| `lists` | `lists.delete` | Autenticado | `{ listId }` | `{ ok: true }` |
| `tasks` | `tasks.listByList` | Autenticado | `{ listId, status?, priority? }` | `TaskOutput[]` (ordenadas por `position`) |
| `tasks` | `tasks.create` | Autenticado | `{ listId, title, description?, priority?, dueDate? }` | `TaskOutput` |
| `tasks` | `tasks.update` | Autenticado | `{ taskId, title?, description?, priority?, dueDate? }` | `TaskOutput` |
| `tasks` | `tasks.toggleStatus` | Autenticado | `{ taskId }` | `TaskOutput` |
| `tasks` | `tasks.reorder` | Autenticado | `{ listId, orderedTaskIds }` (máx. 500) | `{ ok: true }` |
| `tasks` | `tasks.delete` | Autenticado | `{ taskId }` | `{ ok: true }` |

*(As rotas de sessão/cadastro/login/OAuth continuam nativas do Better Auth em `/api/auth/*`.)*

### 2.4 Diagramas de Sequência Críticos

#### Fluxo 1 — Login Social (OAuth Google/GitHub) via Proxy Same-Origin

```mermaid
sequenceDiagram
    actor User as Navegador
    participant Web as apps/web (TanStack Start Proxy)
    participant API as apps/api (Fastify + Better Auth)
    participant OAuth as Google / GitHub

    User->>Web: POST /api/auth/sign-in/social (mesma origem)
    Web->>API: Forward p/ API_INTERNAL_URL (redirect: 'manual', X-Forwarded-* de APP_URL, IP real)
    API-->>Web: 200/302 + Set-Cookie (state/PKCE) + URL do provedor
    Web-->>User: Repassa status + todos headers via getSetCookie()
    User->>OAuth: Autoriza acesso no provedor
    OAuth-->>User: Redirect p/ APP_URL/api/auth/callback/<provider>?code=...&state=...
    User->>Web: GET /api/auth/callback/<provider>?code=...&state=...
    Web->>API: Forward com cookies (Pino mascara code/state no log!)
    API->>OAuth: Troca code por token e perfil
    API-->>Web: 302 p/ / + múltiplos Set-Cookie (sessão HttpOnly)
    Web-->>User: Repassa 302 + todos Set-Cookie via getSetCookie()
```

#### Fluxo 2 — Chamada oRPC em SSR (Loader) vs. Navegador

```mermaid
sequenceDiagram
    actor User as Navegador
    participant Web as apps/web (TanStack Start + Nitro)
    participant API as apps/api (Fastify + oRPC)

    Note over User,API: Caminho A — Carga inicial SSR (QueryClient novo por requisição)
    User->>Web: GET /lists/123 (Cookie de sessão)
    Web->>API: oRPC direto via API_INTERNAL_URL (repassa Cookie + x-request-id)
    API-->>Web: JSON tipado + x-request-id (401 -> redirect /sign-in; 5xx -> ErrorBoundary)
    Web-->>User: HTML SSR hidratado + estado TanStack Query + APP_ENV via __root.tsx

    Note over User,API: Caminho B — Interação no cliente (Mutation otimista)
    User->>Web: POST /rpc/tasks/toggleStatus (mesma origem, Cookie automático)
    Web->>Web: Valida Origin === APP_URL + MIME base application/json (ou body vazio)
    Web->>API: Forward p/ API_INTERNAL_URL (Cookie + IP sobrescrito de x-real-ip + x-request-id)
    API-->>Web: TaskOutput + x-request-id
    Web-->>User: Resposta tipada + atualização/invalidação no TanStack Query
```

### 2.5 Frontend — TanStack Start (`nitro/vite` v3) + Redact + Query + shadcn/ui (Base UI) + Motion
- **TanStack Start (React) + plugin `nitro()` (`nitro/vite` v3):** roteamento file-based fortemente tipado, SSR e build standalone de produção via **Nitro** (`.output/server/index.mjs`, copiando apenas `.output/` sem `node_modules` no estágio final, escutando em `HOST='::'`, `PORT`, com `SIGTERM` limpo e rota própria leve `GET /api/health` que não depende da API).
- **Regra anti-`VITE_*`:** proibido usar variáveis `VITE_*` dependentes de ambiente (como `VITE_APP_ENV`), para que a imagem `web:<sha>` seja 100% imutável entre `staging` e `production`. O selo de homologação lê `process.env.APP_ENV` no loader SSR do `__root.tsx`, e o cliente browser usa URL relativa `""`.
- **TanStack Redact (`@tanstack/redact`):** runtime cliente enxuto com **feature flag de segurança `ENABLE_REDACT`** (`vite.config.ts` autocontido em `apps/web/`, mantendo `preset: 'full'`), oferecendo fallback imediato de 1 linha para React padrão caso algum edge case com `@base-ui/react` apareça ([ADR-003](./05-adrs/ADR-003-frontend-tanstack-start-redact-shadcn-motion.md)).
- **TanStack Query (`@tanstack/react-query` + `@orpc/tanstack-query`):** `QueryClient` instanciado **por requisição no SSR**, pré-carregamento em loaders, invalidação sincronizada e *optimistic updates*.
- **shadcn/ui (Base UI — `@base-ui/react`) + Tailwind CSS v4:** inicializado com `--base base` (sem Radix UI), toast nativo **`@base-ui/react/toast`**, tema claro/escuro/sistema sem flash, **shadcn-first** e **componentização máxima** verificada por lint. Para links com aparência de botão, usar sempre `<Link className={buttonVariants(...)}>` (nunca `<Button render={<Link />} nativeButton={false}>`).
- **Motion (`motion.dev` core MIT — proibido Motion+ pago):** animações em listas/tarefas e drag-and-drop com `<Reorder.Group>` / `<Reorder.Item>` + `<MotionConfig reducedMotion="user">`; overlays (`Dialog`, `Sheet`, `Select`, `DropdownMenu`) usam transições CSS nativas do Base UI.

### 2.6 Backend — Fastify + Better Auth + Drizzle ORM + PostgreSQL
- **Fastify (`>= 5.12.1`):** escuta em `host: '::'` (obrigatório na rede interna IPv6 da Railway), `trustProxy: ['loopback', 'linklocal', 'uniquelocal']`, plugins separados para `/rpc/*` e `/api/auth/*`, e `@fastify/rate-limit` simples em `/rpc/*`.
- **Build e Execução da API (`apps/api`):**
  - Desenvolvimento: **`tsx watch`** sobre **Node 24 LTS (`>= 24.16`)**.
  - Produção: **`tsdown`** (ou `vp pack`) com **entrypoints explícitos** (`src/main/server.ts` → `dist/main/server.js`, `src/shared/infra/db/migrate.ts` → `dist/db/migrate.js`), mantendo `pino` externo (evita quebra do `thread-stream`) e empacotando `@todolist/contracts` internamente.
  - Migrations em produção: **`node dist/db/migrate.js`** (via `drizzle-orm/node-postgres/migrator`, caminho `./migrations` ancorado em `WORKDIR /app`, sem `drizzle-kit` na imagem final).
- **Better Auth (`>= 1.6.11`) + Drizzle (`provider: "pg"`):** e-mail/senha + Google/GitHub condicionais (validando par `ID`+`SECRET` juntos), `account.accountLinking: { enabled: true, disableImplicitLinking: true }`, `useSecureCookies: env.APP_URL.startsWith('https://')`, `trustedProxyHeaders: true`, sessão `7d` (`updateAge: 1d`, `cookieCache` desligado na v1) e sem envio de e-mail na v1.

### 2.7 Qualidade — Vite+ (`vp`), `dependency-cruiser` e Stryker
- **Vite+ (`vite-plus` MIT):** `vp check` / `vp lint` / `vp fmt` executados **uma única vez na raiz** (`//#check` no `turbo.json`, pois `vp lint` em monorepo ignora configs aninhados; sem instalar `oxlint-tsgolint` separado, já incluso no `vite-plus`). `apps/web/vite.config.ts` permanece 100% autocontido para não quebrar `turbo prune --docker`.
- **`dependency-cruiser`:** executado por workspace (`apps/api` e `apps/web`, cada um com seu `tsconfig.json`).
- **Stryker leve:** PoC de 15 min no fim da Etapa 1 dentro do Docker para validar compatibilidade com `vite-plus` ([ADR-023](./05-adrs/ADR-023-value-objects-seletivos-stryker-e-cd-ghcr-railway.md)).

---

## 3. Arquitetura de Código: Clean Architecture + Feature-Based

Conforme registrado no [ADR-009](./05-adrs/ADR-009-arquitetura-clean-arch-feature-based.md) e [ADR-019](./05-adrs/ADR-019-guardiao-arquitetura-e-object-calisthenics-backend.md):

### 3.1 Regra de Dependência no Backend (`apps/api`)

O **Composition Root** vive em **`apps/api/src/main/`** (camada mais externa, fora de `shared/` e `features/`), permitindo que `shared/` seja 100% agnóstico de features sem violar o `dependency-cruiser`:

```mermaid
flowchart LR
    Main["src/main/\n(Composition Root: app.ts, router.ts, server.ts)"] --> HTTP["features/*/infra/http\n(Procedures oRPC, Presenters, Map de Erros)"]
    Main --> Factories["features/*/infra/factories\n(Composição local / DI manual)"]
    HTTP --> Factories
    Factories --> UseCases["features/*/app/usecases"]
    Factories --> ReposImpl["features/*/infra/repositories\n(Drizzle + Mappers)"]
    ReposImpl -. "implementa" .-> Interfaces["features/*/app/interfaces"]
    UseCases --> Interfaces
    UseCases --> DTOs["features/*/app/dtos"]
    UseCases --> Domain["features/*/domain\n(Entities, VOs, Errors)"]
    ReposImpl --> Domain
```

### 3.2 Estrutura de Pastas do Backend (`apps/api`)

```text
apps/api/src/
├── main/                          # Composition Root (fora de shared/ e features/)
│   ├── app.ts                     # Instancia Fastify, plugins separados (/rpc/* e /api/auth/*), /health*
│   ├── router.ts                  # Combina procedures oRPC de todas as features
│   ├── server.ts                  # Listen em '::' + Graceful Shutdown (SIGTERM/SIGINT)
│   └── seed.ts                    # Entrypoint db:seed (chama auth.api.signUpEmail sem violar shared/)
├── features/
│   ├── lists/
│   │   ├── domain/
│   │   │   ├── entities/          # list.entity.ts (create + reconstitute)
│   │   │   ├── value-objects/     # list-title.vo.ts
│   │   │   └── errors/            # list-not-found.error.ts, invalid-list-*.error.ts
│   │   ├── app/
│   │   │   ├── dtos/              # create-list.dto.ts, list-summary.dto.ts
│   │   │   ├── interfaces/        # list-repository.interface.ts
│   │   │   └── usecases/          # create, list-user-lists, update, reorder, delete
│   │   └── infra/
│   │       ├── repositories/      # drizzle-list.repository.ts + mappers
│   │       ├── http/              # procedures oRPC + presenters + mapa de erros
│   │       └── factories/         # wiring explícito da feature
│   ├── tasks/
│   │   ├── domain/
│   │   │   ├── entities/          # task.entity.ts (create + reconstitute)
│   │   │   ├── value-objects/     # task-title.vo.ts, task-description.vo.ts
│   │   │   └── errors/            # task-not-found.error.ts, invalid-task-*.error.ts
│   │   ├── app/
│   │   │   ├── dtos/
│   │   │   ├── interfaces/        # task-repository.interface.ts, list-ownership-checker.interface.ts
│   │   │   └── usecases/          # create, list-by-list, update, toggle-status, reorder, delete
│   │   └── infra/
│   │       ├── repositories/      # drizzle-task.repository.ts + drizzle-list-ownership-checker.ts
│   │       ├── http/
│   │       └── factories/
│   └── auth/                      # Better Auth config, plugin Fastify e procedure getEnabledProviders
└── shared/                        # 100% agnóstico de features (verificado pelo dependency-cruiser)
    ├── domain/                    # DomainError base + UniqueId, UserId, Position
    ├── app/                       # Portas transversais mínimas
    └── infra/
        ├── http/                  # AuthenticatedContext, base oRPC builder, error utils, /health e /health/ready
        ├── logging/               # Pino (redação + serializer req.url OAuth + x-request-id)
        ├── db/                    # Pool pg (timeouts), Drizzle schema e migrator (migrate.ts)
        └── env/                   # Validação de env com Zod v4
```

### 3.3 Decisões de Design do Backend (`ADR-009` e `ADR-026`)

| Tópico | Decisão Adotada | Motivo |
| --- | --- | --- |
| **Classes vs. Funções** | **Classes** em entidades, Value Objects, `UseCases` (`execute(input)`) e repositórios; **funções puras** em `mappers`, `factories` e `procedures oRPC`; `type`/`interface` em DTOs e portas | Protege invariantes e casa com Object Calisthenics no núcleo sem criar classes artificiais na borda. |
| **Decorators** | **Zero decorators** (sem `@Injectable`, `@Entity`, `reflect-metadata`) | Composição 100% explícita e tipada em compilação, sem magia em runtime. |
| **DTOs** | `features/<feature>/app/dtos/` | Desacopla casos de uso de `packages/contracts` e facilita testes unitários puros. |
| **Presentation (Backend)** | Absorvida em `features/<feature>/infra/http/` | Evita 4ª camada redundante em API headless; `presenters`/`mappers` locais ficam em `infra/http/`. |
| **Injeção de Dependência** | Factories explícitas em `infra/factories/` + Composition Root em `src/main/` (sem singletons globais de `db`) | Zero mágica de IoC, 100% tipado, fácil de testar e respeita `shared-is-feature-agnostic`. |
| **Erros** | Exceções `DomainError` com `code` estável (em vez de `Result/Either`) → `.errors(...)` no `@orpc/contract` + tradução em `infra/http/` | Rollback automático em `db.transaction()` do Drizzle e métodos curtos (≤ 15 linhas). |
| **Patterns & Convenções** | Repository, Static Factory (`create`/`reconstitute`), `toSnapshot()`, Data Mapper, Port & Adapter, Test Data Builder; `kebab-case` com sufixo (`*.entity.ts`, `*.vo.ts`, `*.usecase.ts`, etc.) e **sem barrel files internos** no backend | Previsibilidade máxima para humanos e agentes, sem imports circulares nem patterns decorativos. |

### 3.4 Estrutura Feature-Based do Frontend (`apps/web`)

```text
apps/web/src/
├── routes/                        # Rotas file-based finas (/, /sign-in, /sign-up, /lists, /lists/$listId, /api/health, proxy)
├── features/
│   ├── home/
│   │   ├── components/            # HomeHeader (logo + botão "Entrar"), HomeHero, HomeFooter (colorido/animado)
│   │   └── index.ts               # Superfície pública da feature
│   ├── demo/
│   │   ├── components/            # DemoAppFrame (mini-app em largura reduzida + aviso de TTL/limites)
│   │   ├── hooks/                 # Adapter localStorage com Zod v4, TTL 7 dias e limites (5 listas / 20 tarefas)
│   │   └── index.ts               # Superfície pública da feature
│   ├── auth/
│   │   ├── components/            # AuthTabs (Entrar / Criar conta), SignInForm, SignUpForm, SocialButtons, AuthVisual
│   │   ├── hooks/                 # Hooks Better Auth (incluindo queryClient.clear() no logout)
│   │   └── index.ts               # Superfície pública da feature
│   ├── lists/
│   │   ├── components/            # ListGrid/Sidebar, ListCard (ilustração SVG hover + transição), ListForm, IllustrationPicker (15 SVGs), ColorPicker
│   │   ├── hooks/                 # Queries/mutations via WorkspaceDataSource (oRPC/TanStack Query ou Demo)
│   │   └── index.ts
│   └── tasks/
│       ├── components/            # TaskList (Motion Reorder + drag handle), TaskItem (propriedades coloridas), TaskFilters, EmptyState
│       ├── hooks/                 # Queries/mutations via WorkspaceDataSource (invalida orpc.lists.list.queryKey() via shared)
│       └── index.ts
└── shared/
    ├── components/
    │   ├── ui/                    # Primitivos shadcn/ui (Base UI, ≤150 linhas; compostos em ui/<comp>/index.ts)
    │   └── layout/                # AppShell por slots/props, ListCoverTransition, ThemeToggle, StagingBanner
    ├── illustrations/             # 15 ilustrações 2D SVG autorais animadas (1 arquivo ≤150 linhas por ilustração + registry.ts)
    ├── lib/                       # Cliente oRPC + queryKeys, WorkspaceDataSource (oRPC vs Demo), Better Auth, error-messages.ts, cn
    └── styles/                    # Tailwind CSS v4 + paleta vibrante CSS Awards + @custom-variant dark
```

**Regras de fronteira e design no frontend (`apps/web` — [ADR-017](./05-adrs/ADR-017-ui-v1-tailwind-tema-motion-reorder-e-openapi-dev.md), [ADR-027](./05-adrs/ADR-027-design-e-padroes-codigo-frontend.md) e [ADR-028](./05-adrs/ADR-028-direcao-visual-home-demo-ilustracoes-svg.md)):**
- **`routes/` sempre finos:** apenas `beforeLoad` (`401` → `/sign-in`; `5xx`/timeout → ErrorBoundary com retry), `loader` SSR, `searchParams` Zod e composição visual por slots/props — na rota `/`, compõe `home` + `demo` (fornecendo o `LocalStorageWorkspaceProvider`) + componentes de `lists` e `tasks` sem que uma feature importe outra!
- **Direção visual "CSS Awards" sem cara de IA:** interface colorida, expressiva e animada em todas as telas (Home, Auth e App), proibindo imagens fotorrealistas/AI-generated; todas as ilustrações são SVGs 2D autorais em `shared/illustrations/` (1 arquivo ≤ 150 linhas cada).
- **100% funcional e composição limpa:** zero class components e zero `React.FC`; `export function Component({ ... }: ComponentProps)` com **named exports**; sem `useEffect` para derivar estado; zero biblioteca de estado global (TanStack Query para server state, URL/Search Params para navegação/filtros, `useState` local para UI efêmera).
- **Componentização máxima (garantida no `vp lint`):** ≤ **150 linhas/arquivo**, ≤ **80 linhas/função `.tsx`**, ≤ **40 linhas/função `.ts`**, `max-depth: 2`, `max-params: 4` — **inclusive em `shared/components/ui/`** (não instalar o megacomponente `sidebar.tsx`; modularizar primitivos compostos maiores em `ui/<comp>/index.ts`).
- **Shadcn-first sobre Base UI (`@base-ui/react`):** `--base base` (regra `no-radix-ui`), toast nativo `@base-ui/react/toast`, `<Link className={buttonVariants(...)}>`, tokens semânticos Tailwind v4 + `cn()` + `cva` (nunca cores hardcoded), `<Field>` + Zod v4.
- **Nomenclatura e barrels:** arquivos em `kebab-case` 100% em inglês (`task-item.tsx`, `use-reorder-tasks.ts`, `task-item.spec.tsx`); `index.ts` permitido **apenas** em `features/<feature>/index.ts` e `shared/components/ui/<comp>/index.ts`.
- **Isolamento verificado pelo `dependency-cruiser`:** `no-cross-feature-imports`, `routes-only-import-feature-public-api`, `shared-is-feature-agnostic` e `no-circular`. Contadores da sidebar são sincronizados invalidando `orpc.lists.list.queryKey()` importado de `shared/lib/orpc.ts`.

---

## 4. Estrutura Definida do Monorepo

```text
todolist/
├── AGENTS.md                        # Regras e contexto rápido para agentes de IA
├── README.md                        # Entrada principal do projeto
├── .devcontainer/
│   ├── devcontainer.json            # Suporte nativo para Zed (OSS) e VS Code (fallback gratuito)
│   └── compose.devcontainer.yaml    # Override leve com serviço workspace (sem tmpfs para o parser do Zed)
├── docker/
│   ├── dev.Dockerfile               # Imagem base dev (Node + pnpm + UID/GID + chown mount points)
│   ├── api.Dockerfile               # Multi-stage prod apps/api (turbo prune + dist/db/migrate.js)
│   └── web.Dockerfile               # Multi-stage prod apps/web (turbo prune + Nitro .output/server)
├── compose.yaml                     # Serviços dev: deps, postgres, api, web, cli + perfil prod
├── compose.test.yaml                # Override de testes: postgres-test com tmpfs (isolado do Zed)
├── dev                              # Wrapper POSIX sh opcional (autodetecta host vs. container)
├── dev.ps1                          # Wrapper PowerShell equivalente para Windows
├── docs/                            # Documentação completa, ADRs (001–025), glossário e error-codes
├── package.json                     # Scripts raiz unificados (verify, check, arch, test, db:*, ui:add)
├── pnpm-workspace.yaml              # Workspaces pnpm (apps/* e packages/*)
├── turbo.json                       # Pipeline e cache (//#check na raiz + build/test/arch)
├── vite.config.ts                   # Regras centralizadas Vite+ (vp lint / vp fmt / vp test)
├── apps/
│   ├── web/                         # Frontend (vite.config.ts autocontido + nitro() + ENABLE_REDACT)
│   └── api/                         # Backend (Clean Arch + src/main/ + Drizzle + Better Auth)
└── packages/
    ├── contracts/                   # Contratos compartilhados oRPC (@orpc/contract + Zod v4)
    └── tsconfig/                    # Presets compartilhados de TypeScript (base, node, react)
```
