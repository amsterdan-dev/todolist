# 02 — Domínio e Dados

Este documento define o modelo completo de **DDD estratégico e tático** aprovado para a **v1** (**3 Bounded Contexts:** `auth`, `lists`, `tasks`), incluindo Shared Kernel puro (`internal/shared/`), Aggregates com fábricas `New*` vs. `Rehydrate*`, Value Objects imutáveis, Domain Policies, portas de repositório/CQRS/ACL, transação canônica (`tx.Transactor` + `db.RequireTx`) e persistência no **PostgreSQL 18 (Neon)** com **`pgx/v5` + 3 pacotes `sqlc` isolados + `goose`**.

> Decisões formalizadas em [ADR-006](./05-adrs/ADR-006-postgresql-neon-pgx-sqlc-e-goose.md), [ADR-007](./05-adrs/ADR-007-arquitetura-clean-vertical-slices-feature-based.md), [ADR-008](./05-adrs/ADR-008-modelo-dominio-list-task-e-reordenacao.md), [ADR-011](./05-adrs/ADR-011-design-e-padroes-codigo-backend-go.md) e [ADR-013](./05-adrs/ADR-013-direcao-visual-home-demo-ilustracoes-svg.md).

---

## 1. Visão Geral do Modelo de Dados (v1)

```mermaid
erDiagram
    USERS ||--o{ LISTS : "possui (ON DELETE CASCADE)"
    LISTS ||--o{ TASKS : "contém (ON DELETE CASCADE)"

    USERS {
        text id PK "Firebase UID (chave canônica, string opaca até 128 chars)"
        text email "NOT NULL (índice não-único — evita 23505 se UID mudar no Firebase)"
        text name "NOT NULL (preservado no UPSERT via COALESCE/NULLIF)"
        timestamptz created_at "UTC"
        timestamptz updated_at "UTC"
    }

    LISTS {
        uuid id PK "UUIDv7 (domainid.ListID)"
        text user_id FK "Ref: users.id (domainid.UserID)"
        varchar title "1..80 runas UTF-8 (trim)"
        varchar color "slate|blue|emerald|amber|rose|violet"
        varchar illustration "Enum fechado de 15 ilustrações SVG 2D"
        integer position "CHECK (position >= 0) — índice NÃO-ÚNICO"
        timestamptz created_at "UTC"
        timestamptz updated_at "UTC"
    }

    TASKS {
        uuid id PK "UUIDv7 (domainid.TaskID)"
        uuid list_id FK "Ref: lists.id (domainid.ListID)"
        varchar title "1..160 runas UTF-8 (trim)"
        text description "Opcional, até 1000 runas UTF-8"
        varchar status "pending|completed (tasksdomain.Status)"
        varchar priority "low|medium|high (tasksdomain.Priority)"
        date due_date "Opcional — data civil pura (tasksdomain.CivilDate / YYYY-MM-DD)"
        timestamptz completed_at "Opcional (UTC; invariante completed <=> completed_at != null)"
        integer position "CHECK (position >= 0) — índice NÃO-ÚNICO"
        timestamptz created_at "UTC"
        timestamptz updated_at "UTC"
    }
```

> **Autonomia de tabelas SQL por Bounded Context:** `auth.sql` acessa exclusivamente `users`; `lists.sql` acessa exclusivamente `lists` (**sem `LEFT JOIN tasks`**); `tasks.sql` acessa exclusivamente `tasks` (incluindo `TaskCountsQuery`). Essa regra é travada por `TestSQLQueriesRespectFeatureTableOwnership` em `internal/app/architecture_test.go`.

---

## 2. Shared Kernel Puro (`internal/shared/`) e 3 Bounded Contexts

Todos os pacotes do **Anel 1 (`internal/shared/` e `internal/features/*/domain/`)** e do **Anel 2 (`internal/features/*/usecase/`)** são **100% livres** de `pgx`, `sqlcgen`, `net/http`, `chi`, `huma` e `firebase` (travado no `.golangci.yaml` com regras `depguard` em `list-mode: strict`):

