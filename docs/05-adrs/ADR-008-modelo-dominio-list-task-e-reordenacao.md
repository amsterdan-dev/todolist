# ADR-008: Modelo DDD Completo (`User`/`TodoList`/`TodoTask`), Bounded Contexts, `Rehydrate` e Decisão sobre Domain Events

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Precisamos modelar o domínio (`Usuário → Listas → Tarefas`) seguindo **DDD estratégico e tático de verdade** (Bounded Contexts, Shared Kernel, Anti-Corruption Layers, Aggregates pequenos ligados apenas por ID, Value Objects imutáveis, fábricas separadas de criação vs. reconstituição, Domain Policies e Domain Repositories) sem burocracia Java, mantendo Go 1.27 idiomático, compatibilidade com **Firebase UID**, **UUIDv7** e drag-and-drop concorrente na v1.

## Decisão
1. **Bounded Contexts e Context Map:**
   - **3 Bounded Contexts isolados:** `auth` (Identidade & Sessão), `lists` (Organização de Listas) e `tasks` (Gestão de Tarefas) — **zero imports entre features** e **zero SQL cross-table**.
   - **Shared Kernel mínimo e 100% puro (`internal/shared/`):** `domainid`, `domainerr`, `clock`, `tx`, `authctx` (apenas `shared/domainid` importa `github.com/google/uuid`).
   - **Anti-Corruption Layer (ACL):** `internal/features/auth/infra/firebase/` traduz 100% do Firebase Admin SDK para `authdomain.VerifiedIdentity` e `domainerr`.
   - **Consumer-Driven Ports via Composition Root (`internal/app/`):**
     - `tasksuc.ListOwnershipChecker` ← atendido estruturalmente por `listsuc.CheckListOwnership` (compartilhando a mesma `pgx.Tx` via `ctx`);
     - `listsuc.TaskCountsReader` ← atendido via `taskCountsAdapter` sobre `taskspg.TaskCountsQuery` (1 query agrupada `WHERE list_id = ANY($1) GROUP BY list_id` usando o índice `(list_id, status)` — zero N+1, zero `LEFT JOIN` cross-table!).
2. **Identificadores Imutáveis no Shared Kernel (`internal/shared/domainid/`):**
   - **Structs imutáveis de campo único não-exportado** (zero alocação extra, estados inválidos irrepresentáveis em compilação — impede `ListID(uuid.Nil)` e `UserID("")`):
     - `UserID{value string}` (`ParseUserID`: trim, `1..128` chars → `INVALID_USER_ID`, corresponde ao **Firebase UID** em `users.id TEXT PK`);
     - `ListID{value uuid.UUID}` e `TaskID{value uuid.UUID}` (`NewListID`/`NewTaskID` via `uuid.NewV7()`, `Parse*`, `*FromUUID` rejeitando `uuid.Nil` → `INVALID_ID`, `UUID()`, `String()`, `IsZero()`, `Equal()`).
   - O compilador Go impede passar um `TaskID` onde se espera um `ListID`, sem acoplar `tasks/domain` a `lists/domain`.
