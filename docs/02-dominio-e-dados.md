# 02 — Domínio e Dados

Este documento define o modelo completo de domínio aprovado para a **v1** (`Usuário → Listas → Tarefas`), incluindo entidades puras em Go, IDs tipados (`ListID`/`TaskID` UUIDv7 e `UserID` Firebase UID), enums fechados, invariantes, erros de domínio, casos de uso CQRS-lite e políticas de persistência no **PostgreSQL 18 (Neon)** com **`pgx/v5` + `sqlc` + `goose`**.

> Decisões formalizadas em [ADR-006](./05-adrs/ADR-006-postgresql-neon-pgx-sqlc-e-goose.md), [ADR-007](./05-adrs/ADR-007-arquitetura-clean-vertical-slices-feature-based.md), [ADR-008](./05-adrs/ADR-008-modelo-dominio-list-task-e-reordenacao.md), [ADR-011](./05-adrs/ADR-011-design-e-padroes-codigo-backend-go.md) e [ADR-013](./05-adrs/ADR-013-direcao-visual-home-demo-ilustracoes-svg.md).

---

## 1. Visão Geral do Modelo de Dados (v1)

```mermaid
erDiagram
    USERS ||--o{ LISTS : "possui (ON DELETE CASCADE)"
    LISTS ||--o{ TASKS : "contém (ON DELETE CASCADE)"

    USERS {
        text id PK "Firebase UID (string opaca até 128 chars)"
        text email UK
        text name
        timestamptz created_at "UTC"
        timestamptz updated_at "UTC"
    }

    LISTS {
        uuid id PK "UUIDv7 (google/uuid uuid.NewV7() — ListID)"
        text user_id FK "Ref: users.id (Firebase UID — UserID)"
        varchar title "1..80 chars (trim)"
        varchar color "slate|blue|emerald|amber|rose|violet"
        varchar illustration "Enum fechado de 15 ilustrações SVG 2D"
        integer position "CHECK (position >= 0)"
        timestamptz created_at "UTC"
        timestamptz updated_at "UTC"
    }

    TASKS {
        uuid id PK "UUIDv7 (google/uuid uuid.NewV7() — TaskID)"
        uuid list_id FK "Ref: lists.id (UUIDv7 — ListID)"
        varchar title "1..160 chars (trim)"
        text description "Opcional, até 1000 chars"
        varchar status "pending|completed (TodoTaskStatus)"
        varchar priority "low|medium|high (TodoTaskPriority)"
        date due_date "Opcional — data civil pura (CivilDate / YYYY-MM-DD)"
        timestamptz completed_at "Opcional (UTC)"
        integer position "CHECK (position >= 0)"
        timestamptz created_at "UTC"
        timestamptz updated_at "UTC"
    }
```

> **Alinhamento limpo Firebase Auth + PostgreSQL 18:** a tabela `users` guarda apenas o espelho mínimo do perfil autenticado (`id TEXT PK` = Firebase UID, `email`, `name`, timestamps), sincronizado no `POST /api/auth/session` via `UPSERT`. Senhas, vínculos OAuth Google/GitHub e revogação de sessão vivem inteiramente no **Firebase Auth** (emulado offline no Docker em dev). Listas e tarefas usam `uuid` nativo gerado via **`uuid.NewV7()`** para ordenação temporal ótima nos índices B-Tree.

---

## 2. Entidades Puras, IDs Tipados e Enums de Domínio

Em **Clean Vertical Slices com Domínio Rico Puro** ([ADR-007](./05-adrs/ADR-007-arquitetura-clean-vertical-slices-feature-based.md) e [ADR-008](./05-adrs/ADR-008-modelo-dominio-list-task-e-reordenacao.md)), os pacotes `internal/features/*/domain/` são **100% puros** (zero `pgx`, `sqlcgen`, `net/http`, `huma` ou `firebase`):

