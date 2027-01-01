# ADR-006: Persistência com PostgreSQL 18 / Neon, `pgx/v5`, `sqlc` e Migrations `goose`

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Precisamos de acesso a dados extremamente rápido, idiomático em Go, 100% open source e seguro sobre **PostgreSQL 18** — rodando em **`postgres:18-alpine`** no Docker local/CI e em **Neon** (Serverless PostgreSQL com *Database Branching* para `staging` e `production`) na nuvem — sem ORM pesado, compatível com o PgBouncer em *transaction mode* do Neon e com migrations travadas por advisory lock em **Cloud Run Jobs**.

## Decisão
Adotar **`jackc/pgx/v5` (`pgxpool`) + `sqlc` + `pressly/goose/v3`** sobre **PostgreSQL 18 (Neon em nuvem / `postgres:18-alpine` em dev e CI)**:
1. **SQL real com segurança de tipos em compilação (`sqlc` + `pgx/v5`):**
   - Queries SQL vivem em `apps/api/db/queries/*.sql` e o **`sqlc`** gera código Go estático e fortemente tipado em `internal/platform/db/sqlcgen/` (com `overrides` no `sqlc.yaml`: `uuid` → `github.com/google/uuid.UUID`, `timestamptz` → `time.Time`, `text` nullable → `*string`).
   - O domínio (`internal/features/*/domain/` + `internal/platform/domainid/`) permanece **100% puro** (zero imports de `pgx`, `database/sql` ou `sqlcgen`).
   - Leituras de `ListSummary` (tanto `GET /api/lists` quanto `GET /api/lists/{listId}`) usam SQL agregado (`LEFT JOIN` / `COUNT(*) FILTER (...)`).
   - **Concorrência e `Reorder` compatíveis com `sqlc` e PgBouncer:**
     - Criação e `Reorder` rodam via helper **`db.WithTx(ctx, pool, fn)`**, que aplica **`SET LOCAL lock_timeout = '5s'`** e **`SET LOCAL statement_timeout = '15s'`**, adquire **`pg_advisory_xact_lock(hashtextextended('lists:' || $1::text, 0))`** (anotação `:exec` no `sqlc`; escopo transacional 100% compatível com PgBouncer *transaction mode* do Neon) e executa rollback defensivo no `defer` usando **`context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)`** (ignorando `pgx.ErrTxClosed`) para garantir rollback mesmo quando o cliente cancela o `ctx`.
     - Para evitar o bug de `unnest` multi-argumento e `WITH ORDINALITY` no `sqlc`, o batch update usa **dois `unnest` de 1 argumento em subconsulta `SELECT`**:
       `UPDATE lists AS l SET position = v.pos, updated_at = sqlc.arg(updated_at) FROM (SELECT unnest(sqlc.arg(ids)::uuid[]) AS id, unnest(sqlc.arg(positions)::int4[]) AS pos) AS v WHERE l.id = v.id AND l.user_id = sqlc.arg(user_id)`.
     - **Proibição de `UNIQUE` sobre `position`:** manter índices não-únicos `(user_id, position)` e `(list_id, position)` (nunca `UNIQUE`, que causaria erro `23505` transitório linha-a-linha durante trocas no `Reorder`).
2. **Separação explícita de conexões e tuning no Neon (`DATABASE_URL` vs. `DATABASE_DIRECT_URL`):**
   - **`DATABASE_URL` (endpoint `-pooler` do Neon / PgBouncer *transaction mode*):** usado pelo `pgxpool` da API com configuração explícita: **`ConnConfig.DefaultQueryExecMode = pgx.QueryExecModeCacheDescribe`** (unnamed prepared statements em protocolo binário com cache de descrição no cliente; fallback 100% stateless `pgx.QueryExecModeExec`; **nunca** `DescribeExec` nem `SimpleProtocol`), `MinConns = 0`, `MaxConns = 5` (configurável via `DATABASE_POOL_MAX_CONNS`), `MaxConnIdleTime = 30s`, `MaxConnLifetime = 5m` e `ConnConfig.ConnectTimeout = 10s–15s` (tolerante ao *scale-to-zero* do Neon).
   - **`DATABASE_DIRECT_URL` (endpoint direto do Neon, sem `-pooler`):** usado exclusivamente pelo modo **`--migrate`** (`sa-migrate` acessa apenas este secret; `sa-api` acessa apenas `DATABASE_URL`).
   - **Branching no Neon:** branch `main` para `production` e branch `staging` para homologação (preferencialmente na região **`aws-us-east-1`** pareada com Cloud Run **`us-east1`** para latência mínima).
3. **Migrations versionadas com Advisory Lock real (`goose/v3` Provider + `//go:embed`):**
   - Migrations em `apps/api/db/migrations/` contêm **apenas DDL SQL padrão** compatível com o parser do `sqlc` (`-- +goose Up` e `-- +goose Down` no fim, sem arquivos `.go`), embutidas no binário via **`//go:embed`**.
   - Em `migrate.go`, usar a API moderna com lock explícito (sem estado global `goose.SetBaseFS` nem `goose.Up` legado que não aplica lock): **`lock.NewPostgresSessionLocker()`** (`github.com/pressly/goose/v3/lock`) + **`goose.NewProvider(goose.DialectPostgres, sqlDB, migrationsFS, goose.WithSessionLocker(locker))`** + `provider.Up(ctx)` sobre `DATABASE_DIRECT_URL` (`pgx/v5/stdlib`), executado em **Cloud Run Job (`api-migrate`)** antes do rollout.

## Consequências

### Positivas
- Elimina erros silenciosos no PgBouncer do Neon (`QueryExecModeCacheDescribe`), evita corrida de migrations concorrentes (`NewPostgresSessionLocker`) e contorna bugs conhecidos do `sqlc` com `unnest`.
- `context.WithoutCancel(ctx)` no rollback impede vazamento de conexão/lock quando o cliente aborta a requisição.
- Segregação de secrets (`sa-api` só `DATABASE_URL`, `sa-migrate` só `DATABASE_DIRECT_URL`) reforça menor privilégio.

### Trade-offs e Pontos de Atenção
- Alterar schema exige criar migration DDL em `db/migrations/`, atualizar queries em `db/queries/` e rodar `./dev sqlc` (validado no CI via `sqlc generate && git diff --exit-code`).
- Migrations em produção devem ser sempre compatíveis para frente (*expand-and-contract*).

## Valor Didático (Curso)
Ensina persistência moderna em Go de nível sênior: `pgx/v5` (`QueryExecModeCacheDescribe`, `WithoutCancel`, `lock_timeout`), `sqlc` sem armadilhas de `unnest`, `goose.NewProvider` com session locker, conexão *pooled* vs. *direct* no Neon e por que não colocar `UNIQUE` em `position`.
