# 10 — Progresso das Etapas e Diário de Execução

Este documento é o **ponto oficial de retomada** entre sessões de trabalho (humanos e agentes de IA). O roadmap da v1 foi dividido em **5 macroetapas e 13 subetapas curtas (`1.1` a `5.2`)** para que cada entrega caiba com folga em uma janela de tokens de 5 horas, sempre terminando com código validado e estado limpo.

---

## Resumo Rápido para Retomada

- **Fase atual:** **v1 100% concluída!** Todas as **5 macroetapas e 13 subetapas (`1.1` a `5.2`)** foram implementadas, validadas e integradas na `main` com tags `aula-01-01` a `aula-05-02`.
- **Última entrega concluída:** **Subetapa `5.2`** — CD (`cd.yml` + `promote.yml`), GHCR, Railway e Guia Perfil Curso / Coolify (2026-12-30).
- **Próxima subetapa:** Nenhuma na v1 — pronto para conectar os segredos da Railway (`RAILWAY_STAGING_TOKEN` / `RAILWAY_PRODUCTION_TOKEN`) seguindo [`docs/11-guia-de-deploy-railway-e-coolify.md`](./11-guia-de-deploy-railway-e-coolify.md).
- **Bloqueios ou pendências:** Nenhum.
- **Onde conferir escopo e DoD da próxima subetapa:** [08 — UI, Testes e CI/CD](./08-ui-testes-e-ci-cd.md), [ADR-027](./05-adrs/ADR-027-design-e-padroes-codigo-frontend.md) e [ADR-028](./05-adrs/ADR-028-direcao-visual-home-demo-ilustracoes-svg.md).

---

## Protocolo Obrigatório de Cada Subetapa

1. **Ao iniciar uma sessão:** leia o bloco **Resumo Rápido para Retomada** acima e a entrada da última subetapa concluída — evite reler toda a documentação sem necessidade.
2. **Durante a subetapa:** mantenha o foco estrito no escopo da subetapa atual (sem antecipar tarefas da próxima).
3. **Ao concluir a subetapa:**
   - Rode as validações previstas no DoD (ex.: `./dev verify` quando aplicável).
   - Atualize a tabela de status abaixo, o **Resumo Rápido para Retomada** e adicione um registro no **Diário de Execução** com: o que foi entregue, validações executadas, decisões/desvios (com ADR se houver) e o ponto exato de retomada.
   - Atualize a linha de fase em [`AGENTS.md`](../AGENTS.md) e [`README.md`](../README.md) quando mudar de macroetapa.

---

## Quadro Geral das 13 Subetapas

| Subetapa | Macroetapa | Escopo Resumido | Status | Data | PR / Tag |
| --- | --- | --- | --- | --- | --- |
| **1.1** | Etapa 1 — Fundação | Docker (`compose.yaml`, `compose.test.yaml`, `dev.Dockerfile`), `./dev`/`dev.ps1`, `.devcontainer/`, pnpm, Turborepo, Vite+ e `.env.example` | Concluída | 2026-12-30 | #1 / `aula-01-01` |
| **1.2** | Etapa 1 — Fundação | Scaffolds mínimos (`api`, `web`, `contracts`) e Gate de PoC (`vp`, cobertura, `tsdown`, `nitro`, Zed, `turbo prune`, Stryker) | Concluída | 2026-12-30 | #2 / `aula-01-02` |
| **2.1** | Etapa 2 — Fatia E2E | `packages/contracts` (12 procedures + Zod v4 + `illustration`), schema Drizzle, migrations e `migrate.ts` | Concluída | 2026-12-30 | #3 / `aula-02-01` |
| **2.2** | Etapa 2 — Fatia E2E | `apps/api/src/main/`, Better Auth e-mail/senha, Proxy Same-Origin e 1ª fatia E2E (`/`, `/sign-in`, `/sign-up`, `/lists`) | Concluída | 2026-12-30 | #4 / `aula-02-02` |
| **3.1** | Etapa 3 — Backend | Domínio completo (VOs seletivos, `ListIllustration`), casos de uso, Object Calisthenics e cobertura `95%/90%` | Concluída | 2026-12-30 | #5 / `aula-03-01` |
| **3.2** | Etapa 3 — Backend | Repositórios Drizzle, `DrizzleListOwnershipChecker`, `Reorder` com advisory lock, Contract Tests (`postgres-test`) e teste de `error-codes.md` | Concluída | 2026-12-30 | #6 / `aula-03-02` |
| **3.3** | Etapa 3 — Backend | OAuth Google/GitHub, rate limit, Pino com redação, `/health` + `/health/ready`, Graceful Shutdown, Scalar `/docs`, `db:seed` e `dependency-cruiser` | Concluída | 2026-12-30 | #7 / `aula-03-03` |
| **4.1** | Etapa 4 — Frontend | Base visual *CSS Awards*, tema anti-FOUC, shadcn Base UI (`≤ 150` linhas), toast nativo, `WorkspaceDataSource` e **15 SVGs 2D** animados no hover | Concluída | 2026-12-30 | #8 / `aula-04-01` |
| **4.2** | Etapa 4 — Frontend | `/sign-in` e `/sign-up` com `Tabs` ilustrados, `/lists` com cards coloridos, seletor de 15 SVGs + 6 cores e transição expandindo SVG na tela | Concluída | 2026-12-30 | #9 / `aula-04-02` |
| **4.3** | Etapa 4 — Frontend | `/lists/$listId`, tarefas escaneáveis por cor semântica, filtros na URL, `Motion Reorder` (drag + teclado + `aria-live`), `AlertDialog` e `error-messages.ts` | Concluída | 2026-12-30 | #10 / `aula-04-03` |
| **4.4** | Etapa 4 — Frontend | Home `/` em 3 partes (Header **"Entrar"** + Hero, Demo `localStorage` TTL 7d/limites, Footer), `GET /api/health`, `ENABLE_REDACT`, selo `staging`, testes e validação no build Nitro | Concluída | 2026-12-30 | #11 / `aula-04-04` |
| **5.1** | Etapa 5 — CI/CD e Deploy | Ruleset `main`, PR template, Dependabot, `docker/{api,web}.Dockerfile`, `--profile prod` local, `pr-title.yml`, `ci.yml` e `mutation.yml` | Concluída | 2026-12-30 | #12 / `aula-05-01` |
| **5.2** | Etapa 5 — CI/CD e Deploy | `cd.yml` (smoke test + GHCR + `staging` sequencial), `promote.yml` (`production`), Railway e guia Perfil Curso (\$0) + Coolify | Concluída | 2026-12-30 | #13 / `aula-05-02` |

