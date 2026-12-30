# ADR-018: Estratégia de Testes, CI/CD (GitHub Actions) e Deploy Seguro na Railway

- **Status:** Aceito
- **Data:** 2026-12-29

> **Nota de evolução:** Parcialmente atualizado por [ADR-021](./ADR-021-contratos-repositorio-catalogo-erros-e-cobertura-seletiva.md), [ADR-023](./ADR-023-value-objects-seletivos-stryker-e-cd-ghcr-railway.md) (substituição de Watch Paths por deploy via imagens GHCR e `node dist/db/migrate.js`) e [ADR-024](./ADR-024-ambiente-homologacao-staging-e-promocao-producao.md) (dois ambientes `staging` + `production`).

## Contexto
Para garantir confiança em produção, manutenção segura por humanos e agentes de IA e clareza pedagógica no curso, precisamos definir a pirâmide de testes da v1 (toda executada via Docker com Vite+), o pipeline de integração contínua (CI) e o processo final de rollout e migrations na Railway.

## Decisão

### 1. Pirâmide de Testes da v1 (Unificada em `vp test`)
- **Testes Unitários (rápidos, sem banco/HTTP):** cobrem `domain/` (entidades, métodos de comportamento e invariantes) e `app/usecases/` usando repositórios *in-memory*.
- **Testes de Integração da API (PostgreSQL real em Docker):** executam contra um serviço `postgres-test` dedicado rodando em memória (`tmpfs`) em `compose.test.yaml` (isolado do `compose.yaml` para compatibilidade com o Zed), validando Fastify + oRPC + Drizzle + transações atômicas de reordenação, `ON DELETE CASCADE`, sessão Better Auth e isolamento de dados entre usuários.
- **Testes de Componentes no Frontend:** cobrem fluxos críticos de interface e o `SameOriginProxy`, complementados por **validação manual guiada (5 min) em navegador real** contra o build de produção Nitro + `@tanstack/redact` (evitando falso verde do jsdom).
- **Testes E2E (Playwright em Docker):** ficam fora da v1 como **módulo bônus pós-v1**, mantendo o ambiente inicial rápido e leve.

### 2. Pipeline de CI/CD (GitHub Actions)
Em todo Pull Request e push na branch `main`, executar pipeline automatizado em containers com três verificações obrigatórias:
1. **`vp check`** (formatação Oxfmt, lint Oxlint e verificação de tipos TypeScript orquestrados pelo Turborepo).
2. **`vp test`** (unitários + integração da API contra serviço PostgreSQL efêmero no CI).
3. **Build das imagens Docker de produção** (`docker/api.Dockerfile` e `docker/web.Dockerfile`) para garantir que nenhum PR quebre o deploy na Railway.

### 3. Deploy Seguro e Migrations na Railway
- Conforme evoluído nos [ADR-023](./ADR-023-value-objects-seletivos-stryker-e-cd-ghcr-railway.md) e [ADR-024](./ADR-024-ambiente-homologacao-staging-e-promocao-producao.md), os serviços `web` e `api` consomem imagens prontas do **GHCR** (substituindo o build direto com Watch Paths) e o serviço `api` executa **`node dist/db/migrate.js`** como **pre-deploy command** (sem `drizzle-kit` na imagem final).

## Consequências

### Positivas
- Feedback rápido e confiável tanto localmente (via Docker) quanto no CI antes de qualquer merge.
- Testes de integração contra PostgreSQL real em `tmpfs` capturam problemas reais de SQL, chaves estrangeiras, cascata e transações sem lentidão de disco.
- Migrations como *pre-deploy command* reduzem drasticamente o risco de indisponibilidade ou divergência de schema em produção.

### Trade-offs e Pontos de Atenção
- Com a migração posterior para imagens prontas via GHCR ([ADR-023](./ADR-023-value-objects-seletivos-stryker-e-cd-ghcr-railway.md)), não dependemos mais de Watch Paths na Railway, mas o workflow de CD/promoção precisa fazer polling no deployment de `api` antes de atualizar `web`.
- Sem Playwright na v1, regressões puramente visuais/cross-browser dependerão dos testes de componente e da validação manual guiada em browser real até a inclusão do módulo bônus de E2E.

## Valor Didático (Curso)
Ensina uma pirâmide de testes pragmática na Clean Architecture (do teste unitário puro em milissegundos ao teste de integração real com PostgreSQL), CI profissional com GitHub Actions e deploy seguro com *pre-deploy migrations*.
