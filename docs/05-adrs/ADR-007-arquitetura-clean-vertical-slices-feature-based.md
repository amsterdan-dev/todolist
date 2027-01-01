# ADR-007: Clean Architecture, Feature-Based e DDD Irrestritos (Backend Go e Frontend TS)

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
O projeto serve simultaneamente como aplicação real em produção e base de um **curso didático de nível Pleno → Sênior**. Qualquer concessão à Regra da Dependência (como importar `pgx`/`sqlcgen` dentro de `usecase/` no backend, ou acoplar hooks/componentes de UI a DTOs OpenAPI, `localStorage`, Firebase SDK ou TanStack Router no frontend) comprometeria tanto o valor pedagógico quanto a testabilidade pura e o **mutation testing multi-camada**. Precisamos respeitar **Clean Architecture, Feature-Based e DDD irrestritamente**, mantendo Go 1.27 idiomático (sem burocracia Java) e React 19 100% funcional (sem classes).

## Decisão
1. **Backend (`apps/api`) — 4 Anéis Concêntricos + 3 Bounded Contexts Isolados (1 módulo `go.mod`):**
   - **Anel 1 — Shared Kernel & Domain (`internal/shared/{domainid,domainerr,clock,tx}` e `internal/features/{auth,lists,tasks}/domain/`):**
     - **100% puro** (zero `pgx`, `sqlcgen`, `net/http`, `chi`, `huma`, `firebase`, `os`, `log/slog`, `usecase`, `infra`, `platform`, `app` ou outras features; apenas `shared/domainid` importa `github.com/google/uuid`).
     - Contém Aggregates (`User`, `TodoList`, `TodoTask` com campos não-exportados e 2 fábricas obrigatórias `New*`/`Rehydrate*`), Value Objects imutáveis, Domain Policies (`ValidateForSession`, `EnsureWithinLimit`, `BuildReorderPlan`), erros próprios (`errors.go`) e **Write-Side Repository Ports** (`UserRepository`, `ListRepository`, `TaskRepository`).
   - **Anel 2 — Application / Use Cases (`internal/features/{auth,lists,tasks}/usecase/`):**
     - **100% puro** (importa apenas stdlib, o próprio `domain/` e `internal/shared/{domainid,domainerr,clock,tx}`; zero `pgx`, `sqlcgen`, `net/http`, `huma`, `chi`, `firebase`, `infra/`, `platform/`, `authctx` ou outras features).
     - Declara **Application / ACL / CQRS / Cross-Context Ports** no consumidor (`authuc.IdentityGateway`, `listsuc.TaskCountsReader`, `tasksuc.ListOwnershipChecker`), coordena transações atômicas via `tx.Transactor` e tempo via `clock.Clock`, e expõe structs explícitas de **Input/Output DTO** para a borda HTTP.
   - **Anel 3 — Interface Adapters & Platform (`internal/features/*/infra/{postgres,http,firebase}/` e `internal/platform/{config,db,httpapi,observability}/`):**
     - `infra/postgres` (`<f>pg`): implementa repositórios de domínio + queries CQRS sobre seu próprio subpacote privado `sqlcgen/` (1 arquivo SQL por tabela/feature; `db.RequireTx(ctx)`). Nunca importa `usecase/`, `infra/http`, `infra/firebase` ou `platform/httpapi`.
     - `infra/firebase` (`authfirebase`): Anti-Corruption Layer isolando o Firebase Admin SDK (`sdk_adapter.go` ~20 linhas) e satisfazendo `authuc.IdentityGateway` via tipagem estrutural.
     - `infra/http` (`<f>http`): rotas **Huma v2 + Chi**, DTOs HTTP (`*httpapi.CivilDateDTO`) e interfaces consumidoras mínimas de 1 método sobre os DTOs de `usecase/`. **Nunca** importa `domain/`, `infra/postgres` ou `infra/firebase`.
     - `platform/*`: infraestrutura técnica 100% agnóstica de features e sem Firebase SDK (`platform/db` nunca importa HTTP; `platform/httpapi` nunca importa DB).
   - **Anel 4 — Composition Root (`internal/app/` e `cmd/api/`):**
     - Único ponto autorizado a enxergar todas as features e adaptadores concretos: `app.go` (wiring explícito), `wiring_adapters.go` (`taskCountsAdapter` ligando `taskspg.TaskCountsQuery` a `listsuc.TaskCountsReader`, e `listsuc.CheckListOwnership` ligando a `tasksuc.ListOwnershipChecker`), `error_catalog.go`, `seed.go` e `architecture_test.go` (4 fitness functions).
   - **Convenção de pacotes sem colisão nem stutter:** `<f>domain`, `<f>uc`, `<f>pg`, `<f>http`, `authfirebase`.
   - **Guardião estático:** **15 regras `depguard`** no `golangci-lint` v2 (nunca desabilitadas em `*_test.go` nem `sqlcgen/`) + 4 fitness functions em `internal/app/architecture_test.go`.