---

## Diário de Execução

### Etapa 0 — Planejamento Completo da v1 (`Concluída` em 2026-12-30)
- **Entregues:** Documentação base (`docs/01` a `docs/10`, `glossary.md`, `error-codes.md`), **28 ADRs** (`ADR-001` a `ADR-028`), `README.md` e `AGENTS.md`.
- **Validações:** Duas auditorias multi-agente (nota final 8,6/10 — **GO definitivo**), revisão de consistência entre ADRs, rotas, códigos de erro (15 erros de domínio) e roadmap.
- **Decisões de destaque:** Stack TS end-to-end Docker-first (`Node 24 LTS`, `oRPC`, `Fastify`, `Better Auth`, `Drizzle`, `TanStack Start + Nitro`, `Base UI`, `Motion` core MIT, `Vite+`), política Open-Source-First (`ADR-025`), padrões de código Backend (`ADR-026`) e Frontend (`ADR-027`), direção visual *CSS Awards* + Home 3 partes + Demo `localStorage` (TTL 7 dias, 5 listas / 20 tarefas) + 15 SVGs 2D (`ADR-028`), e divisão em 13 subetapas para caber em janelas de 5h.
- **Próximo passo exato:** Iniciar **Subetapa 1.1** criando os arquivos de infraestrutura Docker, monorepo pnpm/Turborepo, Vite+ raiz e Dev Container.

### Subetapa 1.1 — Infraestrutura Docker, Monorepo e Dev Container (`Concluída` em 2026-12-30)
- **Entregues:**
  - Docker & Dev Containers: `docker/dev.Dockerfile` (`node:24-slim` / `v24.24.0` + `pnpm@10.34.10` + UID/GID + mount points com `chown` + `npm_config_store_dir=/workspace/node_modules/.pnpm-store`), `compose.yaml` (`deps`, `postgres:17-alpine`, `api`, `web`, `cli` com imagem compartilhada `todolist-ts-dev:local`), `compose.test.yaml` (`postgres-test` em `tmpfs` + `cli-test`), `.devcontainer/devcontainer.json` (Zed + VS Code) e `.devcontainer/compose.devcontainer.yaml` (`workspace` com `init: true`).
  - Wrappers & Ambiente: `./dev` (POSIX `sh` executável com autodetecção de `/.dockerenv`), `dev.ps1` (PowerShell), `.env.example`, `.gitignore` e `.dockerignore`.
  - Monorepo & Qualidade: `package.json` raiz (`vite-plus@1.12.0`, `turbo@2.11.18`, `typescript@7.1.2`, `dependency-cruiser@18.9.1`, `@types/node@24.19.5`), `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `turbo.json` (`//#check`, `build`, `test`, `test:int`, `arch`, `dev`), `vite.config.ts` (Oxfmt + Oxlint type-aware + Object Calisthenics calibrado no backend + limites de componentização `≤ 150` linhas no frontend), `tsconfig.json`, `packages/tsconfig/{base,node,react}.json` e `package.json` placeholders em `apps/{api,web}` e `packages/contracts`.
- **Validações:**
  - `docker compose config` verde para `compose.yaml`, `compose.test.yaml` e `.devcontainer/compose.devcontainer.yaml` (testado inclusive a partir de `.devcontainer/`).
  - `./dev up:d --build` subiu `deps`, `postgres` (`healthy`), `api` e `web` sem Node no host; `node -v` confirmou `v24.24.0` com `crypto.randomUUIDv7()` nativo.
  - `./dev test:int` subiu `postgres-test` em `tmpfs` (`healthy`) e executou o script de integração.
  - Serviço `workspace` do Dev Container validou `/.dockerenv`, autodetecção do `./dev` e `./dev verify` (`10/10` tarefas, `vp check` 0 erros/0 warnings).
  - `pnpm store path` validado em `/workspace/node_modules/.pnpm-store/v10` (sem `.pnpm-store` no host, sem `EXDEV`, `pnpm-lock.yaml` pertencendo ao UID/GID do host).
- **Decisões / Ajustes:**
  - Adicionado `image: todolist-ts-dev:local` em todos os serviços dev para evitar colisão com imagens locais de outros projetos chamados `todolist` e compilar `dev.Dockerfile` uma única vez.
  - Usado `npm_config_store_dir` (em vez de `PNPM_STORE_DIR`) + `npm_config_confirm_modules_purge=false` no `dev.Dockerfile`, pois o pnpm v10 lê `npm_config_store_dir` para fixar a loja dentro do volume Docker.
  - Em `package.json`, `check` executa `vp check` diretamente e `verify` chama `turbo run //#check arch test build` (evitando recursão do `//#check` no Turborepo).
- **Próximo passo exato:** Executar **Subetapa 1.2** — substituir os placeholders de `apps/api`, `apps/web` e `packages/contracts` por scaffolds mínimos (`hello-world` + 1 função pura + 1 teste cada) e rodar o **Gate de PoC (30 min)** (`vp lint` + coverage `95%/90%`, `dependency-cruiser`, `tsdown` com `dist/main/server.js` e `dist/db/migrate.js`, `nitro/vite` v3 standalone `.output/server/index.mjs`, `turbo prune --docker` e PoC de 15 min do Stryker).

