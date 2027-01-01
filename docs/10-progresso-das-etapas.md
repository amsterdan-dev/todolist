# 10 — Progresso das Etapas e Diário de Execução

Este documento é o **ponto oficial de retomada** entre sessões de trabalho (humanos e agentes de IA). O roadmap da v1 foi dividido em **5 macroetapas e 13 subetapas definitivas (`1.1` a `5.2`, sem código descartável)** para que cada entrega caiba com folga em uma janela de tokens de 5 horas, sempre terminando com código validado e estado limpo.

---

## Resumo Rápido para Retomada

- **Fase atual:** Etapa 0 — Planejamento Completo da v1 (**Go 1.27 + Chi v5 + Huma v2 + `pgx`/`sqlc`/`goose` + Firebase Auth + Neon + Google Cloud Run + TanStack Start / Node 26 LTS**) concluído; pronto para iniciar a **Etapa 1**.
- **Última entrega concluída:** **Etapa 0** — Planejamento completo da v1 e **18 ADRs** limpos consolidados (2027-01-01).
- **Próxima subetapa:** **`1.1` — Infraestrutura Docker, Firebase Emulator, Monorepo Híbrido e Dev Container**.
- **Bloqueios ou pendências:** Nenhum.
- **Onde conferir escopo e DoD da próxima subetapa:** [04 — Ambiente Docker e Deploy](./04-ambiente-docker-e-deploy.md), [07 — Status, Roadmap e DoD](./07-decisoes-pendentes-e-proximos-passos.md) e [ADR-001](./05-adrs/ADR-001-monorepo-hibrido-e-docker-first.md).

---

## Protocolo Obrigatório de Cada Subetapa

1. **Ao iniciar uma sessão:** leia o bloco **Resumo Rápido para Retomada** acima e a entrada da última subetapa concluída — evite reler toda a documentação sem necessidade.
2. **Durante a subetapa:** mantenha o foco estrito no escopo da subetapa atual (sem antecipar tarefas da próxima).
3. **Ao concluir a subetapa:**
   - Rode as validações previstas no DoD (ex.: `./dev verify` e `./dev test:int` quando aplicável).
   - Atualize a tabela de status abaixo, o **Resumo Rápido para Retomada** e adicione um registro no **Diário de Execução** com: o que foi entregue, validações executadas, decisões/desvios (com ADR se houver) e o ponto exato de retomada.
   - Atualize a linha de fase em [`AGENTS.md`](../AGENTS.md) e [`README.md`](../README.md) quando mudar de macroetapa.

---

## Quadro Geral das 13 Subetapas (Sem Retrabalho)

