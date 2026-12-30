# ADR-004: Stack de Backend — Fastify, PostgreSQL e Better Auth

- **Status:** Aceito
- **Data:** 2026-12-29

> **Nota de evolução:** Parcialmente detalhado por [ADR-012](./ADR-012-drizzle-orm-postgresql.md) (Drizzle ORM) e [ADR-015](./ADR-015-autenticacao-better-auth-e-proxy-same-origin.md) (Proxy Same-Origin e OAuth).

## Contexto
Precisamos de um backend desacoplado, rápido, bem tipado e com autenticação segura para gerenciar usuários, suas listas e suas tarefas de forma confiável em produção.

## Decisão
Construir o backend com:
- **Fastify:** framework HTTP Node.js de alto desempenho com arquitetura modular baseada em plugins e forte integração com TypeScript.
- **PostgreSQL:** banco de dados relacional para persistência dos dados de autenticação e de domínio (`Usuário → Listas → Tarefas`).
- **Better Auth:** solução de autenticação TypeScript integrada ao Fastify e ao PostgreSQL.

## Consequências

### Positivas
- Separação clara entre frontend (`apps/web`) e API de domínio (`apps/api`), facilitando testes isolados, escalabilidade independente e clareza pedagógica.
- PostgreSQL garante integridade referencial nativa (chaves estrangeiras, constraints e transações ACID) adequada ao modelo hierárquico do domínio.
- Better Auth reduz riscos de segurança ao evitar implementação artesanal de sessões, cookies seguros e gerenciamento de credenciais.

### Trade-offs e Pontos de Atenção
- Ter frontend e backend como serviços separados exige atenção especial à configuração de CORS, cookies/domínio (Better Auth) e comunicação entre serviços em dev (Docker) e produção (Railway).
- A ferramenta de acesso ao banco/ORM e migrations foi posteriormente definida como **Drizzle ORM** ([ADR-012](./ADR-012-drizzle-orm-postgresql.md)).

## Valor Didático (Curso)
Ensina fundamentos sólidos de backend de produção: arquitetura de APIs REST/HTTP com plugins, modelagem relacional com PostgreSQL e autenticação segura sem reinventar a roda.