### Subetapa 1.2 — Scaffolds Mínimos e Gate de PoC (`Concluída` em 2026-12-30)
- **Entregues:**
  - `packages/contracts`: `tsdown` (`fixedExtension: false` → `dist/index.js` + `dist/index.d.ts`), `zod@4.6.7`, `healthResponseSchema` + `createHealthPayload` e teste em `vp test`.
  - `apps/api`: `fastify@5.12.10`, `pino@10.4.0`, `tsx@4.23.18`, `tsdown@0.23.13` (`dist/main/server.js` e `dist/db/migrate.js`, `pino` externo e `@todolist/contracts` empacotado), `.dependency-cruiser.cjs` (todas as 11 regras Clean Arch + Feature-Based), `vitest.config.ts` (thresholds `95%`/`90%`), `stryker.config.mjs`, `DomainError`, `InvalidUniqueIdError`, `UniqueId` (UUIDv7 nativo Node 24) + testes, `migrate.ts`, `main/app.ts` (`/health`) e `main/server.ts` (Graceful Shutdown).
  - `apps/web`: `@tanstack/react-start@1.170.3`, `@tanstack/react-router@1.172.1`, `nitro@3.0.26122300`, `react@19.3.1`, `vite.config.ts` **100% autocontido**, `.dependency-cruiser.cjs` (incluindo `no-radix-ui`), `router.tsx`, `__root.tsx`, `/` (`HomePreview` via API pública de `features/home`), `/api/health` e `format-greeting` + teste.
  - `docker/dev.Dockerfile`: adicionado `procps` (`ps`) para suporte completo ao Stryker e ferramentas de processo no container.
- **Validações (Gate de PoC completo):**
  - `./dev verify`: `10/10` tarefas verdes (`//#check` 0 erros/0 warnings, `depcruise` 0 violações em `api` e `web`, `vp test` com cobertura `100%` em `UniqueId`, builds de todos os workspaces).
  - `tsdown` runtime: `node dist/db/migrate.js` + `node dist/main/server.js` (`GET /health` `200`, `SIGTERM` exit `0`).
  - `nitro/vite` v3 standalone: `node .output/server/index.mjs` (`GET /api/health` `200`, `GET /` SSR HTML + shutdown limpo no `SIGTERM`).
  - `turbo prune --docker`: validado para `@todolist/api` e `@todolist/web` com `apps/web/vite.config.ts` autocontido.
  - **PoC Stryker (`ADR-023`) — APROVADA (GO na v1):** `@stryker-mutator/vitest-runner@10.3.0` + `@stryker-mutator/typescript-checker@10.3.0` (checker nativo TypeScript 7.1+) rodou sobre `vite-plus` sob pnpm estrito **sem duplicar `vitest`**, atingindo **100% de mutation score** em `UniqueId`.
- **Decisões / Ajustes:**
  - Definido `fixedExtension: false` nos `tsdown.config.ts` para emitir `.js`/`.d.ts` (ESM via `"type": "module"`), garantindo `dist/main/server.js` e `dist/db/migrate.js`.
  - No `.dependency-cruiser.cjs` do `web`, excluído da regra `no-circular` apenas o arquivo gerado `src/routeTree.gen.ts` (que referencia `router.tsx` por tipagem do TanStack Router).
  - Stryker confirmado oficialmente na v1 com `plugins` explícitos em `apps/api/stryker.config.mjs`.
- **Próximo passo exato:** Executar **Subetapa 2.1** — implementar os 12 contratos oRPC v1 + `VALIDATION_FAILED` + `ApiErrorCode` + Zod v4 (`lists.illustration`) em `packages/contracts`, mais schema Drizzle (Better Auth + `lists` + `tasks`), migrations SQL e `src/shared/infra/db/migrate.ts` real validado em banco limpo.

### Subetapa 2.1 — Contratos oRPC e Banco (Drizzle + Migrations) (`Concluída` em 2026-12-30)
- **Entregues:**
  - `packages/contracts`: `@orpc/contract@1.17.4` + `zod@4.6.7`, catálogo completo das **12 procedures** (`auth.getEnabledProviders`, `lists.{list,create,update,reorder,delete}`, `tasks.{listByList,create,update,toggleStatus,reorder,delete}`), `VALIDATION_FAILED: { status: 400 }`, todos os 15 códigos de erro de domínio e 6 de infra (`ApiErrorCode` / `DomainErrorCode`), validação de data civil `YYYY-MM-DD`, limites de reordenação (`200` listas / `500` tarefas), 6 cores e **15 ilustrações SVG 2D (`LIST_ILLUSTRATIONS`)**.
  - `apps/api`: `drizzle-orm@0.45.4`, `drizzle-kit@0.31.11`, `pg@8.23.1`, `@orpc/server@1.17.4`, `better-auth@1.7.32`, schemas `auth.schema.ts` (Better Auth `user`/`session`/`account`/`verification` com `id` `text`), `lists.schema.ts` (`id` `uuid`, `user_id` `text` FK cascade, `illustration`, `CHECK (position >= 0)`, índice `(user_id, position)`), `tasks.schema.ts` (`due_date` `date`, `CHECK (position >= 0)`, índices `(list_id, position)` e `(list_id, status)`), `db/client.ts` (`createDatabase` sem singleton global), `db/migrate.ts` (`drizzle-orm/node-postgres/migrator`) e migration inicial `migrations/0000_ancient_typhoid_mary.sql`.
  - Domínio alinhado ao catálogo: renomeado `InvalidUniqueIdError` → `InvalidIdError` (`INVALID_ID`) conforme `docs/error-codes.md`.
- **Validações:**
  - `./dev db:generate` gerou migration SQL com todas as 6 tabelas, 4 FKs `ON DELETE cascade`, 2 `CHECK` constraints e 6 índices.
  - `node apps/api/dist/db/migrate.js` rodou 2x seguidas em banco limpo `postgres-test` (`tmpfs`), confirmando criação das 6 tabelas, constraints e idempotência.
  - `./dev verify`: `10/10` tarefas verdes (`//#check` 37 arquivos 0 erros/0 warnings, `depcruise` 0 violações, testes `contracts`/`api`/`web` 100% verdes).