- **IDs nomeados distintos:** `type ListID uuid.UUID` (em `features/lists/domain`) e `type TaskID uuid.UUID` (em `features/tasks/domain`), gerados via `uuid.NewV7()` e validados contra `uuid.Nil` — o compilador Go impede trocar um `TaskID` por um `ListID`.
- **`UserID` (`string`):** Firebase UID não vazio (`strings.TrimSpace(uid) != ""`).
- **`Position` (`int`):** inteiro `>= 0` validado no domínio + `CHECK (position >= 0)` no PostgreSQL.
- **Relógio injetável:** `type Clock func() time.Time` (padrão `func() time.Time { return time.Now().UTC() }`), permitindo testes 100% determinísticos.

### 2.1 Entidade `TodoList` (`lists` na API/PostgreSQL)

| Atributo (Domínio) | Tipo Go | Restrições e Regras |
| --- | --- | --- |
| `id` | `ListID` (`uuid.UUID` v7) | Gerado via `uuid.NewV7()`; rejeita `uuid.Nil`. |
| `userID` | `string` | Obrigatório; Firebase UID dono da lista (`users.id`). |
| `title` | `string` | Obrigatório; `strings.TrimSpace` aplicado; entre **1 e 80** caracteres (runas UTF-8). |
| `color` | `ListColor` | Enum fechado (`slate`, `blue`, `emerald`, `amber`, `rose`, `violet`). Padrão: `slate`. |
| `illustration` | `ListIllustration` | Obrigatório; enum fechado de **15 ilustrações 2D SVG autorais já na v1** (`sunburst`, `botanical`, `wave`, `mountain`, `rocket`, `books`, `coffee`, `music`, `palette`, `compass`, `lightning`, `garden`, `city`, `paper-plane`, `stars`). Padrão: `sunburst`. |
| `position` | `int` | Inteiro `>= 0`. Novas listas entram ao final (`COALESCE(MAX(position), -1) + 1`). |
| `createdAt` | `time.Time` | Timestamp UTC da criação. |
| `updatedAt` | `time.Time` | Timestamp UTC da última atualização. |

**Comportamentos na entidade:**
- `NewTodoList(userID, title, color, illustration, position, now)` — valida todas as invariantes e retorna `(*TodoList, error)`.
- `UpdateDetails(title, color, illustration, now)` — valida e substitui os campos editáveis (via `PUT`) atualizando `updatedAt`.
- `UpdatePosition(position, now)` — valida `position >= 0` e atualiza posição e `updatedAt`.
- **Projeção `ListSummary`:** consultada via query `sqlc` dedicada com `LEFT JOIN tasks` + `COUNT(t.id) FILTER (...)`, trazendo `TotalTasks`, `PendingTasks` e `CompletedTasks` direto do PostgreSQL.

---

### 2.2 Entidade `TodoTask` (`tasks` na API/PostgreSQL)

| Atributo (Domínio) | Tipo Go | Restrições e Regras |
| --- | --- | --- |
| `id` | `TaskID` (`uuid.UUID` v7) | Gerado via `uuid.NewV7()`; rejeita `uuid.Nil`. |
| `listID` | `ListID` (`uuid.UUID` v7) | Obrigatório; lista pai da tarefa. |
| `title` | `string` | Obrigatório; `strings.TrimSpace` aplicado; entre **1 e 160** caracteres (runas UTF-8). |
| `description` | `*string` | Opcional; `TrimSpace` aplicado (string vazia vira `nil`); máximo **1.000** caracteres. |
| `status` | `TodoTaskStatus` | Enum fechado (`pending`, `completed`). Padrão: `pending`. |
| `priority` | `TodoTaskPriority` | Enum fechado (`low`, `medium`, `high`). Padrão: `medium`. |
| `dueDate` | `*CivilDate` | Data civil pura opcional no formato **`YYYY-MM-DD`** (coluna `date` no PostgreSQL), evitando deslocamento de dia por fuso horário. |
| `completedAt` | `*time.Time` | Preenchido automaticamente quando `status == completed`; `nil` quando `pending`. |
| `position` | `int` | Inteiro `>= 0`. Novas tarefas entram ao final da lista (`COALESCE(MAX(position), -1) + 1`). |
| `createdAt` | `time.Time` | Timestamp UTC da criação. |
| `updatedAt` | `time.Time` | Timestamp UTC da última atualização. |