2. **Frontend (`apps/web`) — Clean Architecture + Feature-Based + DDD Funcional (React 19 SSR-Safe):**
   - **Anel 1 — Shared Kernel & Feature Domain (`src/shared/kernel/` e `src/features/{auth,lists,tasks,demo}/domain/`):**
     - **100% puro** (zero React, TanStack, `@hey-api`, Firebase, `localStorage`, DOM, `new Date()`, `crypto.randomUUID()`, `ClassDeclaration`). Branded VOs (`UserId`, `ListId`, `TaskId`, `CivilDate`, `PaletteColor`, `IllustrationKey`), modelos `readonly`, funções puras de negócio e **portas segregadas** (`ListRepository`, `TaskRepository`, `AuthGateway`, `DemoStoragePort`).
   - **Anel 2 — Application (`src/features/{auth,lists,tasks,demo}/application/`):**
     - Hooks TanStack Query, `*QueryKeys` e `*QueryOptions(repo)` próprias e Providers de porta. Consome apenas `domain/` e `shared/kernel/` (nunca `infra/`, `shared/api/`, `localStorage`, Firebase SDK ou TanStack Router).
   - **Anel 3 — Infrastructure / ACL & UI (`src/features/*/infra/`, `src/features/*/ui/`, `src/shared/{api,server,i18n,components,illustrations,lib,styles}/`):**
     - `features/*/infra/` (barril interno `infra/index.ts` exclusivo para `src/app/`): adaptadores HTTP (ACLs sobre `src/shared/api/`), Firebase ACL (`features/auth/infra/`) e `BrowserStorageAdapter` (`features/demo/infra/`).
     - `features/*/ui/` (e `features/home/ui/`): componentes React 19 + Base UI + Motion puros, **sem TanStack Router** (recebem callbacks/slots das rotas), sem `infra/` nem `shared/api/`.
     - `features/<f>/index.ts`: barril público expondo apenas `domain` + `application` + `ui` (**nunca `infra/`**).
     - `src/shared/server/`: camada server-only do BFF (Proxy Same-Origin, CSRF, `X-Client-IP`, IAM single-flight, CSP nonce, `runtime-config`).
   - **Anel 4 — Composition Root & Routes (`src/app/`, `src/routes/`, `src/start.ts`, `src/router.tsx`):**
     - `src/app/` concentra o wiring (`container.ts`, `session-expiration.ts`, `error-catalog.ts`, `providers/app-providers.tsx`, `layout/authenticated-shell.tsx`) e a composição da Demo na Home (`src/app/demo/` com `DemoWorkspaceStore`, `demoListRepository`, `demoTaskRepository`, `ComposedDemoApp`), eliminando qualquer cross-feature import em `src/features/**`.
     - `src/routes/` são finos: loaders SSR (`ensureQueryData`) e injeção de navegação/slots nos workspaces.
   - **Guardião estático:** **20 regras `dependency-cruiser`** + regras Oxlint (`no-restricted-globals`, `no-restricted-syntax`, `no-restricted-imports`) no `pnpm exec vp check`.

## Consequências

### Positivas
- **Zero violações** à Regra da Dependência, ao isolamento entre features e aos limites de Bounded Context em todo o monorepo.
- Desbloqueia testes unitários 100% puros e **mutation testing multi-camada** (`gremlins` + `StrykerJS`) em `domain/`, `usecase/`/`application/`, `infra/` (ACLs/mappers/HTTP) e `shared/server/`.
- A Demo na Home (`src/app/demo/`) demonstra Clean Architecture / Ports & Adapters ao vivo, reutilizando exatamente a mesma UI e hooks de `lists` e `tasks` sobre outra implementação de `ListRepository`/`TaskRepository`.

### Trade-offs e Pontos de Atenção
- Requer mapeadores explícitos entre DTOs HTTP (`infra/http`, `@hey-api`), rows SQL (`sqlcgen`) e modelos de domínio (`New*`/`Rehydrate*`) — custo pequeno e direto em um TodoList de 3 contextos, pago com sobra em clareza, manutenibilidade e qualidade de curso.

## Valor Didático (Curso)
É a vitrine arquitetural do curso: ensina Clean Architecture, Feature-Based e DDD **de verdade** (sem atalhos nem overengineering) tanto em Go 1.27 quanto em TypeScript/React 19, com 15 regras `depguard`, 20 regras `dependency-cruiser` e 4 fitness functions garantindo que a arquitetura jamais apodreça.