- **`internal/shared/domainid` (único pacote do núcleo com `github.com/google/uuid`):** structs imutáveis de campo único não-exportado — `UserID{value string}` (`1..128` trim → `INVALID_USER_ID`), `ListID{value uuid.UUID}` e `TaskID{value uuid.UUID}` (`New*` via `uuid.NewV7()`, `Parse*`, `*FromUUID` rejeitando `uuid.Nil` → `INVALID_ID`, `UUID()`, `String()`, `IsZero()`, `Equal()`). Estados inválidos são irrepresentáveis em compilação.
- **`internal/shared/domainerr`:** `Error{Code, Kind, Message}` com `Kind` puramente semântico (`KindInvalidInput`, `KindUnauthenticated`, `KindForbidden`, `KindNotFound`, `KindUnavailable`) — **zero status HTTP no domínio** — e `BaseErrorCodes()` (`INVALID_ID`, `INVALID_USER_ID`, `INVALID_POSITION`).
- **`internal/shared/clock`:** interface `Clock { Now() time.Time }` + `System{}`, `Fixed(t)` e `Func(fn)` (sempre `.UTC()`).
- **`internal/shared/tx`:** interface pura `Transactor { WithinTx(ctx context.Context, fn func(ctx context.Context) error) error }`.
- **`internal/shared/authctx`:** `WithUserID` / `UserID` / `MustUserID` sobre `context.Context` (consumido **apenas** em `infra/http` e `platform/httpapi`, nunca em `domain/` ou `usecase/`).

> **Regra obrigatória de todos os Aggregates:** campos 100% não-exportados; timestamps normalizados em `.UTC()`; **duas fábricas obrigatórias** — `New*` (criação de novo agregado com geração de UUIDv7 e defaults) e `Rehydrate*` (reconstituição pelo repositório validando invariantes estruturais sem gerar novo ID).

---

### 2.1 Bounded Context `auth` (`internal/features/auth/domain` — `package authdomain`)

- **Aggregate Root `User`:** `id domainid.UserID`, `email Email`, `displayName DisplayName`, `createdAt`, `updatedAt`.
  - **Fábricas:** `NewUser(id, email, displayName, now)` e `RehydrateUser(UserSnapshot)`.
  - **Comportamento:** `SyncProfile(email, requestedName, claimName, now)` — atualiza e-mail, preserva `displayName` existente quando `requestedName` vier vazio e aplica fallback determinístico se necessário.
- **Value Objects:**
  - `Email` (`ParseEmail` — trim, formato básico válido, `<= 320` chars, erro `INVALID_EMAIL`);
  - `DisplayName` (`NewDisplayName` — trim, `1..80` runas UTF-8, erro `INVALID_DISPLAY_NAME`);
  - `AuthProvider` (`password`, `google.com`, `github.com`);
  - `VerifiedIdentity` (VO imutável traduzido pela ACL `auth/infra/firebase`: `userID`, `email`, `claimName`, `emailVerified`, `provider`, `authTime`).
- **Domain Policies (`policy.go`):** `MaxAuthAge = 5 * time.Minute`, `SessionTTL = 7 * 24 * time.Hour`, `ValidateForSession(identity, now)` (exige `auth_time <= 5m`, `email_verified` para `google.com` → `EMAIL_NOT_VERIFIED`, e `email != ""` para todos) e `ResolveDisplayName(requestedName, identity)` (fallback `requestedName` → `claimName` → local-part do e-mail truncado em 80 runas).
- **Repository Port (`repository.go`):** `UserRepository` (`FindByID` retornando sentinela `ErrUserNotFound`, `Upsert`).

---

### 2.2 Bounded Context `lists` (`internal/features/lists/domain` — `package listsdomain`)

- **Aggregate Root `TodoList`** *(nunca contém `[]TodoTask` nem contadores de leitura)*:

| Atributo (Domínio) | Tipo Go | Restrições e Regras |
| --- | --- | --- |
| `id` | `domainid.ListID` | Struct imutável UUIDv7 (`NewListID`); rejeita `uuid.Nil`. |
| `userID` | `domainid.UserID` | Struct imutável (Firebase UID dono da lista). |
| `title` | `listsdomain.Title` | `strings.TrimSpace`, **1 a 80** runas UTF-8 (`INVALID_LIST_TITLE`). |
| `color` | `listsdomain.Color` | Enum fechado AA (`slate`, `blue`, `emerald`, `amber`, `rose`, `violet`). Padrão: `slate`. |
| `illustration` | `listsdomain.Illustration` | Enum fechado de **15 ilustrações 2D SVG autorais já na v1** (`sunburst`, `botanical`, `wave`, `mountain`, `rocket`, `books`, `coffee`, `music`, `palette`, `compass`, `lightning`, `garden`, `city`, `paper-plane`, `stars`). Padrão: `sunburst`. |
| `position` | `listsdomain.Position` | Inteiro `>= 0` (`INVALID_POSITION`). |
| `createdAt` / `updatedAt` | `time.Time` | Timestamps UTC. |

