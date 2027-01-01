# ADR-011: Design e Padrões de Código do Backend em Go 1.27 (Clean Arch + DDD + `tx.Transactor`)

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Para que humanos e agentes de IA produzam código Go homogêneo, idiomático, didático e **100% fiel à Clean Architecture, Feature-Based e DDD** (sem importar burocracia de Java/C#), precisamos registrar padrões explícitos de pacotes, erros semânticos, portas, transações sem vazamento de `pgx.Tx`, fábricas de Aggregates, serialização JSON e CLI.

## Decisão
1. **Shared Kernel Puro (`internal/shared/`) e Convenção de Pacotes:**
   - **Nomes de pacote sem colisão, shadowing nem stutter:** `domainid`, `domainerr`, `clock`, `tx`, `authctx`, `<f>domain`, `<f>uc`, `<f>pg`, `<f>http`, `authfirebase` e subpacote privado `sqlcgen` dentro de cada `infra/postgres/`.
   - **Erros como valores semânticos (`internal/shared/domainerr`), zero HTTP status no domínio:** `domainerr.Error{Code, Kind, Message}` com `Kind` semântico (`KindInvalidInput`, `KindUnauthenticated`, `KindForbidden`, `KindNotFound`, `KindUnavailable`), inspecionado via `errors.As`/`errors.Is` e traduzido de forma exaustiva (`exhaustive`) em `internal/platform/httpapi.MapDomainError` para `ApiProblemDetails` (`400`/`401`/`403`/`404`/`503`). Nunca usar `panic` para controle de fluxo.
   - **Relógio injetável (`internal/shared/clock.Clock`):** interface `{ Now() time.Time }` com implementações `clock.System{}`, `clock.Fixed(t)` e `clock.Func(fn)`, sempre normalizando para `.UTC()`.
   - **`context.Context` sempre como 1º parâmetro** em toda função de I/O (`UseCases`, repositórios, `Transactor`, `IdentityGateway`), propagando cancelamento quando o cliente desconectar ou no `SIGTERM`.
2. **Inversão de Dependência Real e Portas Pequenas (Idiomático em Go):**
   - **Write-Side Aggregate Repositories em `features/<f>/domain/repository.go`:** `UserRepository`, `ListRepository` e `TaskRepository` falam exclusivamente tipos de domínio (`*User`, `*TodoList`, `*TodoTask`, VOs) — jamais rows `sqlcgen` nem `pgx`.
   - **Application / ACL / CQRS / Cross-Context Ports em `features/<f>/usecase/ports.go`:** `authuc.IdentityGateway` (satisfeita estruturalmente por `authfirebase.IdentityGateway`), `listsuc.TaskCountsReader` (satisfeita via `taskCountsAdapter` sobre `taskspg.TaskCountsQuery` no Composition Root) e `tasksuc.ListOwnershipChecker` (satisfeita por `listsuc.CheckListOwnership`).
   - **Fronteira `usecase/` ↔ `infra/http/` por DTOs e interfaces de 1 método:** todos os UseCases recebem e retornam structs explícitas de **Input/Output** (`CreateListInput`, `ListOutput`, `ListSummaryOutput`, `UpdateTaskInput`, `TaskOutput`, `SessionOutput`, `UserOutput`). Handlers em `infra/http` recebem interfaces consumidoras mínimas de 1 método sobre esses DTOs e **nunca** importam `domain/` nem `infra/postgres`.
   - **Composição explícita em `internal/app/`:** construtores sem stutter (`listsuc.NewCreateList(listRepo, txManager, clk)`), zero container de DI por reflexão, zero variáveis globais mutáveis (`init()` com estado proibido) e asserções de interface em compilação (`var _ listsuc.TaskCountsReader = (*taskCountsAdapter)(nil)`) em `internal/app/wiring_adapters.go`.
3. **Transação Canônica (`internal/shared/tx.Transactor` + `db.RequireTx(ctx)` Fail-Fast):**
   - `usecase/` coordena operações atômicas exclusivamente via `txManager.WithinTx(ctx, func(ctx context.Context) error { ... })` (fazendo *shadowing* do parâmetro `ctx` na closure para impedir uso acidental do `ctx` externo).
   - `internal/platform/db.PostgresTransactor` abre `pool.Begin(ctx)`, aplica `SET LOCAL lock_timeout = '5s'` e `SET LOCAL statement_timeout = '15s'`, propaga `pgx.Tx` em chave privada do `ctx`, executa rollback defensivo no `defer` com **`context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)`** (ignorando apenas `pgx.ErrTxClosed`) e faz `Commit(ctx)` se `err == nil`.
   - `db.ConnFromContext(ctx, pool)` permite que `listsuc.CheckListOwnership` participe automaticamente da mesma `pgx.Tx` em `tasksuc.CreateTask`/`ReorderTasks`.
   - `db.RequireTx(ctx)` falha imediatamente (*fail-fast*) em `LockOwnerOrdering`, `LockOwnerListIDs`, `LockListOrdering`, `LockListTaskIDs` e `SaveOrder` se chamados fora de `WithinTx`.
4. **Aggregates (`New*` vs `Rehydrate*`), Slices Não-Nil e CLI Isolada:**
   - Todos os Aggregates (`User`, `TodoList`, `TodoTask`) têm campos 100% não-exportados, duas fábricas obrigatórias (`New*` para criação e `Rehydrate*` para reconstituição segura pelo repositório, com `RehydrateTodoTask` validando `status == StatusCompleted <=> completedAt != nil`) e métodos comportamentais que preservam invariantes.
   - **Slices JSON nunca `nil`:** toda função/mapper que retorna listas inicializa slices explicitamente via **`make([]T, 0, len(rows))`**, garantindo `[]` (nunca `null`) no JSON.
   - **Configuração fail-fast e CLI isolada:** `platform/config` bloqueia `APP_ENV == "production" && FIREBASE_AUTH_EMULATOR_HOST != ""`; os ramos `--migrate`, `--export-openapi` e `--healthcheck` em `cmd/api/main.go` carregam apenas o estritamente necessário.
   - **Idioma e estilo:** código 100% em inglês (`Effective Go` + `Google Go Style Guide`), *early returns* sem `else` desnecessário, zero `fmt.Println` em produção (sempre `log/slog`).

## Consequências

### Positivas
- Zero vazamento de `pgx`, `sqlcgen`, `huma` ou `firebase` para dentro de `domain/` ou `usecase/`, preservando Go leve e legível (tipagem estrutural + interfaces pequenas de consumidor).
- `tx.Transactor` + `db.RequireTx(ctx)` + `FakeTransactor` stateful entregam atomicidade real em produção (inclusive cross-feature) e testes unitários + mutação instantâneos nos UseCases.
- Slices inicializados com `make([]T, 0, ...)` eliminam `null` inesperado no JSON.

### Trade-offs e Pontos de Atenção
- Mapeadores puros explícitos entre `domain`, `usecase` Input/Output, `sqlcgen` e DTOs `infra/http` exigem um pouco mais de código declarativo, mas tornam cada camada 100% independente e trivial de testar e mutar.

## Valor Didático (Curso)
Ensina Go idiomático aliado a Clean Architecture e DDD sem dogmatismo: `domainerr.Kind` sem HTTP status, `tx.Transactor` + `context.WithoutCancel` + `db.RequireTx`, `New*` vs `Rehydrate*`, interfaces de consumidor de 1 método e composição explícita sem frameworks mágicos.
