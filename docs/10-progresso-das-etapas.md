# 10 — Progresso das Etapas e Diário de Execução

Este documento é o **ponto oficial de retomada** entre sessões de trabalho (humanos e agentes de IA). O roadmap da v1 foi dividido em **5 macroetapas e 13 subetapas definitivas (`1.1` a `5.2`, sem código descartável)** para que cada entrega caiba com folga em uma janela de tokens de 5 horas, sempre terminando com código validado e estado limpo.

---

## Resumo Rápido para Retomada

- **Fase atual:** Etapa 0 — Planejamento Completo da v1 (**Go 1.27 + Chi v5 + Huma v2 + `pgx`/`sqlc`/`goose` + Firebase Auth + Neon + Google Cloud Run + TanStack Start / Node 26 LTS**) auditado em **3 rodadas** (Clean Arch + Feature-Based + DDD irrestritos **`9,8/10`**; Testes + Mutation Testing multi-camada **`9,7/10`**) e concluído; pronto para iniciar a **Etapa 1**.
- **Última entrega concluída:** **Etapa 0** — Planejamento completo da v1, **18 ADRs** limpos consolidados e **Auditoria Rodada 3** (Clean Architecture + Feature-Based + DDD irrestritos + Estratégia Completa de Testes e Mutation Testing multi-camada com `gremlins@v0.10.0` e `StrykerJS v10.x`) aplicada em toda a documentação (2027-01-01).
- **Próxima subetapa:** **`1.1` — Infraestrutura Docker, Firebase Emulator, Gremlins, Monorepo Híbrido e Dev Container**.
- **Bloqueios ou pendências:** Nenhum.
- **Onde conferir escopo e DoD da próxima subetapa:** [04 — Ambiente Docker e Deploy](./04-ambiente-docker-e-deploy.md), [07 — Status, Roadmap e DoD](./07-decisoes-pendentes-e-proximos-passos.md) e [ADR-001](./05-adrs/ADR-001-monorepo-hibrido-e-docker-first.md).

---

## Protocolo Obrigatório de Cada Subetapa

1. **Ao iniciar uma sessão:** leia o bloco **Resumo Rápido para Retomada** acima e a entrada da última subetapa concluída — evite reler toda a documentação sem necessidade.
2. **Durante a subetapa:** mantenha o foco estrito no escopo da subetapa atual (sem antecipar tarefas da próxima).
3. **Ao concluir a subetapa:**
   - Rode as validações previstas no DoD (ex.: `./dev verify`, `./dev test:int` e `./dev test:mutate` quando aplicável).
   - Atualize a tabela de status abaixo, o **Resumo Rápido para Retomada** e adicione um registro no **Diário de Execução** com: o que foi entregue, validações executadas, decisões/desvios (com ADR se houver) e o ponto exato de retomada.
   - Atualize a linha de fase em [`AGENTS.md`](../AGENTS.md) e [`README.md`](../README.md) quando mudar de macroetapa.

---

## Quadro Geral das 13 Subetapas (Sem Retrabalho)