- **Fábricas e comportamentos:** `NewTodoList`, `RehydrateTodoList`, `UpdateDetails(title, color, illustration, now)`, `UpdatePosition(position, now)`.
- **Domain Policies (`policy.go`):** `MaxListsPerUser = 200`, `EnsureWithinLimit(count)` (`LIST_LIMIT_REACHED`), `BuildReorderPlan(existing, requested)` (bijeção exata `0..N-1`, `<= 200`, `INVALID_LIST_REORDER`).
- **Repository Port (`repository.go`):** `ListRepository` (`LockOwnerOrdering`, `LockOwnerListIDs`, `Create`, `FindByIDAndOwner`, `FindAllByOwner`, `Update`, `SaveOrder`, `Delete`, `ExistsForOwner`).

---

### 2.3 Bounded Context `tasks` (`internal/features/tasks/domain` — `package tasksdomain`)

- **Aggregate Root `TodoTask`** *(ligado a `TodoList` exclusivamente por `domainid.ListID`)*:

| Atributo (Domínio) | Tipo Go | Restrições e Regras |
| --- | --- | --- |
| `id` | `domainid.TaskID` | Struct imutável UUIDv7 (`NewTaskID`); rejeita `uuid.Nil`. |
| `listID` | `domainid.ListID` | Struct imutável UUIDv7 da lista pai. |
| `title` | `tasksdomain.Title` | `strings.TrimSpace`, **1 a 160** runas UTF-8 (`INVALID_TASK_TITLE`). |
| `description` | `*tasksdomain.Description` | Opcional; `TrimSpace` vazio vira `nil`; até **1.000** runas UTF-8 (`INVALID_TASK_DESCRIPTION`). |
| `status` | `tasksdomain.Status` | Enum fechado (`pending`, `completed`). Padrão: `pending`. |
| `priority` | `tasksdomain.Priority` | Enum fechado (`low`, `medium`, `high`). Padrão: `medium`. |
| `dueDate` | `*tasksdomain.CivilDate` | Data civil pura `YYYY-MM-DD` (**100% stdlib, sem Huma/JSON** — `INVALID_TASK_DUE_DATE`; borda HTTP usa `httpapi.CivilDateDTO`). |
| `completedAt` | `*time.Time` | UTC; invariante obrigatória `status == StatusCompleted <=> completedAt != nil`. |
| `position` | `tasksdomain.Position` | Inteiro `>= 0` (`INVALID_POSITION`). |
| `createdAt` / `updatedAt` | `time.Time` | Timestamps UTC. |

- **Fábricas e comportamentos:** `NewTodoTask`, `RehydrateTodoTask` (**valida obrigatoriamente `status == StatusCompleted <=> completedAt != nil`**), `Complete(now)` (idempotente), `Reopen(now)` (idempotente), `ToggleStatus(now)`, `UpdateDetails(title, description, priority, dueDate, now)` (`PUT`), `UpdatePosition(position, now)`.
- **Domain Policies (`policy.go`):** `MaxTasksPerList = 500`, `EnsureWithinLimit(count)` (`TASK_LIMIT_REACHED`), `BuildReorderPlan(existing, requested)` (bijeção exata `0..N-1`, `<= 500`, `INVALID_TASK_REORDER`).
- **Repository Port (`repository.go`):** `TaskRepository` (`LockListOrdering`, `LockListTaskIDs`, `Create`, `FindByID`, `FindByList`, `Update`, `SaveOrder`, `Delete`).

---

## 3. Regras de Negócio, Políticas Cross-Context e Decisão sobre Domain Events

