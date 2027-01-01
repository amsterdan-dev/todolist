# 06 — Plano Didático do Curso

Além de ser uma aplicação real em produção, este repositório será a **base de um curso didático** voltado a **desenvolvedores de nível Pleno → Sênior** (ou juniores avançados com base prévia em desenvolvimento web e TypeScript/Go). Para acelerar quem vem de JavaScript/TypeScript, o repositório inclui o guia prático [Go 1.27 + Chi para Devs TypeScript](./go-para-devs-ts.md).

---

## 1. Diretrizes Pedagógicas

1. **Aprender construindo um sistema real (*Vertical Slice First*, sem código descartável):** o domínio (TodoList) é simples de propósito para que o foco fique nos fundamentos de engenharia de produção. Em vez de criar um CRUD raso e reescrevê-lo depois, cada fatia vertical nasce já na arquitetura definitiva (**Clean Vertical Slices em Go com Domínio Rico Puro**).
2. **Explicar sempre o *porquê*, não apenas o *como*:** cada escolha relevante tem um [ADR correspondente](./05-adrs/README.md) com contexto, decisão e trade-offs (ex.: por que `pgx/v5` + `sqlc` + `goose` em vez de ORM, por que `DATABASE_DIRECT_URL` no Neon, e por que Session Cookie `HttpOnly` com Firebase Auth).
3. **Ambiente 100% reproduzível e custo próximo de \$0:** Docker-first com **Firebase Auth Emulator** offline ([ADR-001](./05-adrs/ADR-001-monorepo-hibrido-e-docker-first.md)) + FinOps enxuto no **Google Cloud Run Always Free + Neon + Firebase Auth** ([ADR-009](./05-adrs/ADR-009-politica-open-source-first-e-finops.md)).
4. **Evolução incremental e verificável:** cada subetapa nasce em branch tipada (`feat/...`, `chore/...`), entra na `main` por **Pull Request com Squash merge** e CI verde (`.github/ruleset-main.json`), recebe título em **Conventional Commits (inglês)** e marcação por **tag Git** (`aula-01-01` a `aula-05-02`).
5. **Documentação viva:** glossário PT ↔ EN ([docs/glossary.md](./glossary.md)) e catálogo de erros ([docs/error-codes.md](./error-codes.md)).

---

## 2. Trilha de Módulos em 3 Ciclos (Alinhada 1:1 às 13 Subetapas de `docs/07`)

A trilha abaixo espelha exatamente as **5 Etapas (13 Subetapas definitivas, sem retrabalho)** de [07 — Status, Roadmap e DoD](./07-decisoes-pendentes-e-proximos-passos.md), agrupadas em **3 Ciclos Progressivos**:

### Ciclo 1 — Fundação, Identidade Firebase BFF e 1ª Fatia Vertical Definitiva (`Lists`)

