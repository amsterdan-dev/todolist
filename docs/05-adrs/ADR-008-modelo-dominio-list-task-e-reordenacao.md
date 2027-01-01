# ADR-008: Modelo de Domínio (`TodoList`/`TodoTask`), IDs UUIDv7 e Reordenação na v1

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Precisamos modelar o domínio (`Usuário → Listas → Tarefas`) de forma rica, segura em tempo de compilação e idiomática em Go, já suportando drag-and-drop concorrente na v1, compatível com **Firebase UID** para usuários e **UUIDv7** para listas e tarefas.

## Decisão
1. **Identificadores claros e sem colisões:**
   - **`UserID` (`string`, `users.id TEXT PK`):** corresponde diretamente ao **Firebase UID** (string opaca até 128 chars), rejeitando string vazia.
   - **`ListID` e `TaskID` (`type ListID uuid.UUID` / `type TaskID uuid.UUID` distintos):** tipos nomeados distintos sobre **`github.com/google/uuid` (`uuid.NewV7()`)** — o compilador Go impede passar um `TaskID` onde se espera um `ListID`, e ambos são ordenáveis temporalmente como `uuid` nativo no PostgreSQL 18.
2. **Entidades ricas puras (`TodoList` e `TodoTask`):**
   - Structs encapsuladas em `internal/features/{lists,tasks}/domain/` com construtores `NewTodoList(...)` / `NewTodoTask(...)` validando todas as invariantes e retornando `(*T, error)` com erros de domínio estáveis, além de métodos de comportamento idempotentes (`Complete(now)`, `Reopen(now)`, `ToggleStatus(now)`, `UpdateDetails(...)`, `UpdatePosition(...)`).
   - Regras de texto: `TodoList.Title` (`TrimSpace`, 1–80 caracteres), `TodoTask.Title` (`TrimSpace`, 1–160 caracteres), `TodoTask.Description` (`*string`, opcional, `TrimSpace` com vazio virando `nil`, até 1.000 caracteres).
   - `Position` como `int` (`>= 0`, validado no domínio + `CHECK (position >= 0)` no PostgreSQL).
   - **Enums fechados tipados:** `TodoTaskStatus` (`pending`/`completed`), `TodoTaskPriority` (`low`/`medium`/`high`), `ListColor` (6 cores AA: `slate`, `blue`, `emerald`, `amber`, `rose`, `violet`) e `ListIllustration` (**15 ilustrações 2D SVG autorais já na v1**).
   - **`DueDate` como data civil pura (`CivilDate` / `YYYY-MM-DD`, coluna `date` no PostgreSQL):** evita bugs de fuso horário entre servidor UTC e navegador.
   - **`ListSummary`** projetada no SQL (`LEFT JOIN` / `COUNT(*) FILTER`) trazendo `TotalTasks`, `PendingTasks` e `CompletedTasks`.
3. **Ownership anti-enumeração (`404`) e `ON DELETE CASCADE`:**
   - Qualquer acesso a lista/tarefa inexistente ou de outro usuário retorna **`404`** (`LIST_NOT_FOUND` / `TASK_NOT_FOUND`), evitando IDOR/enumeração.
   - Exclusão física em cascata no PostgreSQL (`users → lists → tasks`), mapeando eventual violação de FK (`23503` em `pgconn.PgError`) para `404 LIST_NOT_FOUND`.
4. **Reordenação atômica + Tetos coerentes na criação (v1):**
   - **Mesmo teto na criação e na reordenação:** máximo **200 listas/usuário** (`LIST_LIMIT_REACHED`, 400) e **500 tarefas/lista** (`TASK_LIMIT_REACHED`, 400), garantindo que a bijeção exata do `Reorder` nunca fique permanentemente quebrada por excesso de itens.
   - Validação de bijeção exata (sem duplicatas nem IDs ausentes) + **advisory lock transacional `pg_advisory_xact_lock`** (compatível com PgBouncer do Neon) + atualização em lote `UPDATE ... FROM unnest($1::uuid[], $2::int[])` atualizando **`position` e `updated_at`**.
   - Fora da v1: mover tarefa entre listas diferentes, trava otimista e Event Dispatcher.

## Consequências

### Positivas
- Invariantes sempre garantidas pelo domínio em Go com compilação estrita entre `ListID` e `TaskID`.
- Drag-and-drop resistente a concorrência (validado com `go test -race`) e coerente com os limites de criação.
- `users.id TEXT` encaixa perfeitamente no Firebase UID sem tabela de mapeamento extra.

### Trade-offs e Pontos de Atenção
- Reordenar exige enviar todos os IDs daquele escopo (drag-and-drop bloqueado enquanto filtros estiverem ativos; em caso de edição concorrente em duas abas retornando `400 INVALID_*_REORDER`, o frontend faz rollback e `invalidateQueries`).

## Valor Didático (Curso)
Ensina modelagem de domínio idiomática em Go: tipos nomeados para IDs (`ListID`/`TaskID`), data civil `YYYY-MM-DD`, invariantes entre `Create` e `Reorder`, tratamento de `pgconn.PgError` (`23503`) e concorrência real com advisory locks + `unnest`.