| Subetapa | Macroetapa | Escopo Resumido | Status | Data | PR / Tag |
| --- | --- | --- | --- | --- | --- |
| **1.1** | Etapa 1 — Fundação | `docker/dev.Dockerfile` multi-target (`UID/GID 1000`, Go 1.27 + `air` + `gopls` + `sqlc` + `golangci-lint` + Node 26 + Firebase Emulator), `compose.yaml` (`name: todolist`, `postgres:18-alpine` em `/var/lib/postgresql`, `firebase-auth`), `compose.test.yaml`, `.devcontainer/`, `./dev`/`dev.ps1` e `.env.example` | Pendente | — | — |
| **1.2** | Etapa 1 — Fundação | Scaffolds mínimos (`apps/api` Go 1.27 + Chi + Huma v2 + `.golangci.yaml` com `depguard` + `sqlc.yaml` + `--export-openapi` + `ApiProblemDetails`; `apps/web` Vite+ / Nitro / `@hey-api/openapi-ts` / Base UI) e Gate de PoC | Pendente | — | — |
| **2.1** | Etapa 2 — Auth & Lists | Migrations `goose` (`users`, `lists`, `tasks` + `--migrate` via `//go:embed`), `pgxpool` + `sqlc`, Firebase Auth BFF (`POST /api/auth/session` Cookie `HttpOnly` 7d + `SessionVerifier` + Emulator), Proxy Same-Origin blindado (`/api/$` + CSP + `COOP` + IAM OIDC + `TRUST_EDGE_PROXY`) e SSR Query + config runtime Firebase | Pendente | — | — |
| **2.2** | Etapa 2 — Auth & Lists | **Fatia definitiva de `Lists` (Backend):** `TodoList` pura, `ListID` UUIDv7, 15 `ListIllustration`, `lists.sql` (`sqlc`), 5 UseCases (`Create` teto 200 + lock, `COUNT FILTER`, `PUT`, `Reorder` `unnest` + `updated_at`, `Delete`), `domain/` ≥ 95%, integração `-race` + OpenAPI | Pendente | — | — |
| **2.3** | Etapa 2 — Auth & Lists | Interface funcional de `/sign-in`, `/sign-up` (`Tabs` por `pathname` + `<Field>` + Zod v4 + Firebase Web SDK `inMemoryPersistence`) e `/lists` (`WorkspaceRepository`, `error-messages.ts`, `AlertDialog` cascade delete, `queryClient.clear()`) | Pendente | — | — |
| **3.1** | Etapa 3 — Tasks & Hardening | **Fatia definitiva de `Tasks` (Backend):** `TodoTask` pura, `TaskID` UUIDv7, `TodoTaskStatus`, `CivilDate`, `tasks.sql` (`sqlc`), 6 UseCases (`Create` teto 500 + lock, `List`, `PUT` limpando campos, `Toggle`, `Reorder` concorrente `unnest`, `Delete`), `domain/` ≥ 95%, integração `-race` + OpenAPI | Pendente | — | — |
| **3.2** | Etapa 3 — Tasks & Hardening | Login Social Google/GitHub no Firebase Auth, rate limit segmentado (`auth`/`api`), `log/slog` JSON (Cloud Logging) + redação testada + `X-Request-Id`, `/health*`, `--healthcheck`, Graceful Shutdown, Scalar `/docs`, `--seed` no Emulator e 4 regras `depguard` | Pendente | — | — |
| **4.1** | Etapa 4 — Frontend & Visual | Design System *CSS Awards* sem cara de IA, tema anti-FOUC, Fontsource, shadcn Base UI (isento de 150 linhas, sem `sidebar.tsx`), toast nativo, `<LazyMotion features={domMax} strict>` e polimento de Auth e `/lists` | Pendente | — | — |
| **4.2** | Etapa 4 — Frontend & Visual | **As 15 ilustrações 2D SVG autorais** (`shared/illustrations/`, animação no hover), seletor visual 15 SVGs + 6 cores AA e `ListCoverTransition` (expansão em tela cheia em paralelo com `preload`/`navigate`) | Pendente | — | — |
| **4.3** | Etapa 4 — Frontend & Visual | `/lists/$listId`, tarefas escaneáveis por cor semântica + `dueDate` timezone-safe no SSR, filtros URL, `Sheet`, `PUT` limpando campos e `Motion Reorder` acessível (altura fixa, drag handle, bloqueio com filtros, rollback `400`, teclado, `aria-live`) | Pendente | — | — |
| **4.4** | Etapa 4 — Frontend & Visual | Home `/` em 3 partes (Header **"Entrar"** + Hero, **Demo completa já na v1** via `localStorageWorkspaceRepository` sob TanStack Query + `<ClientOnly>` + TTL 7d + 5/20 + `DemoLimitError`, Footer), `APP_ENV=staging`, Vitest Projects (`unit` + `ui`) e validação Nitro standalone | Pendente | — | — |
| **5.1** | Etapa 5 — CI/CD e Deploy | Ruleset `main`, PR template, Dependabot (`gomod`, `npm`, `docker`, `github-actions`), `docker/{api,web}.Dockerfile` (Go estático ~20 MB + `node:26-slim` + healthchecks nativos), `./dev prod`, `pr-title.yml` e `ci.yml` (`golangci-lint`, `sqlc` sync, `go test -race`, cache GHCR `type=registry`) | Pendente | — | — |
| **5.2** | Etapa 5 — CI/CD e Deploy | `cd.yml` (smoke test + GHCR + WIF OIDC + Cloud Run Job `api-migrate` + `api` privado + `web` público por `:<sha>`), `promote.yml` (`imagetools create` → `production`) e guia operacional Cloud Run + Neon + Firebase + Budget Alerts | Pendente | — | — |