- **Decisões / Ajustes:**
  - `drizzle.config.ts` lista os 3 arquivos `*.schema.ts` diretamente em array (sem barrel file `index.ts` interno em `apps/api`, seguindo ADR-026).
  - `tsdown.config.ts` mantém `pg` externo (`neverBundle`) junto com `pino`.
- **Próximo passo exato:** Executar **Subetapa 2.2** — configurar `apps/api/src/main/` (validação de env Zod v4, Better Auth e-mail/senha, plugins Fastify encapsulados `/rpc/*` e `/api/auth/*` com `getSetCookie()`, handlers iniciais de listas/tarefas) + `apps/web` (Proxy Same-Origin endurecido, cliente oRPC + TanStack Query e 1ª fatia E2E navegável de `/`, `/sign-in`, `/sign-up` e `/lists`).

### Subetapa 2.2 — Auth Básica, Proxy e 1ª Fatia Vertical E2E (`Concluída` em 2026-12-30)
- **Entregues:**
  - `apps/api`: `parseApiEnv` (Zod v4 com pareamento OAuth e segredo `>= 32` chars), `createAuth` (Better Auth `1.7.32` + Drizzle adapter `pg`, `disableImplicitLinking: true`, `useSecureCookies`, `trustedProxyHeaders`, sessão 7d/1d), plugins Fastify encapsulados e separados (`/api/auth/*` com `getSetCookie()` + `/rpc/*` com `@orpc/server/fastify` e mapeamento `ValidationError` → `VALIDATION_FAILED`), 12 procedures implementadas (`auth`, `lists`, `tasks`), `DrizzleListsRepository` e `DrizzleTasksRepository` (com `pg_advisory_xact_lock`, batch reorder SQL e `DrizzleListOwnershipChecker`), além dos testes unitários de todos os casos de uso.
  - `apps/web`: Proxy Same-Origin endurecido (`same-origin-proxy.ts` + testes unitários cobrindo allowlist, anti-SSRF/traversal, CSRF `Origin`/MIME, `redirect: 'manual'`, `getSetCookie()`, anti-spoofing de IP e `x-request-id`), rotas proxy `/api/auth/$` e `/rpc/$`, cliente oRPC + TanStack Query (`orpc.ts`), cliente Better Auth same-origin (`auth-client.ts`), e 1ª fatia vertical navegável (`/`, `/sign-in`, `/sign-up`, `/lists`).
  - `apps/web/vite.config.ts`: configurado `nitro.devServer.accessControl` confiando exclusivamente nas sub-redes privadas Docker (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `fc00::/7`) e host `web`, além de `server.allowedHosts`.
- **Validações:**
  - `./dev verify`: `10/10` tarefas verdes (`vp check` 112 arquivos / 0 erros e 0 warnings sob Object Calisthenics e limite de 150 linhas no front, `depcruise` 0 violações em `api` e `web`, `vp test --coverage` dentro de `95%/90%`, 3 builds verdes).
  - Teste E2E ao vivo no Docker (`./dev up:d` + `./dev db:migrate` + fluxo real contra `http://localhost:3000`): Home SSR (`Entrar`) → SignUp Better Auth via Proxy + `Set-Cookie` → bloqueio CSRF `403` em `Origin` inválido → `lists.create` (`illustration: 'rocket'`) → `tasks.create` → `tasks.toggleStatus` → `lists.list` validando contadores `1/1`.
- **Decisões / Ajustes:**
  - `ListNotFoundError` (`LIST_NOT_FOUND`) posicionado em `shared/domain/errors/` para uso compartilhado por `lists` e `tasks` sem violar `no-cross-feature-imports` nem duplicar código de erro.
  - Descoberto em teste real que o Nitro v3 bloqueia IPs da rede bridge Docker no dev server por padrão; resolvido com `devServer.accessControl.trustedIPs` restrito a sub-redes privadas RFC1918/ULA.
- **Próximo passo exato:** Executar **Subetapa 3.1** — implementar todos os Value Objects seletivos (`UserId`, `Position`, `ListTitle`, `TaskTitle`, `TaskDescription`), entidades completas `List` e `Task` (`create`, `reconstitute`, `toSnapshot()`, `complete()`/`reopen()` idempotentes, `dueDate` civil, `ListIllustration`), todos os 15 erros de domínio, Test Data Builders (`*.builder.ts`) e testes unitários atingindo `>= 95%/90%` em `domain/` e `app/usecases/`.

### Subetapa 3.1 — Domínio, Value Objects e Casos de Uso (`Concluída` em 2026-12-30)
- **Entregues:**
  - Todos os **6 Value Objects seletivos** (`UniqueId` UUIDv7 nativo, `UserId`, `Position`, `ListTitle`, `TaskTitle`, `TaskDescription`).
  - Todos os **15 erros de domínio** 1:1 com `docs/error-codes.md` (`InvalidIdError`, `InvalidUserIdError`, `InvalidPositionError`, `ListNotFoundError`, `InvalidListTitleError`, `InvalidListColorError`, `InvalidListIllustrationError`, `InvalidListReorderError`, `InvalidTaskTitleError`, `InvalidTaskDescriptionError`, `InvalidTaskPriorityError`, `InvalidTaskStatusError`, `InvalidTaskDueDateError`, `TaskNotFoundError`, `InvalidTaskReorderError`).
  - Entidades ricas `List` (com `color`, `illustration` nas 15 opções SVG, `rename`, `changeColor`, `changeIllustration`, `updatePosition`, `reconstitute`, `toSnapshot`) e `Task` (com `complete`/`reopen` idempotentes, `toggleStatus`, `updateDetails`, data civil `YYYY-MM-DD`, consistência `status`/`completedAt`).
  - Todos os **11 casos de uso** validando entidades, VOs, ownership e limites de reordenação (`200`/`500`) + Test Data Builders (`ListBuilder`, `TaskBuilder`) e suítes unitárias completas.
- **Validações:**
  - `./dev verify`: `10/10` tarefas verdes (`vp check` 118 arquivos / 0 erros e 0 warnings sob Object Calisthenics estrito `15`/`100`, `depcruise` 0 violações, cobertura `100%` linhas/funções/statements e `>97%` branches em `domain/` e `app/usecases/`).