1. **Ownership anti-enumeração (`404`):** toda operação em `lists` e `tasks` é escopada pelo `domainid.UserID` autenticado; recurso ausente ou de outro usuário retorna sempre **`404`** (`LIST_NOT_FOUND` / `TASK_NOT_FOUND`). Em `tasks`, o ownership da lista é verificado pela porta cross-context **`tasksuc.ListOwnershipChecker`**, atendida no Composition Root por `listsuc.CheckListOwnership` (compartilhando a mesma `pgx.Tx` via `ctx`, com **zero import entre `tasks` e `lists`**).
2. **Projeção CQRS `ListSummary` (sem `LEFT JOIN` cross-table):** `listsuc.ListUserLists` e `listsuc.GetListByID` combinam `ListRepository` com a porta CQRS **`listsuc.TaskCountsReader`**, atendida em `internal/app/wiring_adapters.go` por `taskCountsAdapter` sobre `taskspg.TaskCountsQuery` (1 query agrupada `WHERE list_id = ANY($1) GROUP BY list_id` usando o índice `(list_id, status)` — zero N+1 e zero SQL cross-table!).
3. **Integridade referencial (`ON DELETE CASCADE`) e FK `23503`:** exclusão física em cascata (`users → lists → tasks`); em `taskspg.Create`, violação de FK `23503` (`db.IsForeignKeyViolation`) vira `tasksdomain.ErrListNotFound` (`404`).
4. **Sem lista criada automaticamente no cadastro** e **sem Event Bus / Domain Events in-process na v1** (decisão YAGNI formal no [ADR-008](./05-adrs/ADR-008-modelo-dominio-list-task-e-reordenacao.md); evolução futura para Domain Events + Transactional Outbox é 100% aditiva sobre `tx.Transactor.WithinTx`).
5. **Atomicidade (`tx.Transactor` + `db.RequireTx(ctx)`) e Reordenação com Tetos Coerentes:**
   - Mesmos tetos no `Create` e no `Reorder`: **200 listas/usuário** (`LIST_LIMIT_REACHED`) e **500 tarefas/lista** (`TASK_LIMIT_REACHED`).
   - `tx.Transactor.WithinTx` (`db.PostgresTransactor`) define `SET LOCAL lock_timeout = '5s'`, `SET LOCAL statement_timeout = '15s'` e garante rollback defensivo via `context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)`.
   - `listspg` e `taskspg` exigem **`db.RequireTx(ctx)`** (fail-fast fora de transação) em todos os métodos com `pg_advisory_xact_lock` e no `SaveOrder` (subconsulta com dois `unnest` de 1 argumento atualizando `position` e `updated_at`).

---

## 4. Erros de Domínio (`internal/shared/domainerr` → `ApiProblemDetails`)

Erros previsíveis de negócio são valores Go de **`domainerr.Error{Code, Kind, Message}`** retornados por `domain/` e `usecase/` (zero `panic`, zero HTTP status no domínio). Em `internal/platform/httpapi.MapDomainError`, um mapeador exaustivo (`exhaustive`) converte `domainerr.Kind` para **`ApiProblemDetails` (RFC 9457, `application/problem+json`)** com status `400`/`401`/`403`/`404`/`503`, enquanto falhas JSON Schema do Huma v2 retornam **`422 Unprocessable Entity` (`VALIDATION_FAILED`)**. Todos os códigos são agregados em `internal/app/error_catalog.go` (verificado por `TestApiErrorCodeCatalogComplete`).

Consulte o catálogo completo em **[docs/error-codes.md](./error-codes.md)** e os termos PT ↔ EN em **[docs/glossary.md](./glossary.md)**.

---

## 5. Catálogo de Casos de Uso da v1 (`internal/features/*/usecase/`)

Todos os UseCases são **100% puros** (recebem apenas portas de domínio/aplicação, `tx.Transactor` e `clock.Clock` por construtor sem stutter, ex.: `listsuc.NewCreateList(listRepo, txManager, clk)`) e expõem structs explícitas de **Input/Output DTO** para `infra/http`.

### Feature `Auth` (`package authuc`)
1. **`CreateSession`** — chama `IdentityGateway.VerifyIDToken` (executando **`VerifyIDTokenAndCheckRevoked`** na ACL `authfirebase`), aplica `authdomain.ValidateForSession` (`auth_time <= 5m`, `email_verified` por provedor) e `ResolveDisplayName`, executa `UserRepository.Upsert` e cria Session Cookie de 7 dias.
2. **`GetCurrentUser`** — busca `User` via `UserRepository.FindByID`, traduzindo `ErrUserNotFound` para `UNAUTHORIZED` (`401`).
3. **`AuthenticateSession`** — valida o Session Cookie via `IdentityGateway.VerifySessionCookie` (separando `401` de `503`).
4. **`SignOut`** — idempotente: revoga sessões em *best-effort* quando o sujeito for extraível do cookie e sinaliza limpeza do cookie (`204`).