---

## Diário de Execução

### Etapa 0 — Planejamento Completo da v1 (`Concluída` em 2027-01-01)
- **Entregues:** Documentação base completa (`docs/01` a `docs/10`, `glossary.md`, `error-codes.md`, `go-para-devs-ts.md`), **18 ADRs** limpos (`ADR-001` a `ADR-018`), `README.md`, `AGENTS.md` e `.gitignore`.
- **Stack consolidada:**
  - **Backend (`apps/api`):** **Go 1.27** + **`go-chi/chi/v5`** + **`Huma v2` (`humachi`)** (OpenAPI 3.1 + `ApiProblemDetails` RFC 9457 + `--export-openapi` + Scalar em dev) + **`pgx/v5` + `sqlc` + `goose/v3`** (`//go:embed` + `--migrate`) + **Clean Vertical Slices com `domain/` 100% puro** + **`log/slog`** + **`golangci-lint` v2 (`depguard` + `gosec` + `errorlint`)** + **`go test -race`**.
  - **Autenticação:** **Firebase Auth** (e-mail/senha + Google + GitHub, Session Cookie `HttpOnly` 7d via `firebase-admin-go` + `SessionVerifier`, `inMemoryPersistence` no browser, **Firebase Auth Emulator** offline no Docker em dev e **ADC** no Cloud Run).
  - **Frontend (`apps/web`):** **React 19 padrão** + **Node 26 LTS (`node:26-slim`)** + **Vite+ (`pnpm exec vp check`)** + **TanStack Start (`nitro/vite` v3)** + **`@hey-api/openapi-ts`** + **`@tanstack/react-router-ssr-query`** + Proxy Same-Origin blindado (`/api/$` + Cloud Run IAM OIDC + CSP + `COOP`) + **Tailwind v4** + **shadcn/ui (Base UI)** + **Motion `<LazyMotion features={domMax} strict>`** + **Demo completa já na v1** (`WorkspaceRepository` + `<ClientOnly>`) + **15 SVGs 2D autorais já na v1** + Vitest Projects (`unit` + `ui`).
  - **Banco, Docker e Deploy:** **PostgreSQL 18** (`postgres:18-alpine` em `/var/lib/postgresql` no Docker/CI; **Neon** com branches `staging` e `main` na nuvem, separando `DATABASE_URL` pooled e `DATABASE_DIRECT_URL` direct), `docker/dev.Dockerfile` multi-target único, GHCR (`linux/amd64` + cache `type=registry`) e **Google Cloud Run** (`api-migrate` Job + `api` privado + `web` público por tag imutável `:<sha>`).
- **Próximo passo exato:** Iniciar **Subetapa 1.1** criando `docker/dev.Dockerfile`, `compose.yaml`, `compose.test.yaml`, `.devcontainer/`, `./dev`, `dev.ps1`, `.dockerignore` e `.env.example`.

<!-- Modelo para novas entradas (copiar ao concluir cada subetapa):
### Subetapa X.Y — Título (`Concluída` em YYYY-MM-DD)
- **Entregues:** resumo curto dos módulos/arquivos criados ou alterados.
- **Validações:** comandos rodados e resultado (ex.: `./dev verify` verde).
- **Decisões / Ajustes:** desvios relevantes ou ADRs adicionados/atualizados (ou "Nenhum").
- **Próximo passo exato:** objetivo da próxima subetapa e pontos de atenção.
-->