| Subetapa | Macroetapa | Escopo Resumido | Status | Data | PR / Tag |
| --- | --- | --- | --- | --- | --- |
| **1.1** | Etapa 1 — Fundação | `docker/dev.Dockerfile` glibc multi-target (`golang:1.27-trixie`/`bookworm` + **`gremlins@v0.10.0`**, `node:26-slim` sem Chromium `node`→`dev`, `firebase-emulator` Node puro), `firebase.json`, `go.work`, `compose.yaml` (`name: todolist`, `postgres:18-alpine` em `/var/lib/postgresql`, `NODE_OPTIONS=2048` no `cli`), `compose.test.yaml`, `.devcontainer/`, `./dev`/`dev.ps1` (comandos `test:*`/`mutate*`), `.dockerignore` e `.env.example` | Pendente | — | — |
| **1.2** | Etapa 1 — Fundação | Scaffolds Clean Arch + DDD (`internal/shared/`, `.golangci.yaml` v2 15+ `depguard`, `.gremlins.yaml`, `sqlc.yaml` 3 blocos, `scripts/{check-coverage,run-fuzz,run-gremlins-diff}.sh`, `internal/app/architecture_test.go`, Chi + Huma v2; `src/shared/{kernel,server}`, `src/app/`, `src/start.ts`, `GET /api/health`, `.dependency-cruiser.cjs` 20 regras, `vite.config.ts` `!process.env.VITEST` + 3 projetos Vitest `unit`/`ui`/`ssr` + `v8`, `vitest.setup.ts`, `vitest.stryker.config.ts`, `stryker.config.mjs`, `check-mutation-thresholds.mjs`) + **Gate de PoC real** (`gremlins` `GOWORK=off`, `StrykerJS` alias `vite-plus/test`, `test:ssr`) | Pendente | — | — |
| **2.1** | Etapa 2 — Auth & Lists | Migrations DDL `goose` (`NewProvider` + `PostgresSessionLocker`), `pgxpool` (`CacheDescribe`), **`db.PostgresTransactor` + `db.ConnFromContext` + `db.RequireTx(ctx)`**, Bounded Context `auth` (`auth/domain`, `auth/usecase`, ACL `auth/infra/firebase` com `sdk_adapter.go`, `authpg` + `authhttp` + `authctx`), BFF `src/shared/server/` (Proxy + CSP nonce + `COOP` + strip `x-serverless-authorization` + `X-Client-IP` rightmost + CSRF + IAM single-flight + `runtime-config`) + `unit`/`gremlins`/`StrykerJS`/integração `-p 1` | Pendente | — | — |
| **2.2** | Etapa 2 — Auth & Lists | **Fatia definitiva de `Lists` (Backend Clean Arch + DDD):** `lists/{domain,usecase,infra/{postgres,http}}` (`TodoList` `New`/`Rehydrate`, 15 `Illustration`, `EnsureWithinLimit` 200, `BuildReorderPlan`, `ListRepository`, `TaskCountsReader`, `CheckListOwnership`, `lists.sql` autônomo, `db.RequireTx` + `2x unnest`), `zeroTaskCountsReader` temporário em `internal/app/wiring_adapters.go`, `FakeTransactor`, `humatest`, fuzz, `gremlins` (90/85/80%), integração `-race -p 1` + OpenAPI | Pendente | — | — |
| **2.3** | Etapa 2 — Auth & Lists | Interface funcional Auth (`/sign-in`, `/sign-up`) e Listas (`/lists`) em Clean Arch + DDD: `features/{auth,lists}/{domain,application,infra,ui,index.ts}` (`AuthGateway`, `ListRepository`, `*QueryOptions(repo)`, seletor simples `"sunburst"` até 4.2), `src/app/{container,session-expiration,error-catalog,providers,layout/authenticated-shell}`, `unit` + `ui` (`vitest-axe`) + `StrykerJS` + checklist manual browser | Pendente | — | — |
| **3.1** | Etapa 3 — Tasks & Hardening | **Fatia definitiva de `Tasks` (Backend Clean Arch + DDD):** `tasks/{domain,usecase,infra/{postgres,http}}` (`TodoTask` `New`/`Rehydrate`, `CivilDate` puro stdlib, teto 500, `ListOwnershipChecker`, `tasks.sql` autônomo, `TaskCountsQuery` + `db.RequireTx` + `FK 23503`, `taskshttp` `*httpapi.CivilDateDTO` `PUT` sem `omitempty`), troca de `zeroTaskCountsReader` por `taskCountsAdapter` sem editar `lists/`, `FakeTransactor`, `humatest`, fuzz, `gremlins`, integração `-race -p 1` + OpenAPI | Pendente | — | — |
| **3.2** | Etapa 3 — Tasks & Hardening | OAuth Google/GitHub (`signInWithPopup` + `user:email`) em `features/auth/infra/`, `go-chi/httprate` via `authctx.UserID`, `log/slog` Cloud Logging `WARNING` + redação + `FuzzLogRedactor`, `FuzzParseClientIP`, `/health*`, `--healthcheck`, `srv.Shutdown(8s)`, Scalar em dev, `internal/app/seed.go`, **4 fitness functions** em `architecture_test.go` e `gremlins` completo (14 pacotes verdes) | Pendente | — | — |
| **4.1** | Etapa 4 — Frontend & Visual | Design System *CSS Awards* sem cara de IA, tema anti-FOUC sob nonce CSP, Fontsource, shadcn Base UI (isento de `max-lines`/`max-lines-per-function`, sem `sidebar.tsx`), `@base-ui/react/toast`, `<LazyMotion features={domMax}>` (sem `strict`), polimento de Auth e `/lists` + `ui` (`vitest-axe`) | Pendente | — | — |
| **4.2** | Etapa 4 — Frontend & Visual | **As 15 ilustrações 2D SVG autorais** (`shared/illustrations/` tipadas por `IllustrationKey` de `shared/kernel/`, hover), seletor visual 15 SVGs + 6 cores AA e `CoverTransitionOverlay` (`createPortal` fullscreen / container na Demo) + `ui` + `StrykerJS` Tier 3 + checklist manual browser | Pendente | — | — |
| **4.3** | Etapa 4 — Frontend & Visual | `/lists/$listId` (`features/tasks/{domain,application,infra,ui,index.ts}`, `headerSlot={<ListDetailHeader />}`, `classifyTaskDueDate` determinístico via cookie `tz`, filtros URL, `Sheet`, `PUT` com `null`, `Motion Reorder` acessível) + `unit`/`ui` (`vitest-axe`)/`StrykerJS` + checklist manual browser | Pendente | — | — |
| **4.4** | Etapa 4 — Frontend & Visual | Home `/` em 3 partes (`features/home` por slots + `features/demo` + **`src/app/demo/`** com `DemoWorkspaceStore`, `demoListRepository`, `demoTaskRepository`, `ComposedDemoApp`), `APP_ENV=staging`, suíte `tests/ssr/**/*.ssr.spec.ts` (`./dev test:ssr`) e `./dev test:mutate:full` (100% 5 tiers Web + 14 pacotes API) | Pendente | — | — |
| **5.1** | Etapa 5 — CI/CD e Deploy | Ruleset `main` (8 checks obrigatórios + Squash merge), PR template, Dependabot, `docker/{api,web}.Dockerfile` (`distroless` sem `gremlins` + `node:26-slim` sem `stryker`/`vitest`/`jsdom`), `./dev prod` (`4001:8080`/`4000:8080`), `pr-title.yml` e `ci.yml` em **6 jobs** (`api-lint-and-unit`, `api-integration`, `api-mutation`, `web-quality-and-tests`, `web-mutation`, `docker-build-*`) + `schedule` semanal | Pendente | — | — |
| **5.2** | Etapa 5 — CI/CD e Deploy | `cd.yml` (`success && push` ignorando `schedule`, smoke test proxy `401`/CSRF `403` + GHCR `@sha256:...` + WIF OIDC + `gcloud run jobs/services update` em `us-east1`), `promote.yml` (`imagetools create` + `@sha256:...` → `production`) e guia operacional Cloud Run + Neon `aws-us-east-1` + Firebase Authorized domains + Budget Alerts | Pendente | — | — |