- **Decisões / Ajustes:**
  - Em `apps/api/.dependency-cruiser.cjs`, liberado o uso de `__tests__/*.builder.ts` apenas em arquivos de teste (`*.spec.ts`, `*.int-spec.ts`, `*.contract.ts`) dentro de `domain/` e `app/`, mantendo produção 100% isolada.
- **Próximo passo exato:** Executar **Subetapa 3.2** — criar *Repository Contract Tests* (`lists-repository.contract.ts` com `seedTask` e `tasks-repository.contract.ts`) executando no fake *in-memory* e em `postgres-test`, teste de concorrência real no `Reorder` sob `pg_advisory_xact_lock`, e teste automatizado de sincronia 1:1 das Seções 1–3 de `docs/error-codes.md` (15 erros de domínio).

### Subetapa 3.2 — Repositórios Drizzle, Reorder Concorrente e Contract Tests (`Concluída` em 2026-12-30)
- **Entregues:**
  - *Repository Contract Tests* (`lists-repository.contract.ts` com `seedTask` para contadores `ListSummary` e `tasks-repository.contract.ts` validando filtros, ownership e mapeamento FK `23503` → `ListNotFoundError`).
  - Fakes *in-memory* (`InMemoryListsRepositoryFake` e `InMemoryTasksRepositoryFake`) e execução dos Contract Tests em unidade (`*.spec.ts`) e em PostgreSQL real `postgres-test` (`*.int-spec.ts` + `vitest.int.config.ts` + `test-db.helper.ts`).
  - Testes reais de concorrência (`Promise.all` x 8 em `createAtEnd` + `reorder` concorrente sob `pg_advisory_xact_lock`) e `ON DELETE CASCADE` em `postgres-test`.
  - Teste automatizado de sincronia 1:1 do catálogo vivo (`error-catalog.spec.ts`), validando os **15 erros de domínio** (`*.error.ts`) contra `@todolist/contracts` e Seções 1–3 de `docs/error-codes.md`, mais mapeamento de `ValidationError` → `VALIDATION_FAILED`.
- **Validações:**
  - `./dev verify`: `10/10` tarefas verdes (`vp check` 129 arquivos / 0 erros e 0 warnings, `depcruise` 0 violações, testes unitários + Contract Tests em fakes + catálogo vivo de erros 100% verdes).
  - `./dev test:int` no `postgres-test` (`tmpfs`): 2 suítes / 7 testes de integração (Contract Tests Drizzle + concorrência `pg_advisory_xact_lock` + cascade) passando em **1,34s**.
- **Decisões / Ajustes:**
  - `apps/api/vitest.int.config.ts` usa `fileParallelism: false` para que as suítes compartilhem o banco `postgres-test` em RAM com truncamento limpo sem disputa entre arquivos.
- **Próximo passo exato:** Executar **Subetapa 3.3** — adicionar `@fastify/rate-limit`, Pino com redação (`redact` + serializer mascarando `code`/`state`/`token` OAuth + `x-request-id` + `pino-pretty` só em dev), `GET /health/ready` (`SELECT 1` timeout 2s → `200`/`503 NOT_READY`), OpenAPI/Scalar em `/docs` (`APP_ENV=development`), `apps/api/src/main/seed.ts` seguro (`auth.api.signUpEmail` + trava anti-prod) e testes de integração de Pino, healthchecks, rate limit e seed idempotente (2x).

### Subetapa 3.3 — OAuth, Segurança, Observabilidade e Seed (`Concluída` em 2026-12-30)
- **Entregues:**
  - Observabilidade Pino (`shared/infra/observability/logger.ts` + `logger.spec.ts`): redação `[Redacted]` de headers (`authorization`, `cookie`, `set-cookie`) e payloads (`password`, `token`, `secret`), serializer customizado mascarando query OAuth (`code`, `state`, `token`), `pino-pretty` restrito a `APP_ENV=development`, correlação `x-request-id` validada/propagada e logs silenciados para sondas `/health*`.
  - Sondas de saúde (`main/plugins/health.plugin.ts`): `GET /health` (liveness) e `GET /health/ready` (`SELECT 1` com timeout de 2s retornando `200` ou `503 NOT_READY`).
  - Rate limit (`@fastify/rate-limit@11.3.1` em `rpc.plugin.ts`): proteção por IP confiável retornando `429 TOO_MANY_REQUESTS`.
  - Documentação OpenAPI + Scalar (`@orpc/openapi`, `@orpc/zod/zod4` em `docs.plugin.ts`): `/docs` e `/docs/openapi.json` servidos exclusivamente quando `APP_ENV === 'development'` (`404` em `staging`/`production`).
  - Seed idempotente e seguro (`main/seed.ts`, `pnpm db:seed`): usa `auth.api.signUpEmail` para gerar hash `scrypt` válido no Better Auth, cria 3 listas coloridas com ilustrações SVG e tarefas demo, e recusa execução se `APP_ENV=production` ou `ALLOW_DB_SEED !== 'true'`.
- **Validações:**
  - `./dev verify`: `10/10` tarefas verdes (`vp check` 135 arquivos / 0 erros e 0 warnings, `depcruise` 0 violações, testes unitários de Pino/domínio/usecases/contratos/proxy 100% verdes).
  - `./dev test:int` (`postgres-test` `tmpfs`): 3 suítes / **11 testes de integração** passando em 2,77s (incluindo `/health`, `/health/ready` 200 e 503, `x-request-id`, `/docs` dev vs prod, rate limit `429`, OAuth `auth.getEnabledProviders`, trava anti-prod do seed e `db:seed` 2x idempotente com login real Better Auth).
- **Decisões / Ajustes:**
  - Nenhum desvio de escopo; backend (`apps/api`) 100% concluído e endurecido para produção.
