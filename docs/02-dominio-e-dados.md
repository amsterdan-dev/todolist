# 02 — Domínio e Dados

Este documento define o modelo completo de domínio aprovado para a **v1** (`Usuário → Listas → Tarefas`), incluindo atributos, Value Objects seletivos, enums, invariantes, erros de domínio, casos de uso e políticas de persistência no PostgreSQL.

> Decisões formalizadas em [ADR-011 — Modelo de Domínio de List/Task e Reordenação](./05-adrs/ADR-011-modelo-dominio-list-task-e-reordenacao.md), [ADR-012 — Drizzle ORM](./05-adrs/ADR-012-drizzle-orm-postgresql.md), [ADR-023 — Value Objects Seletivos](./05-adrs/ADR-023-value-objects-seletivos-stryker-e-cd-ghcr-railway.md) e [ADR-028 — Ilustrações 2D SVG e Home Demo](./05-adrs/ADR-028-direcao-visual-home-demo-ilustracoes-svg.md).

---

## 1. Visão Geral do Modelo de Dados (v1)

```mermaid
erDiagram
    USER ||--o{ LIST : "possui (ON DELETE CASCADE)"
    LIST ||--o{ TASK : "contém (ON DELETE CASCADE)"

    USER {
        text id PK "String opaca gerada pelo Better Auth"
        text email UK
        text name
        timestamptz created_at
        timestamptz updated_at
    }

    LIST {
        uuid id PK "UUIDv7 (UniqueId)"
        text user_id FK "Ref: user.id (text — UserId)"
        varchar title "1..80 chars (trim)"
        varchar color "slate|blue|emerald|amber|rose|violet"
        varchar illustration "Enum fechado de 15 ilustrações SVG 2D"
        integer position "CHECK (position >= 0)"
        timestamptz created_at "UTC"
        timestamptz updated_at "UTC"
    }

    TASK {
        uuid id PK "UUIDv7 (UniqueId)"
        uuid list_id FK "Ref: lists.id (UUIDv7)"
        varchar title "1..160 chars (trim)"
        text description "Opcional, até 1000 chars"
        varchar status "pending|completed"
        varchar priority "low|medium|high"
        date due_date "Opcional — data civil pura (YYYY-MM-DD)"
        timestamptz completed_at "Opcional (UTC)"
        integer position "CHECK (position >= 0)"
        timestamptz created_at "UTC"
        timestamptz updated_at "UTC"
    }
```

> **Separação entre `UserId` (`text`) e `UniqueId` (`UUIDv7`):** O **Better Auth** gera `user.id` como string alfanumérica (`text`) por padrão. Por isso, `user.id` e `lists.user_id` permanecem como `text` no PostgreSQL (validados no domínio como `UserId` — string opaca não-vazia), enquanto `UniqueId` (`UUIDv7` + coluna `uuid`) aplica-se exclusivamente a `List.id`, `Task.id` e `Task.listId`.

---

## 2. Entidades, Value Objects Seletivos e Enums de Domínio

Seguindo a Regra 3 do Object Calisthenics no backend ([ADR-019](./05-adrs/ADR-019-guardiao-arquitetura-e-object-calisthenics-backend.md) e [ADR-023](./05-adrs/ADR-023-value-objects-seletivos-stryker-e-cd-ghcr-railway.md)), usamos **Value Objects seletivos apenas onde há regra real de validação** (sem criar wrappers artificiais para campos simples):

- **`shared/domain/value-objects/`:** `UniqueId` (UUIDv7 para `List`/`Task`, gerado via `node:crypto` `crypto.randomUUIDv7()` nativo no **Node 24.16+ LTS**, sem dependência externa no domínio), `UserId` (string opaca não-vazia para `user.id` do Better Auth) e `Position` (inteiro `>= 0`).
- **`features/lists/domain/value-objects/`:** `ListTitle` (`trim`, 1–80 caracteres).
- **`features/tasks/domain/value-objects/`:** `TaskTitle` (`trim`, 1–160 caracteres) e `TaskDescription` (`trim`, opcional até 1.000 caracteres).

*(Fora da v1: trava otimista `version`, Event Dispatcher e camada `integration/`. A validação de que uma `listId` pertence ao `userId` em `tasks` usa a porta `ListOwnershipChecker` em `features/tasks/app/interfaces/`, implementada por `DrizzleListOwnershipChecker` em `features/tasks/infra/repositories/` consultando `lists` via `shared/infra/db/schema` — zero import cruzado entre features.)*