3. **3 Aggregates Independentes com 2 Fábricas Obrigatórias (`New*` vs `Rehydrate*`) e Campos 100% Não-Exportados:**
   - **Feature `auth` (`internal/features/auth/domain` — `package authdomain`):**
     - Aggregate Root `User` (`NewUser`, `RehydrateUser`, `SyncProfile` preservando `DisplayName` existente quando vazio);
     - Value Objects: `Email` (`INVALID_EMAIL`), `DisplayName` (`1..80` runas UTF-8, `INVALID_DISPLAY_NAME`), `AuthProvider` (`password`/`google.com`/`github.com`), `VerifiedIdentity`;
     - Domain Policies (`policy.go`): `MaxAuthAge = 5m`, `SessionTTL = 7d`, `ValidateForSession` (`auth_time <= 5m`, `email_verified` para `google.com`, `email != ""` para todos) e `ResolveDisplayName` (fallback `requestedName` → `claimName` → local-part do e-mail);
     - Repository Port: `UserRepository` (`FindByID` retornando `ErrUserNotFound`, `Upsert`).
   - **Feature `lists` (`internal/features/lists/domain` — `package listsdomain`):**
     - Aggregate Root `TodoList` (*nunca contém `[]TodoTask` nem contadores de leitura*): `NewTodoList` (UUIDv7 + defaults `ColorSlate`, `IllustrationSunburst`), `RehydrateTodoList`, `UpdateDetails`, `UpdatePosition`;
     - Value Objects: `Title` (`TrimSpace`, `1..80` runas UTF-8 via `utf8.RuneCountInString`, `INVALID_LIST_TITLE`), `Color` (6 cores AA: `slate`, `blue`, `emerald`, `amber`, `rose`, `violet`), `Illustration` (**15 ilustrações 2D SVG já na v1**: `sunburst`, `botanical`, `wave`, `mountain`, `rocket`, `books`, `coffee`, `music`, `palette`, `compass`, `lightning`, `garden`, `city`, `paper-plane`, `stars`), `Position` (`>= 0`, `INVALID_POSITION`), `OwnerOrderingState`, `PositionAssignment`;
     - Domain Policies (`policy.go`): `MaxListsPerUser = 200`, `EnsureWithinLimit` (`LIST_LIMIT_REACHED`), `BuildReorderPlan` (bijeção exata `0..N-1`, `<= 200`, `INVALID_LIST_REORDER`);
     - Repository Port: `ListRepository` (`LockOwnerOrdering`, `LockOwnerListIDs`, `Create`, `FindByIDAndOwner`, `FindAllByOwner`, `Update`, `SaveOrder`, `Delete`, `ExistsForOwner`).
   - **Feature `tasks` (`internal/features/tasks/domain` — `package tasksdomain`):**
     - Aggregate Root `TodoTask` (*ligado a `TodoList` exclusivamente por `domainid.ListID`*): `NewTodoTask` (UUIDv7, `StatusPending`, `completedAt = nil`, default `PriorityMedium`), `RehydrateTodoTask` (**valida obrigatoriamente a invariante `status == StatusCompleted <=> completedAt != nil`**), `Complete` (idempotente), `Reopen` (idempotente), `ToggleStatus`, `UpdateDetails`, `UpdatePosition`;
     - Value Objects: `Title` (`1..160` runas UTF-8, `INVALID_TASK_TITLE`), `Description` (opcional, `TrimSpace` vazio → `nil`, `<= 1.000` runas UTF-8, `INVALID_TASK_DESCRIPTION`), `Status` (`pending`/`completed`), `Priority` (`low`/`medium`/`high`), **`CivilDate` (`YYYY-MM-DD`, 100% puro stdlib, erro `INVALID_TASK_DUE_DATE`, sem Huma/JSON — borda HTTP usa `httpapi.CivilDateDTO`)**, `Position` (`>= 0`), `ListOrderingState`, `PositionAssignment`, `Filter`;
     - Domain Policies (`policy.go`): `MaxTasksPerList = 500`, `EnsureWithinLimit` (`TASK_LIMIT_REACHED`), `BuildReorderPlan` (bijeção exata `0..N-1`, `<= 500`, `INVALID_TASK_REORDER`);
     - Repository Port: `TaskRepository` (`LockListOrdering`, `LockListTaskIDs`, `Create`, `FindByID`, `FindByList`, `Update`, `SaveOrder`, `Delete`).
4. **Ownership anti-enumeração (`404`), `ON DELETE CASCADE` e Reordenação Atômica:**
   - Qualquer acesso a lista/tarefa inexistente ou alheia retorna **`404`** (`LIST_NOT_FOUND` / `TASK_NOT_FOUND`), evitando IDOR/enumeração.
   - Exclusão física em cascata no PostgreSQL (`users → lists → tasks`), traduzindo FK `23503` em `taskspg.Create` para `LIST_NOT_FOUND`.
   - Mesmo teto coerente no `Create` e no `Reorder` (**200 listas / 500 tarefas**), `Position` com `CHECK (position >= 0)` e **nunca `UNIQUE`**, orquestrado dentro de `tx.Transactor.WithinTx` com locks (`db.RequireTx`) encapsulados em `infra/postgres`.
5. **Decisão Formal sobre Domain Events (YAGNI em DDD na v1):**
   - **Não introduzir Event Bus / Domain Events in-process na v1.**
   - *Justificativa:* na v1 não existem reações assíncronas nem side effects entre agregados (sem lista padrão no cadastro, sem e-mails, sem projeção materializada); o único efeito em cascata (`DeleteList` → tarefas filhas) é garantido atomicamente por `ON DELETE CASCADE` no PostgreSQL. Como toda mutação já ocorre via métodos comportamentais de Aggregates dentro de `tx.Transactor.WithinTx`, uma evolução futura com Domain Events + Transactional Outbox (pós-v1) será 100% aditiva sem retrabalho.
   - Também fora da v1: mover tarefa entre listas diferentes e trava otimista (`version`).

## Consequências

### Positivas
- DDD tático e estratégico completo sem artificialidade: 3 Bounded Contexts, Aggregates pequenos ligados por ID, Value Objects imutáveis que tornam estados inválidos irrepresentáveis, separação `New*` vs `Rehydrate*` e Policies testáveis sob **≥ 90% de eficácia no `gremlins`**.
- `ListSummary` como projeção CQRS via `listsuc.TaskCountsReader` mantém `TodoList` enxuto e `lists.sql` livre de `LEFT JOIN tasks`.

### Trade-offs e Pontos de Atenção
- Reordenar exige enviar todos os IDs daquele escopo (drag-and-drop bloqueado enquanto filtros estiverem ativos; em caso de edição concorrente retornando `400 INVALID_*_REORDER`, o frontend faz rollback e `invalidateQueries`).

## Valor Didático (Curso)
Ensina DDD de verdade em Go: Bounded Contexts, Shared Kernel mínimo, structs imutáveis de ID/VO, `New*` vs `Rehydrate*`, Domain Policies, Write Repositories vs CQRS Read Ports e disciplina YAGNI ao adiar Domain Events/Outbox para quando houver motivação real.
