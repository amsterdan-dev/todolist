# ADR-023: Value Objects Seletivos, Mutation Testing Leve (Stryker) e CD via GHCR para Railway

- **Status:** Aceito
- **Data:** 2026-12-29

> **Nota de evolução:** Parte do fluxo de CD (tags `:staging`/`:production`, dois tokens e `promote.yml`) foi evoluída pelo [ADR-024](./ADR-024-ambiente-homologacao-staging-e-promocao-producao.md).

## Contexto
Após avaliar as práticas avançadas do projeto de referência (`api-loja-agil`), restavam três decisões finais para fechar o planejamento da v1:
1. Adotar ou não padrões mais pesados de DDD (Value Objects, trava otimista, Event Dispatcher e camada `integration/`).
2. Incluir ou não Mutation Testing com Stryker na v1.
3. Publicar as imagens Docker testadas no **GHCR** (*GitHub Container Registry*) com CD automatizado para a Railway ou depender de build direto do GitHub na Railway.

## Decisão

### 1. Value Objects Seletivos na v1 (e Escopo DDD Enxuto)
- **Adotar Value Objects apenas onde existe regra de validação real** (alinhado à Regra 3 do Object Calisthenics no backend — [ADR-019](./ADR-019-guardiao-arquitetura-e-object-calisthenics-backend.md)):
  - Em `shared/domain/value-objects/`: `UniqueId` (UUIDv7 para `List`/`Task`), `UserId` (`text` opaco não-vazio do Better Auth) e `Position` (inteiro `>= 0`).
  - Em `features/lists/domain/value-objects/`: `ListTitle` (`trim`, 1–80 chars).
  - Em `features/tasks/domain/value-objects/`: `TaskTitle` (`trim`, 1–160 chars) e `TaskDescription` (`trim`, opcional até 1.000 chars).
  - Campos sem regra complexa ou enums fechados simples (`ListColor`, `ListIllustration`, `TaskStatus`, `TaskPriority`, datas) não ganham wrappers artificiais.
- **Fora da v1 (evitar overengineering):** **trava otimista (`version`)**, **Event Dispatcher** e **camada `integration/`**. A verificação de posse em `tasks` usa a porta `ListOwnershipChecker` em `features/tasks/app/interfaces/`, implementada por **`DrizzleListOwnershipChecker`** em `features/tasks/infra/repositories/` (lendo `lists` via `shared/infra/db/schema`, sem import cruzado entre features).

### 2. Mutation Testing Leve com Stryker na v1 (Condicionado à PoC da Etapa 1)
- Configurar **Stryker** (`@stryker-mutator/core` + `@stryker-mutator/typescript-checker` + `@stryker-mutator/vitest-runner >= 10.1.1`) exclusivamente sobre `domain/` e `app/usecases/` do backend (`high: 95, low: 85, break: 85`), rodando sob demanda via Docker e semanalmente/manual no CI (`mutation.yml`), sem travar PRs.
- **Gate de viabilidade na Etapa 1:** executar uma **PoC de 15 minutos** dentro do Docker validando compatibilidade entre `@stryker-mutator/vitest-runner` e `vite-plus` sob pnpm estrito. Se houver bloqueio técnico que exija duplicar `vitest`, mover o Stryker para **Módulo Bônus pós-v1**.

### 3. Entrega Contínua (CD) via GHCR → Railway ("Build Once, Deploy Anywhere")
- Conforme evoluído no [ADR-024](./ADR-024-ambiente-homologacao-staging-e-promocao-producao.md), após `ci.yml` verde na `main`, `cd.yml` faz build (`linux/amd64` com cache BuildKit `type=gha`), executa o **smoke test completo** (`node dist/db/migrate.js` + `api` + `web` + `SIGTERM`), publica no **GHCR** (`:<sha>` e `:staging`) e faz redeploy **sequencial com polling** (`api` aguardando `SUCCESS` em `railway deployment list --json` antes de disparar `web`) em `staging`; após aprovação humana, `promote.yml` promove via **`docker buildx imagetools create`** (`:production` e `:latest`, sem rebuild) e repete o redeploy sequencial com polling (`api` → `web`) em `production`.

## Consequências

### Positivas
- Regra 3 do Object Calisthenics ganha aplicação concreta e didática sem inflar o código com classes vazias.
- O Stryker prova que a cobertura de 90–100% em `domain/` e `app/usecases/` é real (testando bordas de validação e lógica) sem tornar os PRs lentos.
- O **exato container** validado no smoke test é o que vai para produção na Railway, com histórico versionado por SHA para rollback rápido e economia de tempo/crédito de build na Railway.

### Trade-offs e Pontos de Atenção
- Configurar GHCR + Railway exige um passo inicial extra no setup da conta (apontar serviços para Docker Image do GHCR e adicionar `RAILWAY_STAGING_TOKEN` / `RAILWAY_PRODUCTION_TOKEN` nos secrets do GitHub; se o repositório for privado, cadastrar credencial `read:packages` na Railway).
- O workflow semanal do Stryker pode revelar mutantes vivos depois do merge, que serão tratados em PRs de melhoria de testes.

## Valor Didático (Curso)
Fecha o curso em nível de engenharia sênior: Value Objects na dose certa, diferença prática entre cobertura de linhas e Mutation Testing (Stryker), e pipeline completo de CI + CD com Container Registry (GHCR) no padrão *build once, deploy anywhere*.
