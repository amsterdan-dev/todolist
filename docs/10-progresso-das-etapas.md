# 10 — Progresso das Etapas e Diário de Execução

Este documento é o **ponto oficial de retomada** entre sessões de trabalho (humanos e agentes de IA). O roadmap da v1 foi dividido em **5 macroetapas e 13 subetapas definitivas (`1.1` a `5.2`, sem código descartável)** para que cada entrega caiba com folga em uma janela de tokens de 5 horas, sempre terminando com código validado e estado limpo.

---

## Resumo Rápido para Retomada

- **Fase atual:** Etapa 0 — Planejamento Completo da v1 (**Go 1.27 + Chi v5 + Huma v2 + `pgx`/`sqlc`/`goose` + Firebase Auth + Neon + Google Cloud Run + TanStack Start / Node 26 LTS**) auditado em 2 rodadas (`9,7/10`) e concluído; pronto para iniciar a **Etapa 1**.
- **Última entrega concluída:** **Etapa 0** — Planejamento completo da v1, auditoria multi-agente (2 rodadas, 17 soluções aplicadas) e **18 ADRs** limpos consolidados (2027-01-01).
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
| **1.1** | Etapa 1 — Fundação | `docker/dev.Dockerfile` glibc multi-target (`golang:1.27-trixie`/`bookworm`, `node:26-slim` `node`→`dev`, `firebase-emulator` Node puro), **`firebase.json`** (`0.0.0.0:9099`), **`go.work`**, `compose.yaml` (`name: todolist`, `postgres:18-alpine` em `/var/lib/postgresql`), `compose.test.yaml`, `.devcontainer/`, `./dev`/`dev.ps1` e `.env.example` | Pendente | — | — |
| **1.2** | Etapa 1 — Fundação | Scaffolds mínimos (`apps/api` Go 1.27 + Chi + Huma v2 `CreateHooks=nil` + `.golangci.yaml` v2 base `depguard` + `sqlc.yaml` + `.air.toml` + `--export-openapi` + `ApiProblemDetails`; `apps/web` `src/start.ts`, **`GET /api/health`**, Vite+ `lint.overrides` / `vitest.setup.ts` / Nitro / `@hey-api/openapi-ts` / Base UI) e Gate de PoC | Pendente | — | — |
| **2.1** | Etapa 2 — Auth & Lists | Migrations DDL `goose` (`users` `email` não-único, `lists`, `tasks`, `--migrate` via `NewProvider` + `PostgresSessionLocker`), `pgxpool` (`CacheDescribe`) + `WithTx` (`WithoutCancel`), Firebase Auth BFF (`auth_time <= 5m`, `email_verified` por provedor, `sign-out` idempotente, `SessionVerifier` `4s` + Emulator), Proxy Same-Origin blindado (`src/start.ts` nonce CSP + `COOP` + strip `x-serverless-authorization` + `X-Client-IP` rightmost + IAM single-flight) e `getRuntimeConfigServerFn` + `isomorphicFetch` | Pendente | — | — |
| **2.2** | Etapa 2 — Auth & Lists | **Fatia definitiva de `Lists` (Backend):** `domainid/` (`ListID`/`TaskID`/`UserID`), `TodoList` pura, 15 `ListIllustration`, `lists.sql` (`sqlc`), 6 UseCases (`Create` teto 200 + lock, `COUNT FILTER`, **`GetListByID`**, `PUT`, `Reorder` `2x unnest` + `updated_at`, `Delete`), `domain/` ≥ 95%, integração `-race` + OpenAPI | Pendente | — | — |
| **2.3** | Etapa 2 — Auth & Lists | Interface funcional de `/sign-in`, `/sign-up` (`Tabs` por `pathname` + `<Field>` + Zod v4 + `firebase-client.ts` pré-carregado `initializeAuth` + retry) e `/lists` (`WorkspaceRepository` compartilhando `*QueryKey()`, seletor simples `"sunburst"` até 4.2, `error-messages.ts`, `401` redirect seguro, `AlertDialog`, `queryClient.clear()`) | Pendente | — | — |
| **3.1** | Etapa 3 — Tasks & Hardening | **Fatia definitiva de `Tasks` (Backend):** `TodoTask` pura (`domainid`), `TodoTaskStatus`, `CivilDate` nullable sem `omitempty` no `PUT`, `tasks.sql` (`sqlc`), 6 UseCases (`Create` teto 500 + lock, `List`, `PUT` limpando campos, `Toggle`, `Reorder` concorrente `2x unnest`, `Delete`), `domain/` ≥ 95%, integração `-race` + OpenAPI | Pendente | — | — |
| **3.2** | Etapa 3 — Tasks & Hardening | Login Social Google/GitHub (`signInWithPopup` síncrono + `user:email`), **`go-chi/httprate`** pós-auth, `log/slog` JSON (`ReplaceAttr` Cloud Logging `WARNING`) + redação testada + `X-Request-Id`/`X-Cloud-Trace-Context`, `/health*`, `--healthcheck`, `srv.Shutdown(8s)`, Scalar `/docs`, `--seed` determinístico e validação das 4 regras `depguard` | Pendente | — | — |
| **4.1** | Etapa 4 — Frontend & Visual | Design System *CSS Awards* sem cara de IA, tema anti-FOUC sob nonce CSP, Fontsource, shadcn Base UI (isento de `max-lines`/`max-lines-per-function`, sem `sidebar.tsx`), toast nativo, `<LazyMotion features={domMax}>` (sem `strict` + `no-restricted-imports`) e polimento de Auth e `/lists` | Pendente | — | — |
| **4.2** | Etapa 4 — Frontend & Visual | **As 15 ilustrações 2D SVG autorais** (`shared/illustrations/`, animação no hover), seletor visual 15 SVGs + 6 cores AA e `ListCoverTransition` (`createPortal` em fullscreen; overlay fora do scroll no `DemoAppFrame`) | Pendente | — | — |
| **4.3** | Etapa 4 — Frontend & Visual | `/lists/$listId` (`GET /api/lists/{listId}`), tarefas escaneáveis por cor semântica + `dueDate` determinístico via cookie `tz`, filtros URL, `Sheet`, `PUT` limpando campos e `Motion Reorder` acessível (altura fixa, drag handle, bloqueio com filtros, rollback `400`, teclado, `aria-live`) | Pendente | — | — |
| **4.4** | Etapa 4 — Frontend & Visual | Home `/` em 3 partes (Header **"Entrar"** + Hero, **Demo completa já na v1** via `localStorageWorkspaceRepository` sob TanStack Query + `<ClientOnly>` + `try/catch` fallback memória + `z.uuid()` + TTL 7d + 5/20 + `DemoLimitError`, Footer), `APP_ENV=staging`, Vitest Projects (`unit` + `ui` `jsdom`) e validação Nitro standalone | Pendente | — | — |
| **5.1** | Etapa 5 — CI/CD e Deploy | Ruleset `main`, PR template, Dependabot (`gomod`, `npm`, `docker`, `github-actions`), `docker/{api,web}.Dockerfile` (`distroless` Go ~20 MB `GOWORK=off` + `node:26-slim` healthcheck `r.ok`), `./dev prod` (`4001:8080`/`4000:8080`), `pr-title.yml` e `ci.yml` (**`postgres:18` + `firebase-auth` Emulator**, `golangci-lint` v2, `sqlc` sync, `go test -race`, cache GHCR `type=registry`) | Pendente | — | — |
| **5.2** | Etapa 5 — CI/CD e Deploy | `cd.yml` (`success && push`, smoke test proxy `401`/CSRF `403` + GHCR `@sha256:...` + WIF OIDC + `gcloud run jobs/services update` em `us-east1`), `promote.yml` (`imagetools create` + `@sha256:...` → `production`) e guia operacional Cloud Run + Neon `aws-us-east-1` + Firebase Authorized domains + Budget Alerts | Pendente | — | — |