### 2.1 Entidade `List`

| Atributo (Domínio) | Tipo TS | Restrições e Regras |
| --- | --- | --- |
| `id` | `UniqueId` (`UUIDv7`) | Gerado na criação; ordenável temporalmente. |
| `userId` | `UserId` (`text` opaco) | Obrigatório; dono da lista (`user.id` do Better Auth). |
| `title` | `ListTitle` | Obrigatório; `trim()` aplicado; entre **1 e 80** caracteres. |
| `color` | `ListColor` | Enum fechado: `'slate' \| 'blue' \| 'emerald' \| 'amber' \| 'rose' \| 'violet'`. Padrão: `'slate'`. |
| `illustration` | `ListIllustration` | Obrigatório; enum fechado de **15 ilustrações 2D SVG autorais** (`'sunburst' \| 'botanical' \| 'wave' \| 'mountain' \| 'rocket' \| 'books' \| 'coffee' \| 'music' \| 'palette' \| 'compass' \| 'lightning' \| 'garden' \| 'city' \| 'paper-plane' \| 'stars'`). Padrão: `'sunburst'`. |
| `position` | `Position` | Inteiro `>= 0`. Novas listas entram ao final (`max(position) + 1`, ou `0` se for a primeira). |
| `createdAt` | `Date` | Timestamp UTC da criação. |
| `updatedAt` | `Date` | Timestamp UTC da última atualização. |

**Comportamentos esperados na entidade:**
- `List.create(...)` — instancia nova lista validando todas as invariantes (incluindo `color` e `illustration`).
- `List.reconstitute(...)` — reconstrói a entidade a partir de snapshot vindo da persistência (sem disparar geração de novo ID ou timestamps).
- `list.rename(newTitle)` / `list.changeColor(color)` / `list.changeIllustration(illustration)` / `list.updatePosition(position)` — atualizam estado preservando invariantes e `updatedAt`.
- **Projeção `ListSummary` (`app/dtos/`):** usada em `ListUserListsUseCase` para retornar a lista junto aos contadores agregados (`totalTasks`, `pendingTasks`, `completedTasks`). Nos *Repository Contract Tests*, a suíte recebe um callback `seedTask` para validar esses contadores tanto no fake *in-memory* quanto no Drizzle/PostgreSQL.

---

### 2.2 Entidade `Task`

| Atributo (Domínio) | Tipo TS | Restrições e Regras |
| --- | --- | --- |
| `id` | `UniqueId` (`UUIDv7`) | Gerado na criação; ordenável temporalmente. |
| `listId` | `UniqueId` (`UUIDv7`) | Obrigatório; lista pai da tarefa. |
| `title` | `TaskTitle` | Obrigatório; `trim()` aplicado; entre **1 e 160** caracteres. |
| `description` | `TaskDescription \| null` | Opcional; `trim()` aplicado (string vazia vira `null`); máximo **1.000** caracteres. |
| `status` | `TaskStatus` | Enum fechado: `'pending' \| 'completed'`. Padrão: `'pending'`. |
| `priority` | `TaskPriority` | Enum fechado: `'low' \| 'medium' \| 'high'`. Padrão: `'medium'`. |
| `dueDate` | `string \| null` | Data civil pura opcional no formato **`YYYY-MM-DD`** (coluna `date` no PostgreSQL), evitando deslocamento de dia por fuso horário (ex.: UTC-3). |
| `completedAt` | `Date \| null` | Preenchido automaticamente quando `status === 'completed'`; `null` quando `status === 'pending'`. |
| `position` | `Position` | Inteiro `>= 0`. Novas tarefas entram ao final da lista (`max(position) + 1`, ou `0` se for a primeira). |
| `createdAt` | `Date` | Timestamp UTC da criação. |
| `updatedAt` | `Date` | Timestamp UTC da última atualização. |