| Etapa / Módulo | Tema Central | Entregáveis Principais |
| --- | --- | --- |
| **Etapa 1 — Fundação Docker-First, Firebase Emulator, Dev Container e Gate de PoC (`1.1`, `1.2`)** | `docker/dev.Dockerfile` multi-target único (`UID/GID 1000`, **Go 1.27 + `air` + `gopls` + `sqlc` + `golangci-lint` v2 + Node 26 LTS + Firebase Emulator**), `compose.yaml` (`name: todolist`, **`postgres:18-alpine`** em `/var/lib/postgresql`, `firebase-auth` porta `9099`), `compose.test.yaml` isolado para Zed, Dev Container único (`.devcontainer/`), wrapper `./dev`/`dev.ps1` (`/.dockerenv`), módulo Go `apps/api` com `.golangci.yaml` (`depguard`), `sqlc.yaml`, Chi + Huma v2 (`--export-openapi` + `ApiProblemDetails`) e scaffold `apps/web` (`pnpm exec vp check`, `nitro/vite`, `@hey-api/openapi-ts`, `dependency-cruiser`, Base UI) | `docker/dev.Dockerfile`, `compose.yaml`, `compose.test.yaml`, `.devcontainer/`, `dev`, `dev.ps1`, `apps/api/`, `apps/web/`, `contracts/openapi.json` |
| **Etapa 2 — Persistência SQL (`pgx`/`sqlc`/`goose`), Firebase Auth BFF e Fatia Definitiva de `Lists` (`2.1`, `2.2`, `2.3`)** | Migrations SQL `goose` (`users`, `lists`, `tasks`, `ON DELETE CASCADE`, `CHECK (position >= 0)`, `--migrate` via `//go:embed` sobre `DATABASE_DIRECT_URL`), `pgxpool` + `sqlc`, **Firebase Auth BFF** (`POST /api/auth/session`, `GET /api/auth/me`, `POST /api/auth/sign-out`, Session Cookie `HttpOnly` 7d, `SessionVerifier`, Emulator offline), **Proxy Same-Origin blindado** (`/api/$` + CSP + `COOP` + strip Undici + CSRF fail-closed + `CLOUD_RUN_IAM_AUTH` + `TRUST_EDGE_PROXY`) + `@tanstack/react-router-ssr-query` + config Firebase runtime em `__root.tsx`, **fatia definitiva de `Lists`** (`TodoList` pura, `ListID` UUIDv7, 15 `ListIllustration`, `PUT`, teto 200, `pg_advisory_xact_lock`, `unnest` atualizando `updated_at`, cobertura ≥ 95% no `domain/` + integração `-race`) e UI funcional de `/sign-in`, `/sign-up` (`Tabs`) e `/lists` | `db/migrations/`, `db/queries/`, `internal/platform/`, `internal/features/{auth,lists}/`, `SameOriginProxy` + CSP, SDK `@hey-api/openapi-ts` e telas Auth + `/lists` |

### Ciclo 2 — Fatia Definitiva de `Tasks`, OAuth/Hardening, Direção Visual *CSS Awards*, 15 SVGs e Demo Completa

| Etapa / Módulo | Tema Central | Entregáveis Principais |
| --- | --- | --- |
| **Etapa 3 — Fatia Vertical Definitiva de `Tasks`, Login Social Firebase e Hardening (`3.1`, `3.2`)** | **Fatia definitiva de `Tasks`** (`TodoTask` pura, `TaskID` UUIDv7, `TodoTaskStatus`, `TodoTaskPriority`, `CivilDate` `YYYY-MM-DD`, 6 UseCases com `pgx`/`sqlc`, `PUT` limpando campos opcionais, teto 500, `Reorder` concorrente + testes de domínio ≥ 95% e integração `-race` com goroutines paralelas), **Login Social Google & GitHub no Firebase Auth** (popup/redirect com `COOP: same-origin-allow-popups`, `inMemoryPersistence`, tratamento de `account-exists-with-different-credential`), **Observabilidade e Segurança de Produção** (`log/slog` JSON compatível com Cloud Logging + redação testada + `X-Request-Id`, rate limit segmentado `auth`/`api`, `/health`, `/health/ready`, `--healthcheck`, `signal.NotifyContext` + `srv.Shutdown`, Scalar `/docs` em dev, `--seed` idempotente no Emulator e `depguard`) | `internal/features/tasks/` completo + OAuth social + Observabilidade + Hardening + Suíte completa `go test -race` |
| **Etapa 4 — Direção Visual *CSS Awards*, 15 SVGs 2D, Tarefas, Motion Reorder e Home com Demo (`4.1`, `4.2`, `4.3`, `4.4`)** | Design System *CSS Awards* sem cara de IA ([ADR-013](./05-adrs/ADR-013-direcao-visual-home-demo-ilustracoes-svg.md)), tema anti-FOUC, shadcn Base UI (isento do teto de 150 linhas, sem `sidebar.tsx`), `@base-ui/react/toast`, **15 ilustrações 2D SVG autorais já na v1** animadas no hover + `<LazyMotion features={domMax} strict>` + `ListCoverTransition` (expansão em tela cheia em paralelo com `preload`/`navigate`), `/lists/$listId` com tarefas escaneáveis por cor semântica + `dueDate` timezone-safe + filtros URL + `Sheet` + `Motion Reorder` (altura fixa, drag handle, bloqueio com filtros, rollback `400`, teclado, `aria-live`), **Home `/` em 3 partes com Demo completa já na v1** (`WorkspaceRepository` sob TanStack Query + `QueryClient` isolado + `<ClientOnly>` + `localStorage` TTL 7d + limites 5/20 + `DemoLimitError`), `APP_ENV=staging` (`noindex` + `/robots.txt` + selo), Vitest Projects (`unit` + `ui` com `@testing-library/react`) e validação ao vivo no build Nitro standalone | `apps/web` completo + 15 SVGs 2D + Demo na Home + testes `unit` e `ui` |