---

## Diário de Execução

### Etapa 0 — Planejamento Completo da v1 + Auditoria Multi-Agente (`Concluída` em 2027-01-01)
- **Entregues:** Documentação base completa (`docs/01` a `docs/10`, `glossary.md`, `error-codes.md`, `go-para-devs-ts.md`), **18 ADRs** limpos (`ADR-001` a `ADR-018`), `README.md`, `AGENTS.md` e `.gitignore` — endurecidos com **17 correções** da auditoria multi-agente em 2 rodadas (nota projetada `7,3 → 9,7/10`).
- **Principais blindagens incorporadas antes do código:**
  - **Docker & Go:** base `golang:1.27-trixie`/`bookworm` (glibc para `go test -race`), `node`→`dev` + `chown`, `go.work` (`GOWORK=off` em prod), `firebase.json` (`0.0.0.0:9099`, `ui.enabled: false`), `firebase-emulator` em Node puro (sem JRE), `gcr.io/distroless/static-debian12:nonroot`, `.air.toml` com `poll=true` e `/tmp/air`.
  - **Backend Go & Neon:** `internal/platform/domainid/` (elimina import cruzado `tasks → lists`), `golangci-lint` v2 (`depguard` `strict` no domínio + `formatters`), Huma v2 nativo (`422` + `ContentTypeFilter` + `CreateHooks=nil` + `huma.NewGroup` + `PUT` sem `omitempty` + `[]*http.Cookie`), `pgxpool` `QueryExecModeCacheDescribe`, `db.WithTx` (`lock_timeout`, `WithoutCancel`), `goose.NewProvider` + `PostgresSessionLocker`, subconsulta `2x unnest` (`sqlc`-safe), `GET /api/lists/{listId}`, `go-chi/httprate` pós-auth, `log/slog` Cloud Logging (`LevelWarn -> WARNING`) e `srv.Shutdown(8s)`.
  - **Segurança, Cloud Run & Frontend:** Firebase `auth_time <= 5m`, `email_verified` por provedor, `users.email` não-único, `sign-out` idempotente, strip de `x-serverless-authorization`/`authorization`/`host`, `X-Client-IP` rightmost, OIDC single-flight cache, URL canônica Cloud Run + `308`, `src/start.ts` nonce CSP, `getRuntimeConfigServerFn`, `isomorphicFetch` sem mutação global (`appendResponseHeader`), `<LazyMotion features={domMax}>` sem `strict`, `createPortal` em `ListCoverTransition`, `dueDate` determinístico via cookie `tz`, `jsdom` + `vitest.setup.ts` e deploy/promoção por digest `@sha256:...` em `us-east1` Tier 1.
- **Próximo passo exato:** Iniciar **Subetapa 1.1** criando `docker/dev.Dockerfile`, `firebase.json`, `go.work`, `compose.yaml`, `compose.test.yaml`, `.devcontainer/`, `./dev`, `dev.ps1`, `.dockerignore` e `.env.example`.

<!-- Modelo para novas entradas (copiar ao concluir cada subetapa):
### Subetapa X.Y — Título (`Concluída` em YYYY-MM-DD)
- **Entregues:** resumo curto dos módulos/arquivos criados ou alterados.
- **Validações:** comandos rodados e resultado (ex.: `./dev verify` verde).
- **Decisões / Ajustes:** desvios relevantes ou ADRs adicionados/atualizados (ou "Nenhum").
- **Próximo passo exato:** objetivo da próxima subetapa e pontos de atenção.
-->