**Comportamentos esperados na entidade:**
- `Task.create(...)` — valida invariantes (título, descrição, prioridade, `dueDate` `YYYY-MM-DD` válido, posição, consistência entre `status` e `completedAt`).
- `Task.reconstitute(...)` — reconstrói a entidade a partir da persistência.
- `task.complete(now)` — **idempotente (no-op se já estiver `completed`)**: se estiver `pending`, define `status = 'completed'`, `completedAt = now` e atualiza `updatedAt`.
- `task.reopen(now)` — **idempotente (no-op se já estiver `pending`)**: se estiver `completed`, define `status = 'pending'`, `completedAt = null` e atualiza `updatedAt`.
- `task.toggleStatus(now)` — alterna entre `complete(now)` e `reopen(now)`.
- `task.updateDetails({ title, description, priority, dueDate })` — valida e aplica alterações de metadados.
- `task.updatePosition(position)` — atualiza a posição validando `Position` (`>= 0`).

---

## 3. Regras de Negócio e Políticas Aprovadas

1. **Isolamento de propriedade (Ownership estrito + anti-enumeração `404`):**
   - Toda consulta ou mutação em `lists` e `tasks` é sempre escopada pelo `userId` autenticado no **backend (`app/usecases/`)**.
   - Se a lista ou tarefa não existir **ou** pertencer a outro usuário, o sistema retorna sempre **`404` (`LIST_NOT_FOUND` / `TASK_NOT_FOUND`)**, evitando oráculo de enumeração (IDOR) sobre UUIDs de terceiros.
2. **Integridade referencial e exclusão em cascata (`ON DELETE CASCADE`):**
   - Exclusão física (*hard delete*) na v1.
   - Apagar um usuário remove suas listas; apagar uma lista remove todas as suas tarefas via `ON DELETE CASCADE` no PostgreSQL.
   - Na criação de tarefa, eventual violação de FK (`23503` no PostgreSQL, caso a lista seja excluída concorrentemente) é mapeada para `ListNotFoundError`.
3. **Sem lista criada automaticamente no cadastro:**
   - Um novo usuário começa sem listas. A interface exibe um *empty state* convidando a criar a primeira lista, evitando acoplamento desnecessário com hooks de cadastro do Better Auth.
4. **Reordenação por Drag-and-Drop na v1 (Concorrência e Consistência):**
   - Usuários podem reordenar **listas na sidebar** e **tarefas dentro da mesma lista** via drag-and-drop (com drag handle dedicado e controles acessíveis por teclado).
   - **Limites de proteção no contrato Zod:** até **200** IDs em `ReorderLists` e **500** IDs em `ReorderTasks`.
   - **Atomicidade e Advisory Lock (sem conflitar com Better Auth):** tanto o cálculo de próxima posição na criação (`max(position) + 1`) quanto a reordenação executam em transação usando **advisory lock transacional nativo do PostgreSQL** (`SELECT pg_advisory_xact_lock(hashtextextended('lists:' || $1, 0))` para listas de um `userId`, e `'tasks:' || $1` para tarefas de uma `listId`), evitando posições duplicadas em requisições concorrentes **sem** adquirir `FOR UPDATE` na tabela `"user"` (que conflitaria com o `FOR KEY SHARE` dos inserts de `session`/`account` do Better Auth). A checagem de ownership e o mapeamento FK `23503` → `ListNotFoundError` permanecem intactos.
   - **Bijeção exata e update em lote:** o caso de uso valida ausência de duplicatas e bijeção exata com todos os IDs atuais do usuário (listas) ou da lista (tarefas), aplicando a nova sequência `0, 1, 2, ...` em um **único comando SQL** (`UPDATE ... FROM (VALUES ...)`).
   - *Fora do escopo da v1:* mover tarefa entre listas diferentes.
5. **Consistência temporal:**
   - Timestamps de auditoria/evento (`createdAt`, `updatedAt`, `completedAt`) usam `timestamptz` em UTC.
   - `dueDate` usa tipo civil puro (`date` / `YYYY-MM-DD`), independente de fuso horário.

---

## 4. Erros de Domínio (Sem Dependência de HTTP/oRPC)

Todos os erros de domínio herdam de `DomainError` com um `readonly code` estável em `UPPER_SNAKE_CASE`, vivem em `features/<feature>/domain/errors/` (ou `shared/domain/`) e são declarados explicitamente nos contratos `@orpc/contract` via `.errors(...)`, sendo traduzidos em `infra/http/` para `ORPCError` com o mesmo `code`.

O catálogo completo e oficial — validado automaticamente por teste no CI — fica em **[docs/error-codes.md](./error-codes.md)** (e os termos padronizados PT ↔ EN em **[docs/glossary.md](./glossary.md)**):

