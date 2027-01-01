# ADR-006: Persistência com PostgreSQL 18 / Neon, `pgx/v5`, `sqlc` e Migrations `goose`

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Precisamos de acesso a dados extremamente rápido, idiomático em Go, 100% open source e seguro sobre **PostgreSQL 18** — rodando em **`postgres:18-alpine`** no Docker local/CI e em **Neon** (Serverless PostgreSQL com *Database Branching* para `staging` e `production`) na nuvem — respeitando **irrestritamente a Clean Architecture e o DDD** (autonomia de tabelas SQL por Bounded Context, zero `pgx`/`sqlcgen` em `domain/` ou `usecase/`), compatível com o PgBouncer em *transaction mode* do Neon e com migrations travadas por advisory lock em **Cloud Run Jobs**.

## Decisão
Adotar **`jackc/pgx/v5` (`pgxpool`) + `sqlc` + `pressly/goose/v3`** sobre **PostgreSQL 18 (Neon em nuvem / `postgres:18-alpine` em dev e CI)**:
1. **SQL real isolado por Bounded Context (`sqlc.yaml` com 3 blocos independentes):**
   - Elimina o pacote monolítico `internal/platform/db/sqlcgen/`. Cada feature possui seu próprio arquivo SQL e seu subpacote `sqlcgen` privado dentro de `infra/postgres/` com **autonomia estrita de tabelas SQL** (validada por fitness function `TestSQLQueriesRespectFeatureTableOwnership` em `internal/app/architecture_test.go`):
     - `apps/api/db/queries/auth.sql` (somente tabela `users`) → `internal/features/auth/infra/postgres/sqlcgen/`
     - `apps/api/db/queries/lists.sql` (somente tabela `lists`) → `internal/features/lists/infra/postgres/sqlcgen/`
     - `apps/api/db/queries/tasks.sql` (somente tabela `tasks`) → `internal/features/tasks/infra/postgres/sqlcgen/`
   - Overrides no `sqlc.yaml`: `uuid` → `github.com/google/uuid.UUID`, `timestamptz` → `time.Time`, `text` nullable → `*string`, `emit_empty_slices: true`.
   - **Zero `LEFT JOIN tasks` em `lists.sql`:** contadores de `ListSummary` (`totalTasks`, `pendingTasks`, `completedTasks`) são obtidos pela porta CQRS **`listsuc.TaskCountsReader`**, atendida no Composition Root (`internal/app/wiring_adapters.go`) por `taskCountsAdapter` sobre `taskspg.TaskCountsQuery` (1 query agrupada `WHERE list_id = ANY($1) GROUP BY list_id` usando o índice `(list_id, status)` — zero N+1 e zero SQL cross-table!).
   - **`domain/` e `usecase/` 100% puros:** apenas `internal/features/*/infra/postgres/` e `internal/platform/db/` podem importar `pgx/v5` ou `sqlcgen` (travado em `depguard`).
   - **Transação canônica (`internal/shared/tx.Transactor` + `db.RequireTx(ctx)` fail-fast):**
     - `usecase/` depende apenas da interface pura `tx.Transactor` (`WithinTx(ctx, func(ctx) error) error`).
     - `internal/platform/db.PostgresTransactor` abre `pool.Begin(ctx)`, aplica **`SET LOCAL lock_timeout = '5s'`** e **`SET LOCAL statement_timeout = '15s'`**, propaga `pgx.Tx` em chave privada do `ctx` (consumida por `db.ConnFromContext(ctx, pool)` — permitindo que `listsuc.CheckListOwnership` compartilhe a mesma `pgx.Tx` em `tasksuc.CreateTask`/`ReorderTasks`), e executa rollback defensivo no `defer` usando **`context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)`** (ignorando `pgx.ErrTxClosed`).
     - Todo método de repositório que executa **`pg_advisory_xact_lock`** (`LockOwnerOrdering`, `LockOwnerListIDs`, `LockListOrdering`, `LockListTaskIDs`, `SaveOrder`) exige **`db.RequireTx(ctx)`** (falhando imediatamente fora de `WithinTx`, blindando o PgBouncer *transaction mode* do Neon).
     - Para evitar o bug de `unnest` multi-argumento e `WITH ORDINALITY` no `sqlc`, o batch update usa **dois `unnest` de 1 argumento em subconsulta `SELECT`**:
       `UPDATE lists AS l SET position = v.pos, updated_at = sqlc.arg(updated_at) FROM (SELECT unnest(sqlc.arg(ids)::uuid[]) AS id, unnest(sqlc.arg(positions)::int4[]) AS pos) AS v WHERE l.id = v.id AND l.user_id = sqlc.arg(user_id)`.
     - **Proibição de `UNIQUE` sobre `position`:** manter índices não-únicos `(user_id, position)` e `(list_id, position)` (nunca `UNIQUE`, que causaria erro `23505` transitório linha-a-linha durante trocas no `Reorder`).
     - Em `taskspg.Create`, erros PostgreSQL FK `23503` (`db.IsForeignKeyViolation`) são traduzidos para `tasksdomain.ErrListNotFound` (`404 LIST_NOT_FOUND`), cobrindo exclusão concorrente de lista.