### Ciclo 3 — Governança Git, GHCR e Deploy Imutável no Google Cloud Run + Neon

| Etapa / Módulo | Tema Central | Entregáveis Principais |
| --- | --- | --- |
| **Etapa 5 — Governança Git, CI/CD, GHCR, Google Cloud Run e Neon (`5.1`, `5.2`)** | `.github/ruleset-main.json` (Squash merge), PR template, Dependabot (`gomod`, `npm`, `docker`, `github-actions` por SHA), `pr-title.yml`, `ci.yml` (`golangci-lint`, `sqlc` sync, `go test -race`, `vp check`, cache GHCR `type=registry`, sem build duplicado na `main`), `docker/api.Dockerfile` (Go estático ~20 MB não-root, `--healthcheck`, `--migrate`) e `docker/web.Dockerfile` (`node:26-slim`, `.output/`, `node -e fetch`), `./dev prod`, `cd.yml` (smoke test completo `postgres:18` + `firebase-auth` + `--migrate` + `api` + `web` + `SIGTERM` → GHCR → WIF OIDC → Cloud Run Job `api-migrate-staging` → `api-staging` privado → `web-staging` por `:<sha>`), `promote.yml` (`docker buildx imagetools create` sem rebuild → `production` + Neon branch `main`) e guia operacional final (`docs/11-guia-de-deploy-cloud-run-neon-firebase.md` com Budget Alerts e proteção `--max-instances`) | `docker/{api,web}.Dockerfile`, `.github/**`, `docs/11-guia-de-deploy-cloud-run-neon-firebase.md` |
| **Módulos Bônus (Pós-v1)** | OpenTelemetry + Cloud Trace / Grafana local, testes E2E com Playwright em Docker, mover tarefas entre listas, verificação/reset de senha via Firebase Auth, eventos de domínio e trava otimista | Evolução contínua pós-lançamento |

---

## 3. Como Manter o Alinhamento com o Curso Durante o Projeto

Ao finalizar cada subetapa (`1.1` a `5.2`)/PR, atualizar [`10 — Progresso das Etapas`](./10-progresso-das-etapas.md) registrando:
- **O que foi construído** e quais conceitos de engenharia foram ensinados.
- **Pegadinhas reais evitadas** (ex.: `DATABASE_URL` pooled vs. `DATABASE_DIRECT_URL` no Neon, `FIREBASE_AUTH_EMULATOR_HOST` sem `http://`, `inMemoryPersistence` + Session Cookie `HttpOnly`, Cloud Run IAM OIDC token sem conflitar com cookie, Undici double decompression, `PUT` vs. `PATCH` *tri-state*, `dueDate` timezone-safe no SSR, `postgres:18-alpine` `/var/lib/postgresql`).
- **Critério de conclusão (DoD)** verificado em [07 — Status, Roadmap e DoD](./07-decisoes-pendentes-e-proximos-passos.md) e o **ponto exato de retomada** da próxima subetapa.