### Feature `Lists` (`package listsuc`)
1. **`CreateList`** — dentro de `tx.Transactor.WithinTx`, chama `LockOwnerOrdering`, valida `EnsureWithinLimit(200)`, cria via `listsdomain.NewTodoList` e persiste via `ListRepository.Create`.
2. **`ListUserLists`** — busca `FindAllByOwner` + `TaskCountsReader.CountByListIDs`, montando `[]ListSummaryOutput` (slice não-nil `make(..., 0, ...)`).
3. **`GetListByID`** — busca `FindByIDAndOwner` + `TaskCountsReader.CountByListIDs` (`GET /api/lists/{listId}` → `200 | 404 LIST_NOT_FOUND`).
4. **`UpdateList`** — busca `FindByIDAndOwner`, aplica `UpdateDetails` (`PUT`) e persiste via `ListRepository.Update`.
5. **`ReorderLists`** — dentro de `WithinTx`, chama `LockOwnerListIDs`, valida bijeção via `listsdomain.BuildReorderPlan` e persiste via `SaveOrder`.
6. **`DeleteList`** — chama `ListRepository.Delete` (tarefas removidas via `ON DELETE CASCADE`).
7. **`CheckListOwnership`** — delega a `ListRepository.ExistsForOwner` (atende a porta cross-context `tasksuc.ListOwnershipChecker` na mesma `pgx.Tx`).

### Feature `Tasks` (`package tasksuc`)
1. **`CreateTask`** — dentro de `WithinTx`, confirma posse via `ListOwnershipChecker`, chama `LockListOrdering`, valida `EnsureWithinLimit(500)`, cria via `tasksdomain.NewTodoTask` e persiste via `TaskRepository.Create`.
2. **`ListTasksByList`** — confirma posse via `ListOwnershipChecker` e retorna `TaskRepository.FindByList` (slice não-nil) com filtros opcionais `status`/`priority`.
3. **`UpdateTask`** — busca `TaskRepository.FindByID`, confirma posse via `ListOwnershipChecker` (`404 TASK_NOT_FOUND`), aplica `UpdateDetails` (`PUT` limpando `description`/`dueDate` quando `nil`) e persiste.
4. **`ToggleTaskStatus`** — confirma posse e alterna via `task.ToggleStatus(clk.Now())`.
5. **`ReorderTasks`** — dentro de `WithinTx`, confirma posse, chama `LockListTaskIDs`, valida bijeção via `tasksdomain.BuildReorderPlan` e persiste via `SaveOrder`.
6. **`DeleteTask`** — confirma posse e remove via `TaskRepository.Delete`.

---

## 6. Índices e Constraints Planejados no PostgreSQL 18

- `users`: `id TEXT PRIMARY KEY`, `email TEXT NOT NULL` com **índice não-único** `(email)`.
- `lists`: `CHECK (position >= 0)` e **índice composto não-único** `(user_id, position)`.
- `tasks`: `CHECK (position >= 0)` e **índices compostos não-únicos** `(list_id, position)` e `(list_id, status)`.

> **Advertência obrigatória (Proibido `UNIQUE` sobre `position`):** nunca criar `UNIQUE (user_id, position)` ou `UNIQUE (list_id, position)` — no PostgreSQL, uma constraint `UNIQUE` não-deferível dispara `SQLSTATE 23505` linha-a-linha durante trocas no `Reorder`.

---

## 7. Camada de Persistência e Migrations (`pgx/v5` + 3 Pacotes `sqlc` + `goose` + Neon)

- **Queries tipadas isoladas (`apps/api/sqlc.yaml` com 3 blocos):** `db/queries/{auth,lists,tasks}.sql` geram respectivamente `internal/features/{auth,lists,tasks}/infra/postgres/sqlcgen/` (`overrides`: `uuid.UUID`, `time.Time`, `*string`, `emit_empty_slices: true`). Sincronia validada por `sqlc generate && git diff --exit-code apps/api/internal/features/`.
- **Migrations (`goose/v3` Provider + `PostgresSessionLocker` + `//go:embed`):** migrations DDL puras em `apps/api/db/migrations/` embutidas em `internal/platform/db` e aplicadas via **`lock.NewPostgresSessionLocker()` + `goose.NewProvider(..., goose.WithSessionLocker(locker))`**.
- **Neon Pooled vs. Direct (2 Projetos Separados: `todolist-staging` e `todolist-prod`):** `DATABASE_URL` (`-pooler`) alimenta `pgxpool` (`QueryExecModeCacheDescribe`, `MinConns=0`, `MaxConns=5`, `HealthCheckPeriod=30s`, `MaxConnIdleTime=30s`, `MaxConnLifetime=5m`, `MaxConnLifetimeJitter=30s`, `ConnectTimeout=12s`, `TCP KeepAlive=30s`); **`DATABASE_DIRECT_URL`** (sem `-pooler`) alimenta **`./api --migrate`** (`ConnectTimeout=15s`, retry 3x no `PingContext`, `lock_timeout='10s'`, `statement_timeout='120s'`) no **Cloud Run Job `api-migrate`**.