- **Shared:** `InvalidIdError` (`INVALID_ID`), `InvalidUserIdError` (`INVALID_USER_ID`), `InvalidPositionError` (`INVALID_POSITION`).
- **Feature `lists`:** `InvalidListTitleError` (`INVALID_LIST_TITLE`), `InvalidListColorError` (`INVALID_LIST_COLOR`), `InvalidListIllustrationError` (`INVALID_LIST_ILLUSTRATION`), `ListNotFoundError` (`LIST_NOT_FOUND`), `InvalidListReorderError` (`INVALID_LIST_REORDER`).
- **Feature `tasks`:** `InvalidTaskTitleError` (`INVALID_TASK_TITLE`), `InvalidTaskDescriptionError` (`INVALID_TASK_DESCRIPTION`), `InvalidTaskPriorityError` (`INVALID_TASK_PRIORITY`), `InvalidTaskStatusError` (`INVALID_TASK_STATUS`), `InvalidTaskDueDateError` (`INVALID_TASK_DUE_DATE`), `TaskNotFoundError` (`TASK_NOT_FOUND`), `InvalidTaskReorderError` (`INVALID_TASK_REORDER`).

---

## 5. Catálogo de Casos de Uso da v1 (`app/usecases/`)

### Feature `lists`
1. **`CreateListUseCase`** — cria uma nova lista para o usuário autenticado ao final da ordem (`position`, sob lock transacional).
2. **`ListUserListsUseCase`** — retorna `ListSummary[]` do usuário ordenadas por `position ASC, createdAt ASC`, com contadores (`totalTasks`, `pendingTasks`, `completedTasks`).
3. **`UpdateListUseCase`** — atualiza `title`, `color` e/ou `illustration` de uma lista do usuário.
4. **`ReorderListsUseCase`** — valida bijeção de `orderedListIds` e atualiza as posições de todas as listas do usuário atomicamente sob lock.
5. **`DeleteListUseCase`** — exclui uma lista do usuário (suas tarefas são removidas em cascata).

### Feature `tasks`
1. **`CreateTaskUseCase`** — cria uma tarefa em uma lista do usuário (verificada via `ListOwnershipChecker`) ao final da ordem (`position`, sob lock transacional).
2. **`ListTasksByListUseCase`** — lista tarefas de uma lista do usuário ordenadas por `position ASC, createdAt ASC`, aceitando filtros opcionais por `status` e `priority` (na UI v1, a lista completa é buscada em uma única query key e filtrada no cliente via search params).
3. **`UpdateTaskUseCase`** — atualiza `title`, `description`, `priority` e/ou `dueDate` (`YYYY-MM-DD`) de uma tarefa do usuário.
4. **`ToggleTaskStatusUseCase`** — alterna a tarefa entre `pending` e `completed` (preenchendo ou limpando `completedAt`).
5. **`ReorderTasksUseCase`** — recebe `listId` e `orderedTaskIds`, valida propriedade + bijeção e atualiza `position` em comando único sob lock.
6. **`DeleteTaskUseCase`** — remove uma tarefa de uma lista do usuário.

---

## 6. Índices e Constraints Planejados no PostgreSQL

- `lists`: `CHECK (position >= 0)` e índice composto `(user_id, position)`.
- `tasks`: `CHECK (position >= 0)` e índices compostos `(list_id, position)` e `(list_id, status)`.

---

## 7. Camada de Persistência e Migrations

- **ORM e Migrations em dev/CI:** **Drizzle ORM** (`drizzle-orm`) + **`drizzle-kit`** no PostgreSQL ([ADR-012](./05-adrs/ADR-012-drizzle-orm-postgresql.md)).
- **Migrations em produção (imagem `node-slim` enxuta):** executadas via script compilado **`node dist/db/migrate.js`** utilizando `drizzle-orm/node-postgres/migrator` sobre os arquivos SQL da pasta `./migrations` (com `meta/_journal.json`), **sem** exigir `drizzle-kit` ou `pnpm` na imagem de produção.
- **Integração com Better Auth:** utiliza o adaptador oficial do Drizzle (`provider: "pg"`), mantendo as tabelas de autenticação (`user`, `session`, `account`, `verification`) e as tabelas de negócio (`lists`, `tasks`) no mesmo histórico de migrations SQL.
- **Fronteira Clean Architecture:** Drizzle fica restrito a `apps/api/src/shared/infra/db/` e `features/<feature>/infra/repositories/` — nunca importado em `domain/` ou `app/`.
