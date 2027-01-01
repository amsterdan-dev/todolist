# Glossário — Linguagem Ubíqua do Projeto

Este documento padroniza a tradução entre os termos de negócio/curso (**português**) e os identificadores usados no código (**inglês**), conforme [ADR-017](./05-adrs/ADR-017-fluxo-git-idioma-seed-e-glossario.md).

> **Regra:** Código-fonte (arquivos, pacotes, structs, funções, casos de uso, rotas, tabelas e testes) é escrito **100% em inglês**. Documentação, ADRs e explicações do curso são escritos em **português (`pt-BR`)**.

---

## 1. Autenticação e Usuários (`Auth`)

| Termo (Português) | Código (Inglês) | Definição |
| --- | --- | --- |
| Usuário | `authdomain.User` (`users.id TEXT` = Firebase UID) | Aggregate Root de identidade no Bounded Context `auth`, com `NewUser`/`RehydrateUser`/`SyncProfile`, espelhado em `users` (`email` em índice não-único). |
| Identidade verificada | `authdomain.VerifiedIdentity` | VO imutável traduzido pela ACL `auth/infra/firebase` a partir do `idToken` do Firebase. |
| Gateway de identidade (Back) | `authuc.IdentityGateway` (`auth/infra/firebase`) | Porta de aplicação satisfeita pela ACL `authfirebase` (`sdk_adapter.go` ~20 linhas, `VerifyIDTokenAndCheckRevoked`, timeout `6s` separando `401` de `503`). |
| Gateway de autenticação (Front) | `AuthGateway` (`features/auth/domain`) | Porta segregada do frontend implementada por `createFirebaseAuthGateway({ sdk, sessionApi })` em `features/auth/infra/`. |
| Contexto autenticado HTTP | `internal/shared/authctx` | Helper puro (`WithUserID`/`UserID`) usado apenas em `infra/http` e `platform/httpapi` (incluindo `httprate`). |
| Sessão | Firebase Session Cookie (`todolist_session` `HttpOnly`) | Cookie `HttpOnly` fixo de 7 dias emitido em `POST /api/auth/session` após `ValidateForSession` (`auth_time <= 5 min`). |
| Emulador local | `firebase-auth` (`FIREBASE_AUTH_EMULATOR_HOST`, `firebase.json`) | Container Docker Node puro com Firebase Auth Emulator (`0.0.0.0:9099`) para dev, testes e CI 100% offline. |
| Cadastrar-se / Entrar / Sair | `SignUp` / `SignIn` / `SignOut` | Fluxos `/sign-up`, `/sign-in` e `POST /api/auth/sign-out` idempotente (+ `signOutFirebaseIfInitialized()` + `queryClient.clear()`). |
| Proxy mesma origem | `SameOriginProxy` (`src/shared/server/` → `/api/$`) | BFF server-only com allowlist de headers (removendo `x-serverless-authorization`), Cloud Run IAM OIDC single-flight, `X-Client-IP` rightmost, CSRF fail-closed e `src/start.ts` CSP nonce. |

---

## 2. Listas (`Lists`)

| Termo (Português) | Código (Inglês) | Definição |
| --- | --- | --- |
| Lista | `listsdomain.TodoList` (API: `lists`) | Aggregate Root puro pertencente a um único `domainid.UserID`, com `NewTodoList` e `RehydrateTodoList`. |
| Identificador da lista | `domainid.ListID` (`struct { value uuid.UUID }`) | Struct imutável baseada em `uuid.NewV7()` em `internal/shared/domainid/` (no front: Branded `ListId` em `src/shared/kernel/`). |
| Cor / Ilustração da lista | `listsdomain.Color` / `listsdomain.Illustration` (`PaletteColor` / `IllustrationKey`) | 6 cores AA + **15 ilustrações 2D SVG autorais já na v1** animadas no hover e em `CoverTransitionOverlay` (`createPortal`). |
| Repositório de listas | `listsdomain.ListRepository` (Back) / `ListRepository` (Front) | Porta de domínio isolada falando apenas modelos de domínio (implementada por `listspg` no Back e `HttpListRepository` / `demoListRepository` no Front). |
| Leitor de contadores CQRS | `listsuc.TaskCountsReader` (`ListSummary`) | Porta de leitura CQRS atendida em `internal/app/wiring_adapters.go` por `taskCountsAdapter` sobre `taskspg.TaskCountsQuery` (zero `LEFT JOIN` cross-table). |
| Demo interativa (Home) | `DemoWorkspaceStore` + `ComposedDemoApp` (`src/app/demo/`) | Composição da Demo na Home (`/`) via `ListRepository`/`TaskRepository` sobre `DemoStoragePort` (`BrowserStorageAdapter` com fallback em memória), TTL 7d e limites 5/20 (`DemoPolicy`). |
| Casos de uso de listas | `CreateList`, `ListUserLists`, `GetListByID`, `UpdateList`, `ReorderLists`, `DeleteList`, `CheckListOwnership` | 7 UseCases puros em `listsuc` (teto 200 no `Create` e `Reorder` via `EnsureWithinLimit` / `BuildReorderPlan`). |

---

## 3. Tarefas (`Tasks`)