- **Próximo passo exato:** Executar **Subetapa 4.1** — instalar Tailwind CSS v4, `@base-ui/react`, `motion`, `lucide-react`, `class-variance-authority`, `clsx`, `tailwind-merge`, criar tema híbrido anti-FOUC + paleta vibrante *CSS Awards*, componentes base shadcn Base UI (`≤ 150` linhas/arquivo), toast nativo `@base-ui/react/toast`, `WorkspaceDataSource` e as **15 ilustrações 2D SVG autorais** (`shared/illustrations/`, `≤ 150` linhas cada) com animação no hover.

### Subetapa 4.1 — Base Visual *CSS Awards*, shadcn Base UI e 15 SVGs 2D (`Concluída` em 2026-12-30)
- **Entregues:**
  - Dependências frontend instaladas via Docker (`tailwindcss@4.3.5`, `@tailwindcss/vite@4.3.5`, `@base-ui/react@1.10.0`, `motion@15.0.4`, `lucide-react@1.97.0`, `class-variance-authority@0.7.1`, `clsx@2.1.1`, `tailwind-merge@3.7.3`, `@fontsource-variable/bricolage-grotesque`, `@fontsource-variable/plus-jakarta-sans`).
  - Design system e tema anti-FOUC (`shared/styles/app.css`, `shared/lib/theme.ts`, `shared/components/layout/theme-toggle.tsx`, `shared/components/layout/brand-logo.tsx`, `__root.tsx` com `<ScriptOnce>`, `suppressHydrationWarning`, `<MotionConfig reducedMotion="user">` e `<AppToastProvider>`).
  - Primitivos shadcn/Base UI sem Radix (`shared/components/ui/`: `button`, `input`, `textarea`, `badge`, `field`, `tabs`, `dialog`, `alert-dialog`, `sheet`, `toast` nativo `@base-ui/react/toast` — todos `≤ 150` linhas/arquivo).
  - `WorkspaceDataSource` + `orpcWorkspaceSource` (`shared/lib/workspace-data-source.tsx`, `orpc-workspace-source.ts`), paleta AA de 6 cores (`list-palette.ts`), catálogo pt-BR tipado como `Record<ApiErrorCode, string>` (`error-messages.ts`) e as **15 ilustrações 2D SVG autorais** animadas no hover (`shared/illustrations/`).
- **Validações:**
  - `./dev check` (0 erros e 0 warnings em todo o monorepo, incluindo limites `≤ 150` linhas/arquivo em `ui/` e `illustrations/`).
  - `./dev verify`: `10/10` tarefas verdes (`depcruise` com `no-radix-ui` 0 violações, testes `shared-foundation.spec.ts` validando todos os 15 SVGs, 6 cores e catálogo de erros, builds `contracts`, `api` e Nitro v3 `web` verdes).
- **Decisões / Ajustes:**
  - Nenhum desvio de escopo; toda a base visual está pronta para ser reutilizada tanto nas rotas autenticadas quanto na Demo `localStorage`.
- **Próximo passo exato:** Executar **Subetapa 4.2** — construir `/sign-in` e `/sign-up` com `Tabs` ilustrados e OAuth dinâmico, a tela principal `/lists` com cards coloridos + seletor de 15 SVGs e 6 cores + `AlertDialog` + reordenação, e a transição animada expandindo o SVG da lista na tela (`ListCoverTransition`).

### Subetapa 4.2 — Auth com `Tabs`, Tela de Listas e Transição Fullscreen do SVG (`Concluída` em 2026-12-30)
- **Entregues:**
  - Auth ilustrado (`features/auth/`): `/sign-in` e `/sign-up` com layout editorial vibrante (`AuthArtwork` exibindo artes 2D SVG animadas), shadcn Base UI `Tabs` sincronizadas entre Entrar e Criar conta, `<Field>` + Zod v4 (`auth-schemas.ts` + testes), botões OAuth Google/GitHub dinâmicos (`auth.getEnabledProviders`, `errorCallbackURL: '/sign-in'`), banner `role="alert"` traduzindo `?error=account_not_linked`/`access_denied` e redirecionamento automático para `/lists` se já autenticado.
  - Shell autenticado (`routes/lists.tsx`, `routes/lists/index.tsx`, `routes/lists/$listId.tsx`, `AppShellHeader`, `AuthErrorPanel`): guarda de sessão distinguindo ausência de sessão (redirect `/sign-in`) de erro de API/rede (`AuthErrorPanel` com retry) e logout limpando `queryClient.clear()`.
  - Tela principal `/lists` (`features/lists/`): grid de cards coloridos (`ListCard` com SVG 2D animado no hover + progresso `tabular-nums`), `ListFormDialog` com `role="radiogroup"` acessível de 6 cores e seletor visual das 15 ilustrações SVG 2D, `DeleteListDialog` (`AlertDialog`) exibindo a contagem exata de tarefas em cascata, reordenação via `Motion Reorder` (`ListReorderView`) + teclado com `aria-live="polite"`, e `ListsEmptyState`.
  - Transição expansiva do SVG (`shared/components/layout/list-cover-transition.tsx`): ao clicar em uma lista, a ilustração 2D SVG e a cor da lista expandem cobrindo a tela (ou o frame contido na Demo) respeitando `reducedMotion` antes de abrir `/lists/$listId`.
- **Validações:**
  - `./dev check:fix` (0 erros e 0 warnings em 201 arquivos sob limites `≤ 150` linhas/arquivo e `≤ 80`/`40` linhas/função).
  - `./dev verify`: `10/10` tarefas verdes (`depcruise` 0 violações, testes `auth-schemas.spec.ts` e `reorder-helpers.spec.ts` 100% verdes, build Nitro v3 verde).
- **Decisões / Ajustes:**
  - Estruturado `routes/lists.tsx` como layout autenticado com `<WorkspaceProvider source={orpcWorkspaceSource}>` e sub-rotas `routes/lists/index.tsx` e `routes/lists/$listId.tsx`, permitindo reutilizar `ListsWorkspace` integralmente na Demo da Home (Subetapa 4.4).