---

## Diário de Execução

### Etapa 0 — Planejamento Completo da v1 + 3 Rodadas de Auditoria Multi-Agente (`Concluída` em 2027-01-01)
- **Entregues:** Documentação base completa (`docs/01` a `docs/10`, `glossary.md`, `error-codes.md`, `go-para-devs-ts.md`), **18 ADRs** limpos (`ADR-001` a `ADR-018`), `README.md`, `AGENTS.md` e `.gitignore`.
- **Rodadas 1–2 (Stack Go + Firebase + Neon + Cloud Run — `7,3 → 9,7/10`):** `golang:1.27-trixie`/`bookworm` (glibc para `-race`), `node`→`dev`, `go.work`, `firebase.json` (`0.0.0.0:9099`, sem JRE), `distroless`, Huma v2 `422` + `CreateHooks=nil` + `PUT` sem `omitempty`, `pgxpool` `QueryExecModeCacheDescribe`, `goose.NewProvider` + `PostgresSessionLocker`, `2x unnest`, Firebase `auth_time <= 5m` + `email_verified` + `sign-out` idempotente, Proxy strip `x-serverless-authorization`, `X-Client-IP` rightmost, OIDC single-flight, URL canônica Cloud Run `308`, `src/start.ts` nonce CSP, `getRuntimeConfigServerFn`, `<LazyMotion features={domMax}>` sem `strict`, `createPortal`, cookie `tz` determinístico, `jsdom` e deploy/promoção por digest `@sha256:...` em `us-east1` Tier 1.
- **Rodada 3 (Clean Arch + Feature-Based + DDD Irrestritos `5,2 → 9,8/10` e Testes + Mutation Testing Multi-Camada `5,6 → 9,7/10`):**
  - **Backend Clean Arch + DDD:** 4 anéis concêntricos (`internal/shared/{domainid,domainerr,clock,tx,authctx}`, `internal/features/{auth,lists,tasks}/{domain,usecase,infra/{postgres,http,firebase}}`, `internal/platform/`, `internal/app/`), 3 Aggregates (`User`, `TodoList`, `TodoTask`) com campos não-exportados e 2 fábricas (`New*` + `Rehydrate*`), `domainerr.Kind` sem HTTP status, `tx.Transactor` + `db.RequireTx(ctx)` sem vazar `pgx.Tx` em `usecase/`, 3 pacotes `sqlcgen` isolados sem `LEFT JOIN` cross-table (`listsuc.TaskCountsReader` + `tasksuc.ListOwnershipChecker`), ACL `auth/infra/firebase` (`sdk_adapter.go`), decisão YAGNI formal contra Domain Events na v1, **15+ regras `depguard`** nunca desligadas em `*_test.go`/`sqlcgen/` e **4 fitness functions** (`architecture_test.go`).
  - **Frontend Clean Arch + DDD Funcional:** `src/shared/kernel/` puro, `src/shared/server/` BFF, portas segregadas (`ListRepository`, `TaskRepository`, `AuthGateway`, `DemoStoragePort`), `*QueryKeys`/`*QueryOptions(repo)` em `application/`, `@hey-api/openapi-ts` e Firebase SDK confinados a `infra/` e `src/app/`, `shared/api/client.ts` stateless + `src/app/session-expiration.ts`, `src/app/error-catalog.ts` (`satisfies Record<ApiErrorCode, string>`), Demo composta em `src/app/demo/`, zero TanStack Router em `src/features/**` e **20 regras `dependency-cruiser`** + Oxlint AST guards.
  - **Testes & Mutation Testing Além do `domain/`:** Backend em 6 camadas (`check-coverage.sh` ≥95% `shared`/`domain`/`usecase` com `FakeTransactor` stateful, ≥85% `infra/http` `humatest` + `authfirebase` ACL + `platform`, `run-fuzz.sh` 7 alvos, `//go:build integration -p 1` + limpeza Emulator `DELETE .../accounts`) + **`go-gremlins/gremlins@v0.10.0`** (`GOWORK=off`, `--schemata`, 90/85/80% em 14 pacotes, `run-gremlins-diff.sh`); Frontend em 3 projetos Vitest (`unit`, `ui` `jsdom` + `vitest-axe`, `ssr` Nitro standalone) + `v8` por glob (`perFile: true`: 95/90/80%) + **`StrykerJS v10.x`** (`vitest.stryker.config.ts` isolado, `reports/stryker-incremental.json` fora de `.stryker-tmp/`, `check-mutation-thresholds.mjs` 5 tiers: 90/85/75%); Gate de PoC real na Subetapa 1.2 e `ci.yml` em 6 jobs + `schedule` semanal.
- **Próximo passo exato:** Iniciar **Subetapa 1.1** criando `docker/dev.Dockerfile` (com `gremlins@v0.10.0`), `firebase.json`, `go.work`, `compose.yaml`, `compose.test.yaml`, `.devcontainer/`, `./dev`, `dev.ps1`, `.dockerignore` e `.env.example`.

<!-- Modelo para novas entradas (copiar ao concluir cada subetapa):
### Subetapa X.Y — Título (`Concluída` em YYYY-MM-DD)
- **Entregues:** resumo curto dos módulos/arquivos criados ou alterados.
- **Validações:** comandos rodados e resultado (ex.: `./dev verify` e `./dev test:mutate` verdes).
- **Decisões / Ajustes:** desvios relevantes ou ADRs adicionados/atualizados (ou "Nenhum").
- **Próximo passo exato:** objetivo da próxima subetapa e pontos de atenção.
-->