**Comportamentos na entidade:**
- `NewTodoTask(listID, title, description, priority, dueDate, position, now)` — valida todas as invariantes e retorna `(*TodoTask, error)`.
- `Complete(now)` — **idempotente (no-op se já estiver `completed`)**: define `status = completed`, `completedAt = &now` e atualiza `updatedAt`.
- `Reopen(now)` — **idempotente (no-op se já estiver `pending`)**: define `status = pending`, `completedAt = nil` e atualiza `updatedAt`.
- `ToggleStatus(now)` — alterna entre `Complete(now)` e `Reopen(now)`.
- `UpdateDetails(title, description, priority, dueDate, now)` — substitui todos os metadados editáveis (via `PUT`, permitindo limpar `description = nil` e `dueDate = nil`).
- `UpdatePosition(position, now)` — valida `position >= 0` e atualiza posição e `updatedAt`.

---

## 3. Regras de Negócio e Políticas Aprovadas

1. **Isolamento de propriedade (Ownership estrito + anti-enumeração `404`):**
   - Toda consulta ou mutação em `lists` e `tasks` é sempre escopada pelo `userID` autenticado (extraído do Session Cookie validado pelo middleware).
   - Se a lista ou tarefa não existir **ou** pertencer a outro usuário, o sistema retorna **`404` (`LIST_NOT_FOUND` / `TASK_NOT_FOUND`)**, evitando oráculo de enumeração (IDOR).
2. **Integridade referencial e exclusão em cascata (`ON DELETE CASCADE`):**
   - Exclusão física (*hard delete*) na v1 (`users → lists → tasks`).
   - Na criação de tarefa, eventual violação de FK (`pgconn.PgError` código `23503`, caso a lista seja excluída concorrentemente) é convertida para `LIST_NOT_FOUND` (`404`).
3. **Sem lista criada automaticamente no cadastro:**
   - Um novo usuário começa sem listas; a interface exibe um *empty state* convidando a criar a primeira lista.
4. **Reordenação por Drag-and-Drop + Tetos Coerentes na Criação (v1):**
   - **Tetos aplicados tanto no `Create` quanto no `Reorder`:** máximo **200 listas/usuário** (`LIST_LIMIT_REACHED`, 400) e **500 tarefas/lista** (`TASK_LIMIT_REACHED`, 400) — impede criar o 201º/501º item e quebrar permanentemente a bijeção do `Reorder`.
   - **Atomicidade e Advisory Lock compatível com Neon PgBouncer:** tanto a criação quanto a reordenação executam via `db.WithTx(ctx, pool, ...)` (`defer tx.Rollback(ctx)` automático) usando **advisory lock transacional** (`SELECT pg_advisory_xact_lock(hashtextextended('lists:' || $1, 0))` para `userID`; `'tasks:' || $1` para `listID.String()`). Por ser *transaction-scoped*, funciona perfeitamente no endpoint pooled do Neon!
   - **Bijeção exata e update em lote:** o UseCase valida ausência de duplicatas e bijeção exata com todos os IDs atuais do escopo, aplicando a nova sequência `0, 1, 2, ...` em um **único comando SQL** (`UPDATE ... FROM unnest($1::uuid[], $2::int[])`) que atualiza **`position` e `updated_at`**.
   - *Fora do escopo da v1:* mover tarefa entre listas diferentes.
5. **Consistência temporal:**
   - Timestamps de auditoria/evento (`created_at`, `updated_at`, `completed_at`) usam `timestamptz` em UTC.
   - `due_date` usa coluna `date` (`YYYY-MM-DD`).

---

## 4. Erros de Domínio (`DomainError` → `ApiProblemDetails`)