| Termo (Português) | Código (Inglês) | Definição |
| --- | --- | --- |
| Tarefa | `tasksdomain.TodoTask` (API: `tasks`) | Aggregate Root puro ligado a `TodoList` apenas por `domainid.ListID`, com `NewTodoTask` e `RehydrateTodoTask` (validando `completed <=> completedAt != nil`). |
| Identificador da tarefa | `domainid.TaskID` (`struct { value uuid.UUID }`) | Struct imutável baseada em `uuid.NewV7()` em `internal/shared/domainid/` (no front: Branded `TaskId` em `src/shared/kernel/`). |
| Estado / Prioridade | `tasksdomain.Status` / `tasksdomain.Priority` | Enums fechados (`pending`/`completed` e `low`/`medium`/`high`). |
| Data civil de vencimento | `tasksdomain.CivilDate` (domínio) / `httpapi.CivilDateDTO` (HTTP) | Data `YYYY-MM-DD` 100% pura stdlib no domínio; DTO nullable na borda HTTP; classificação determinística `classifyTaskDueDate` via cookie `tz` no frontend. |
| Repositório de tarefas | `tasksdomain.TaskRepository` (Back) / `TaskRepository` (Front) | Porta de domínio isolada (implementada por `taskspg` no Back e `HttpTaskRepository` / `demoTaskRepository` no Front). |
| Verificador de posse da lista | `tasksuc.ListOwnershipChecker` | Porta cross-context satisfeita por `listsuc.CheckListOwnership` compartilhando a mesma `pgx.Tx` via `ctx` (zero import `tasks → lists`). |
| Casos de uso de tarefas | `CreateTask`, `ListTasksByList`, `UpdateTask`, `ToggleTaskStatus`, `ReorderTasks`, `DeleteTask` | 6 UseCases puros em `tasksuc` (teto 500 no `Create` e `Reorder`). |

---

## 4. Arquitetura, Contratos, Testes, Mutação e Operação

| Termo (Português) | Código (Inglês) | Definição |
| --- | --- | --- |
| Shared Kernel | `internal/shared/` (Go) / `src/shared/kernel/` (TS) | Núcleo mínimo 100% puro compartilhado entre Bounded Contexts (`domainid`, `domainerr`, `clock`, `tx`, `authctx`; Branded VOs, `DomainError`, `Clock`/`IdGenerator`). |
| Composition Root | `internal/app/` (Go) / `src/app/` (TS) | Único anel autorizado a conectar todas as features, adaptadores concretos, catálogos de erro e composição da Demo. |
| Transação canônica | `tx.Transactor` (`WithinTx`) + `db.RequireTx(ctx)` | Abstração pura de transação implementada por `db.PostgresTransactor` (`SET LOCAL lock_timeout`/`statement_timeout` + rollback `WithoutCancel`) sem vazar `pgx.Tx` em `usecase/`. |
| Reconstituição de agregado | `RehydrateUser` / `RehydrateTodoList` / `RehydrateTodoTask` | Fábrica dedicada à hidratação a partir do repositório sem gerar novo UUIDv7 e validando invariantes estruturais. |
| Erro semântico de domínio | `domainerr.Error{Code, Kind, Message}` | Valor Go sem HTTP status, mapeado exaustivamente por `httpapi.MapDomainError` para `ApiProblemDetails` (RFC 9457). |
| SQL isolado por feature | `sqlc` (`db/queries/{auth,lists,tasks}.sql` → `features/*/infra/postgres/sqlcgen/`) | 3 blocos `sqlc.yaml` independentes com autonomia estrita de tabelas SQL. |
| Contrato OpenAPI | `contracts/openapi.json` → `apps/web/src/shared/api/gen/` | OpenAPI 3.1 (`--export-openapi`) consumido exclusivamente em `features/*/infra/` e `src/app/` atrás de ACLs. |
| Guardiões arquiteturais | `depguard` (15+ regras) + `architecture_test.go` / `dependency-cruiser` (20 regras) | Fitness functions estáticas e executáveis travando Clean Architecture, Feature-Based e DDD no CI. |
| Transator fake de teste | `FakeTransactor` (stateful) | Dublê de teste em memória com snapshot/rollback real e verificação `inTx` que permite testes unitários e mutação nos `usecase/`. |
| Teste de mutação (Go / TS) | `gremlins@v0.10.0` (`.gremlins.yaml`) / `StrykerJS v10.x` (`stryker.config.mjs`) | Mutation testing multi-camada (além do `domain/`) open source (Apache-2.0) rodando 100% no Docker e nos jobs `api-mutation` / `web-mutation`. |
| Projetos Vitest | `unit` (Node) / `ui` (`jsdom` + `vitest-axe`) / `ssr` (Nitro standalone) | 3 suítes complementares no frontend com cobertura `v8` por glob (`perFile: true`) e `vitest.stryker.config.ts` isolado. |
| Migrator / Banco / Deploy | `/api --migrate` (`goose.NewProvider` + `PostgresSessionLocker`) / **Neon** / **GHCR `@sha256:...`** → **Cloud Run `us-east1`** | Migrations sobre `DATABASE_DIRECT_URL` em Cloud Run Job + deploy e promoção imutáveis por digest criptográfico. |
| Semeadura / Encerramento | `internal/app/seed.go` (`--seed`) / `GracefulShutdown` (`8s`) | Seed determinístico orquestrando `authfirebase`+`listsuc`+`tasksuc` (bloqueado em prod) e drenagem limpa no `SIGTERM`. |
