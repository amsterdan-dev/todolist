# ADR-012: Drizzle ORM para Persistência e Migrations no PostgreSQL

- **Status:** Aceito
- **Data:** 2026-12-29

## Contexto
Precisamos definir a camada de acesso ao banco de dados **PostgreSQL** e gerenciamento de migrations de forma compatível com **Clean Architecture** (isolada em `infra/repositories/` e `shared/infra/db/`), **TypeScript end-to-end**, **Docker-first** e **Better Auth**.

## Decisão
Adotar **Drizzle ORM** (`drizzle-orm`) com **`drizzle-kit`** para definição de schemas SQL-first em TypeScript e geração/execução de migrations no PostgreSQL, integrado ao **Better Auth** via adaptador oficial do Drizzle (`provider: "pg"`).

### Diretrizes de Integração com Clean Architecture
- O schema do Drizzle (incluindo as tabelas geradas para o Better Auth e as tabelas de negócio `lists` e `tasks`) e a conexão com PostgreSQL vivem em `apps/api/src/shared/infra/db/`.
- Os repositórios concretos em `features/<feature>/infra/repositories/` usam Drizzle para queries e transações (incluindo transações atômicas de reordenação) e convertem registros do banco para entidades puras de `domain/entities/` via mappers explícitos.
- `domain/` e `app/` **nunca** importam tipos ou funções do Drizzle.
- Todos os comandos de `drizzle-kit` (`generate`, `migrate`) executam exclusivamente em **dev/CI** dentro dos containers Docker.
- **Em produção (e no smoke test):** como `drizzle-kit` é uma devDependency pesada (`esbuild`/`typescript`), as migrations rodam via script compilado **`node dist/db/migrate.js`** utilizando `drizzle-orm/node-postgres/migrator` sobre a pasta `./migrations` (`*.sql` + `meta/_journal.json`), mantendo a imagem final `node-slim` enxuta.

## Consequências

### Positivas
- Sintaxe próxima de SQL real com excelente inferência TypeScript, sem binários pesados nem passo extra de geração de cliente no build Docker.
- Controle unificado de migrations SQL (tabelas do Better Auth + tabelas de domínio no mesmo histórico versionado).
- Transações explícitas e leves no PostgreSQL — ideais para `ReorderListsUseCase` e `ReorderTasksUseCase`.
- Ótimo encaixe com Clean Architecture por não forçar entidades anêmicas ou acopladas ao ORM.

### Trade-offs e Pontos de Atenção
- Como o Drizzle assume o ciclo de migrations ao usar o adaptador do Better Auth, sempre que ativarmos novos plugins no Better Auth precisaremos regenerar o schema de auth e gerar uma nova migration com `drizzle-kit` (tudo via Docker).

## Valor Didático (Curso)
Ensina acesso a banco relacional próximo do SQL real com segurança de tipos, migrations versionadas em SQL puro e como manter o ORM estritamente confinado à camada de infraestrutura na Clean Architecture.