- **Próximo passo exato:** Executar **Subetapa 4.3** — construir a experiência completa de `/lists/$listId` com tarefas escaneáveis por cor semântica (sem cor/imagem de card na tarefa), filtros sincronizados na URL, `Motion Reorder` com drag handle bloqueado quando filtros estão ativos + controles de teclado + `aria-live`, e ações de edição/exclusão com `Sheet` mobile.

### Subetapa 4.3 — Tela de Tarefas Escaneáveis, Filtros na URL e `Motion Reorder` (`Concluída` em 2026-12-30)
- **Entregues:**
  - Rota `/lists/$listId` (`routes/lists/$listId.tsx`) com `validateSearch` (Zod v4) sincronizando filtros de `status` e `priority` na URL.
  - Tela de tarefas (`features/tasks/`): `TasksHeader` com arte SVG 2D e cor da lista ativa + drawer responsivo `ListSwitcherSheet` (shadcn Base UI `Sheet`, sem `sidebar.tsx`) + `DeleteActiveListDialog` redirecionando para `/lists` ao excluir a lista aberta.
  - Tarefas sem cor de card nem imagem própria (`TaskItem` + `TaskBadges`), exibindo pílulas semânticas AA de `status` (Pendente/Concluída), `priority` (Baixa/Média/Alta) e `dueDate` civil (`overdue` / `today` / `upcoming`), além de `TaskFormDialog` (`<Field>` + `role="radiogroup"`) e `DeleteTaskDialog` (`AlertDialog`).
  - `Motion Reorder` com drag handle dedicado (`useDragControls`, `dragListener={false}`, `touch-action: none`) disparando mutação apenas em `onDragEnd` quando a ordem muda, bloqueio explícito de reordenação quando filtros estão ativos (`TaskFilterBar` com aviso + botão "Limpar filtros") e botões de teclado (*Mover para cima/baixo*) com anúncios em `aria-live="polite"`.
- **Validações:**
  - `./dev check:fix` (0 erros e 0 warnings em 215 arquivos, todos respeitando limites `≤ 150` linhas/arquivo e `≤ 80`/`40` linhas/função).
  - `./dev verify`: `10/10` tarefas verdes (`depcruise` 0 violações, testes `task-helpers.spec.ts` cobrindo filtros, `dueDate` e reordenação, build Nitro v3 verde).
- **Decisões / Ajustes:**
  - `TasksWorkspace` consome integralmente `useWorkspace()` e recebe `filters`/`onFiltersChange` via props, pronto para rodar tanto em `/lists/$listId` (URL search params) quanto na Demo `localStorage` da Home (estado local).
- **Próximo passo exato:** Executar **Subetapa 4.4** — construir a Home pública `/` em 3 partes (Header com botão **"Entrar"** + Hero *CSS Awards*, Demo interativa completa em largura reduzida salva em `localStorage` com TTL de 7 dias e limites 5 listas / 20 tarefas, e Footer), selo `staging` + `X-Robots-Tag`/`robots.txt`, headers de segurança HTTP, suporte a `ENABLE_REDACT` e validação no build Nitro standalone.