Erros previsíveis de negócio são valores Go de **`DomainError{Code DomainErrorCode, Message string}`** retornados diretamente por `domain/` e `usecase/` (zero `panic`). Na borda HTTP (`internal/features/*/http/`), um mapeador único converte `DomainError` via `errors.As` em **`ApiProblemDetails` (RFC 9457, `application/problem+json`)** com status HTTP e campo `code` (`ApiErrorCode`).

O catálogo completo vive em **[docs/error-codes.md](./error-codes.md)** e os termos PT ↔ EN em **[docs/glossary.md](./glossary.md)**.

---

## 5. Catálogo de Casos de Uso da v1 (`internal/features/*/usecase/`)

Todos os UseCases recebem `*pgxpool.Pool` (usando `*sqlcgen.Queries`) e `clock func() time.Time` por construtor explícito.

### Feature `Lists`
1. **`CreateList`** — em transação com `pg_advisory_xact_lock`, valida teto de 200 listas, calcula `COALESCE(MAX(position), -1) + 1`, valida via `domain.NewTodoList(...)` e persiste via `sqlc`.
2. **`ListUserLists`** — executa query agregada `sqlc` retornando `ListSummary[]` ordenadas por `position ASC, created_at ASC`, com contadores (`totalTasks`, `pendingTasks`, `completedTasks`).
3. **`UpdateList`** — busca lista escopada por `userID`, aplica `UpdateDetails(title, color, illustration, now)` (via `PUT`) e persiste.
4. **`ReorderLists`** — em transação com `pg_advisory_xact_lock`, valida bijeção de `orderedListIds` (máx. 200) e executa batch `UPDATE ... FROM unnest(...)` atualizando `position` e `updated_at`.
5. **`DeleteList`** — remove a lista do usuário (tarefas removidas via `ON DELETE CASCADE`).

### Feature `Tasks`
1. **`CreateTask`** — em transação com `pg_advisory_xact_lock`, confirma posse da lista (`EXISTS`), valida teto de 500 tarefas, calcula `COALESCE(MAX(position), -1) + 1`, valida via `domain.NewTodoTask(...)` e persiste.
2. **`ListTasksByList`** — confirma posse da lista e retorna tarefas ordenadas por `position ASC, created_at ASC`, aceitando filtros opcionais de `status` e `priority`.
3. **`UpdateTask`** — busca tarefa escopada por `userID`, aplica `UpdateDetails(title, description, priority, dueDate, now)` (via `PUT`, permitindo limpar `description` e `dueDate`) e persiste.
4. **`ToggleTaskStatus`** — alterna entre `pending` e `completed` via `task.ToggleStatus(now)`.
5. **`ReorderTasks`** — em transação com `pg_advisory_xact_lock`, valida posse + bijeção de `orderedTaskIds` (máx. 500) e executa batch `UPDATE ... FROM unnest(...)` atualizando `position` e `updated_at`.
6. **`DeleteTask`** — remove uma tarefa de uma lista do usuário.

---

## 6. Índices e Constraints Planejados no PostgreSQL 18

- `lists`: `CHECK (position >= 0)` e índice composto `(user_id, position)`.
- `tasks`: `CHECK (position >= 0)` e índices compostos `(list_id, position)` e `(list_id, status)`.

---

## 7. Camada de Persistência e Migrations (`pgx/v5` + `sqlc` + `goose` + Neon)

- **Queries tipadas (`sqlc`):** arquivos SQL em `apps/api/db/queries/` geram código Go estático em `internal/platform/db/sqlcgen/` (zero ORM, zero reflection).
- **Migrations (`goose/v3` + `//go:embed`):** migrations SQL em `apps/api/db/migrations/` embutidas diretamente no binário Go.
- **Neon Pooled vs. Direct:** `DATABASE_URL` (`-pooler`) alimenta o `pgxpool` da API; **`DATABASE_DIRECT_URL`** (sem `-pooler`) alimenta **`./api --migrate`** (executado em **Cloud Run Job `api-migrate`** antes de atualizar os serviços `api` e `web`).
