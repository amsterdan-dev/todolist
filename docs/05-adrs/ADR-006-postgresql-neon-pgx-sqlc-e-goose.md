# ADR-006: Persistência com PostgreSQL 18 / Neon, `pgx/v5`, `sqlc` e Migrations `goose`

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Precisamos de acesso a dados extremamente rápido, idiomático em Go, 100% open source e seguro sobre **PostgreSQL 18** — rodando em **`postgres:18-alpine`** no Docker local/CI e em **Neon** (Serverless PostgreSQL com *Database Branching* para `staging` e `production`) na nuvem — sem o peso nem a magia de ORMs em runtime, com total controle sobre SQL avançado (`pg_advisory_xact_lock`, `UPDATE ... FROM unnest(...)`) e migrations seguras antes do deploy no Cloud Run.

## Decisão
Adotar **`jackc/pgx/v5` (`pgxpool`) + `sqlc` + `pressly/goose/v3`** sobre **PostgreSQL 18 (Neon em nuvem / `postgres:18-alpine` em dev e CI)**:
1. **SQL real com segurança de tipos em compilação (`sqlc` + `pgx/v5`):**
   - Queries SQL vivem em `apps/api/db/queries/*.sql` e o **`sqlc`** gera código Go estático e fortemente tipado em `internal/platform/db/sqlcgen/` (zero reflection em runtime, zero N+1 escondido).
   - O domínio (`internal/features/*/domain/`) permanece **100% puro** (zero imports de `pgx`, `database/sql` ou `sqlcgen`); os UseCases traduzem entre structs geradas pelo `sqlc` e entidades puras de domínio.
   - Leituras de `ListSummary` usam SQL agregado (`LEFT JOIN` / `COUNT(*) FILTER (...)`) trazendo apenas as colunas necessárias.
   - Criação e reordenação (`Reorder`) rodam dentro de transação `pgx.Tx` com **`pg_advisory_xact_lock(hashtextextended('lists:' || $1, 0))`** (escopo transacional, compatível com PgBouncer em *transaction mode* do Neon!) e atualização em lote `UPDATE ... FROM unnest(...)` atualizando **`position` e `updated_at`**.
2. **Separação explícita de strings de conexão no Neon (`DATABASE_URL` vs. `DATABASE_DIRECT_URL`):**
   - **`DATABASE_URL` (endpoint `-pooler` do Neon / PgBouncer em *transaction mode*):** usado pelo `pgxpool` no runtime da API (com `MinConns=0`, `MaxConnIdleTime=30s`, `MaxConnLifetime=5m` e timeout de conexão tolerante a *scale-to-zero* do Neon; `default_query_exec_mode` compatível com o pooler).
   - **`DATABASE_DIRECT_URL` (endpoint direto do Neon, sem `-pooler`):** usado exclusivamente pelo modo **`--migrate` (`goose`)**, porque o lock de migração do Goose exige sessão dedicada estável (em dev local no Docker, ambas apontam para o mesmo `postgres:18-alpine`).
   - **Branching no Neon:** branch `main` para `production` e branch `staging` para homologação (criado com um clique a partir de `main`, com *scale-to-zero* automático e tier gratuito **\$0** para alunos).
3. **Migrations versionadas e embutidas no binário (`goose` + `//go:embed`):**
   - Migrations SQL puras vivem em `apps/api/db/migrations/` e são embutidas diretamente no binário Go via **`//go:embed`**.
   - O comando **`./api --migrate`** abre conexão via `DATABASE_DIRECT_URL` (`pgx/v5/stdlib`), aplica `goose.Up(...)` em host mínimo isolado (sem subir HTTP nem inicializar Firebase) e encerra com exit code `0`.
   - Em `staging` e `production`, `--migrate` é executado como **Google Cloud Run Job (`api-migrate`)** antes da atualização dos serviços `api` e `web`.

## Consequências

### Positivas
- Performance máxima com `pgx/v5`, segurança de tipos em tempo de compilação com `sqlc` e SQL 100% explícito (perfeito para ensinar `pg_advisory_xact_lock`, `unnest` e `COUNT FILTER` no curso).
- Migrations via `//go:embed` dispensam copiar arquivos `.sql` ou instalar CLI extra na imagem final de produção (~20 MB).
- Separação `DATABASE_URL` vs. `DATABASE_DIRECT_URL` evita quebras clássicas de migrations sobre PgBouncer no Neon.

### Trade-offs e Pontos de Atenção
- Alterar schema exige criar migration Goose em `db/migrations/`, atualizar queries em `db/queries/` e rodar `./dev sqlc` (validado no CI para zero drift).
- Migrations em produção devem ser sempre compatíveis para frente (*expand-and-contract*).

## Valor Didático (Curso)
Ensina persistência moderna em Go de nível sênior: por que `pgx/v5` + `sqlc` + `goose` brilham sobre ORMs pesados, diferença real entre conexão *pooled* (PgBouncer) e *direct* no Neon, advisory locks transacionais, `unnest` em lote e migrations em Cloud Run Jobs.