### Subetapa 4.4 — Home em 3 Partes, Demo `localStorage`, Redact e Selo `staging` (`Concluída` em 2026-12-30)
- **Entregues:**
  - Home pública `/` em 3 partes (`features/home/`): `HomeHeader` com botão **"Entrar"** → `/lists`, `HomeHero` editorial vibrante *CSS Awards* com galeria interativa de artes 2D SVG animadas, seção da demonstração por composição (`demoSlot`) e `HomeFooter`.
  - Demo interativa completa (`features/demo/`): `DemoWorkspaceProvider` implementando `WorkspaceDataSource` em `localStorage` com validação Zod v4, TTL automático de **7 dias**, limites de **5 listas / 20 tarefas por lista**, auto-recuperação de JSON corrompido e botão *Reiniciar*, renderizando as mesmas UIs `ListsWorkspace` (com transição SVG contida) e `TasksWorkspace` dentro do frame reduzido `DemoAppFrame`.
  - Produção & Homologação (`apps/web`): `APP_ENV` lido via server function SSR em `__root.tsx` (zero `VITE_*`), `StagingBanner` visual em `staging`, `routes/robots[.]txt.ts` (`Disallow: /` em `staging`), `apps/web/src/start.ts` (`requestMiddleware` injetando `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `HSTS` em HTTPS e `X-Robots-Tag: noindex, nofollow` em `staging`), e **`@tanstack/redact@0.5.5`** ativado no Vite com flag de rollback `ENABLE_REDACT=false`.
  - Correção de governança em `turbo.json`: `//#check` agora depende de `@todolist/contracts#build`, eliminando corrida de limpeza de `dist/` durante lint type-aware paralelo.
- **Validações:**
  - `./dev check:fix && ./dev verify`: `10/10` tarefas verdes (0 erros e 0 warnings em 231 arquivos, `depcruise` 0 violações, testes `demo-storage.spec.ts` e `security-headers.spec.ts` 100% verdes).
  - Build Nitro v3 standalone validado ao vivo (`node apps/web/.output/server/index.mjs`) com `APP_ENV=staging` (confirmando banner, `X-Robots-Tag: noindex, nofollow`, `HSTS`, `X-Frame-Options: DENY`, `/robots.txt`, `/api/health`, SSR da Demo e `SIGTERM` exit `0`) e com `ENABLE_REDACT=true` (`HTTP 200` + `SIGTERM` exit `0`).
- **Decisões / Ajustes:**
  - `@tanstack/redact@0.5.5` validado com sucesso no build Nitro v3 + TanStack Start + Base UI + Motion, habilitado por padrão com kill-switch `ENABLE_REDACT=false`.
- **Próximo passo exato:** Executar **Subetapa 5.1** — criar `docker/api.Dockerfile` e `docker/web.Dockerfile` multi-stage (`turbo prune --docker`, usuário não-root `node`, zero `drizzle-kit`/pnpm/`node_modules` finais), ativar `profiles: ["prod"]` em `compose.yaml` validando o stack de produção localmente, e adicionar `.github/ruleset-main.json`, `.github/pull_request_template.md`, `.github/dependabot.yml` e workflows `pr-title.yml`, `ci.yml` e `mutation.yml`.

### Subetapa 5.1 — Dockerfiles de Produção, `--profile prod`, Ruleset e CI (`Concluída` em 2026-12-30)
- **Entregues:**
  - `docker/api.Dockerfile`: multi-stage com `turbo prune @todolist/api --docker`, build `tsdown` (`dist/main/server.js` + `dist/db/migrate.js`), `pnpm --prod deploy --legacy` + imagem final `node:24-slim` não-root (`node`), sem `drizzle-kit` e sem `pnpm`.
  - `docker/web.Dockerfile`: multi-stage com `turbo prune @todolist/web --docker`, build Nitro v3 + `@tanstack/redact` (`ARG ENABLE_REDACT=true`, zero `VITE_*`) + imagem final `node:24-slim` não-root (`node`) contendo apenas `.output/` (zero `node_modules` e zero `pnpm`).
  - `compose.yaml` (`profiles: ['prod']`): serviços `migrate`, `api-prod` (porta `4001`, healthcheck `/health/ready`) e `web-prod` (porta `4000`, healthcheck `/api/health`) integrados ao atalho `./dev prod` e `dev.ps1`.
  - Governança Git & CI (`.github/`): `ruleset-main.json` (somente PR + Squash merge + checks obrigatórios), `pull_request_template.md`, `dependabot.yml`, `workflows/pr-title.yml`, `workflows/ci.yml` (Postgres 17 + `pnpm verify` + `pnpm test:int` + build BuildKit das 2 imagens) e `workflows/mutation.yml` (Stryker semanal + relatório HTML).
- **Validações:**
  - Smoke test completo do perfil de produção (`docker compose --profile prod up -d --build postgres migrate api-prod web-prod`): `migrate` exit `0`, containers não-root (`node`) sem `drizzle-kit`/`pnpm`/`node_modules` (web), `/health/ready` `200`, `/api/health` `200`, SSR `/` e `/sign-in` com headers de segurança, `/robots.txt`, proxy RPC `POST /rpc/auth/getEnabledProviders` `200` e `docker stop` (`SIGTERM`) retornando exit code `0` em ambos.
  - `./dev verify`: `10/10` tarefas verdes.
- **Decisões / Ajustes:**
  - `api-prod` e `web-prod` expõem portas `4001` e `4000` por padrão (`PROD_API_PORT`/`PROD_WEB_PORT`) para coexistir sem conflito com as portas de dev (`3001`/`3000`), e `./dev prod` inicia diretamente `postgres migrate api-prod web-prod`.
- **Próximo passo exato:** Executar **Subetapa 5.2** — criar `.github/workflows/cd.yml` (build `linux/amd64` + smoke test completo em container + push GHCR `:<sha>`/`:staging` + redeploy sequencial `api → web` na Railway `staging`) e `.github/workflows/promote.yml` (`docker buildx imagetools create` `:production`/`:latest` sem rebuild + redeploy sequencial na Railway `production`), além do guia final de deploy (Railway Hobby, Perfil Curso \$0 e Coolify).

### Subetapa 5.2 — CD (`cd.yml` + `promote.yml`), GHCR, Railway e Guia de Deploy (`Concluída` em 2026-12-30)
- **Entregues:**
  - `.github/workflows/cd.yml`: acionado após `CI` verde na `main` (e via `workflow_dispatch`), compila imagens `linux/amd64` com cache GHA, executa smoke test completo em rede Docker isolada (`postgres:17-alpine` + `node dist/db/migrate.js` + `api` `/health/ready` + `web` em `APP_ENV=staging` verificando `X-Robots-Tag`, `/robots.txt`, `/api/health`, `/`, `/sign-in`, proxy RPC e `SIGTERM` exit `0`), publica no GHCR (`:<sha>` e `:staging`) e executa redeploy sequencial na Railway `staging` quando `RAILWAY_STAGING_TOKEN` estiver configurado.
  - `.github/workflows/promote.yml`: protegido por `environment: production` (aprovação humana), promove a mesma imagem imutável validada em homologação sem rebuild via `docker buildx imagetools create` (`:production` e `:latest`) e dispara o redeploy sequencial na Railway `production` quando `RAILWAY_PRODUCTION_TOKEN` estiver configurado.
  - `.github/scripts/railway-sequential-redeploy.sh`: script reutilizável que captura o ID de deployment anterior, dispara `railway redeploy --service api --yes`, faz polling até `SUCCESS` (abortando em `FAILED`/`CRASHED`/`REMOVED`) e só então atualiza `web`.
  - [`docs/11-guia-de-deploy-railway-e-coolify.md`](./11-guia-de-deploy-railway-e-coolify.md): guia passo a passo para ativar o Ruleset da `main`, configurar o Environment `production`, subir na Railway Hobby (`staging` + `production`), rodar no Perfil Curso (\$0 na Railway Free) e migrar para Coolify (open source).
- **Validações:**
  - `bash -n .github/scripts/railway-sequential-redeploy.sh` verde.
  - `./dev check:fix && ./dev verify && ./dev test:int` 100% verdes em todo o monorepo.
- **Decisões / Ajustes:**
  - Nenhum desvio de escopo; todas as 13 subetapas da v1 concluídas e tagueadas de `aula-01-01` a `aula-05-02`.
- **Próximo passo exato:** Configurar os projetos/tokens da Railway e o reviewer do Environment `production` no GitHub seguindo [`docs/11-guia-de-deploy-railway-e-coolify.md`](./11-guia-de-deploy-railway-e-coolify.md).

<!-- Modelo para novas entradas (copiar ao concluir cada subetapa):
### Subetapa X.Y — Título (`Concluída` em YYYY-MM-DD)
- **Entregues:** resumo curto dos módulos/arquivos criados ou alterados.
- **Validações:** comandos rodados e resultado (ex.: `./dev verify` verde).
- **Decisões / Ajustes:** desvios relevantes ou ADRs adicionados/atualizados (ou "Nenhum").
- **Próximo passo exato:** objetivo da próxima subetapa e pontos de atenção.
-->