2. **Separação explícita de conexões, resiliência e 2 Projetos Neon (`DATABASE_URL` vs. `DATABASE_DIRECT_URL`):**
   - **`DATABASE_URL` (endpoint `-pooler` do Neon / PgBouncer *transaction mode*):** usado pelo `pgxpool` da API com tuning resiliente ao *scale-to-zero*: **`ConnConfig.DefaultQueryExecMode = pgx.QueryExecModeCacheDescribe`** (fallback stateless `pgx.QueryExecModeExec`; **nunca** `DescribeExec` nem `SimpleProtocol`), `MinConns = 0`, `MaxConns = 5` (`DATABASE_POOL_MAX_CONNS`), **`HealthCheckPeriod = 30s`**, `MaxConnIdleTime = 30s`, `MaxConnLifetime = 5m`, **`MaxConnLifetimeJitter = 30s`**, **`ConnConfig.ConnectTimeout = 12s`**, **`TCP KeepAlive = 30s`** no `DialFunc` e `ShouldPing` padrão do `pgxpool v5`.
   - **Degradação graciosa em queda/acordar do Neon:** erros transitórios de conectividade/indisponibilidade (`pgconn.ConnectError`, `net.Error`, `io.EOF`, SQLSTATE `08*`, `57P01`, `57P03`, `53300`) são traduzidos para `domainerr.KindUnavailable` → **`503 UPSTREAM_UNAVAILABLE`** com header **`Retry-After: 5`** (nunca `500` nem logout do usuário).
   - **`DATABASE_DIRECT_URL` (endpoint direto do Neon, sem `-pooler`):** usado exclusivamente pelo modo **`--migrate`** (`sa-migrate` acessa apenas este secret; `sa-api` acessa apenas `DATABASE_URL`).
   - **2 Projetos Neon separados em `aws-us-east-1` (`todolist-staging` e `todolist-prod`):** o Free Tier permite até 100 projetos, garantindo cotas 100% independentes (**100 CU-hours/mês, 1 GB storage e 6h de Instant Restore PITR cada**), impedindo que tráfego/testes em `staging` drenem ou suspendam `production` (e mantendo Database Branching disponível dentro de cada projeto). Antes de migrations arriscadas, usar backup lógico Docker-first: `docker run --rm postgres:18-alpine pg_dump --format=custom --no-owner "$DATABASE_DIRECT_URL" > backup.dump` (nunca commitar nem publicar em artefatos públicos).
3. **Migrations versionadas com Advisory Lock real, Retry de Wake-Up e *Expand-and-Contract* (`goose/v3` Provider + `//go:embed`):**
   - Migrations em `apps/api/db/migrations/` contêm **apenas DDL SQL padrão** compatível com o parser do `sqlc` (`-- +goose Up` e `-- +goose Down` no fim, sem arquivos `.go`), embutidas no binário via **`//go:embed`**.
   - **Regra *expand-and-contract* em 2 releases:** proibido `DROP`, `RENAME` ou `ADD COLUMN ... NOT NULL` sem `DEFAULT` no mesmo PR; índices concorrentes usam `-- +goose NO TRANSACTION` em `CREATE INDEX CONCURRENTLY`; **`goose down` automático em `staging`/`production` é proibido**.
   - **`migrate.go` endurecido:** `stdlib.OpenDB` com `ConnectTimeout = 15s`, `SetMaxOpenConns(1)`, retry curto (**3 tentativas: `1s`/`2s`/`4s`**) exclusivamente no `PingContext` inicial (absorvendo wake-up do Neon), `lock_timeout = '10s'`, `statement_timeout = '120s'`, **`lock.NewPostgresSessionLocker()`** + **`goose.NewProvider(goose.DialectPostgres, sqlDB, migrationsFS, goose.WithSessionLocker(locker))`** + `provider.Up(ctx)` sobre `DATABASE_DIRECT_URL`, executado no **Cloud Run Job `api-migrate`**.

## Consequências

### Positivas
- Persistência 100% isolada no Anel 3 (`infra/postgres` + `platform/db`) com autonomia real de tabelas SQL por Bounded Context e zero vazamento de `pgx`/`sqlcgen` para o núcleo.
- `db.RequireTx(ctx)` + `QueryExecModeCacheDescribe` + `NewPostgresSessionLocker` blindam completamente o PgBouncer do Neon e migrations concorrentes.
- `context.WithoutCancel(ctx)` no rollback impede vazamento de conexão/lock quando o cliente aborta a requisição.

### Trade-offs e Pontos de Atenção
- Alterar schema exige criar migration DDL em `db/migrations/`, atualizar o arquivo SQL do Bounded Context dono da tabela em `db/queries/` e rodar `./dev sqlc` (validado no CI via `sqlc generate && git diff --exit-code apps/api/internal/features/`).
- Migrations em produção devem ser sempre compatíveis para frente (*expand-and-contract*).

## Valor Didático (Curso)
Ensina persistência moderna em Go aliada a Clean Architecture e DDD: `sqlc` multi-pacote por Bounded Context, `tx.Transactor` + `db.RequireTx(ctx)` sem vazar `pgx.Tx`, `QueryExecModeCacheDescribe`, `WithoutCancel`, `unnest` sem armadilhas, `goose.NewProvider` com session locker e conexão *pooled* vs. *direct* no Neon.
