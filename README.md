# TodoList Fullstack (Go 1.27 + Chi + TanStack Start)

> **Status do projeto:** Planejamento da v1 auditado em **4 rodadas** e concluído (**18 ADRs** e **15 subetapas** — Clean Arch + DDD **`9,8/10`**, Testes + Mutação **`9,7/10`**, Segurança Red-Team **`9,7/10`**, SRE Dia 2 **`9,7/10`**, DX **`9,8/10`**; pronto para iniciar a **Subetapa 1.1**). Acompanhe o progresso em [`docs/10-progresso-das-etapas.md`](./docs/10-progresso-das-etapas.md).

Aplicação fullstack de gerenciamento de listas de tarefas construída com **Go 1.27 (`go-chi/chi/v5` + `Huma v2`)** no backend, **TypeScript (TanStack Start + React 19 sobre Node 26 LTS)** no frontend integrados via **OpenAPI 3.1**, autenticação com **Firebase Auth**, banco **PostgreSQL 18 (Neon)** e deploy no **Google Cloud Run** — desenhada para ser **intencionalmente simples**, pronta para **produção** e estruturada como **material base para um curso didático**.

---

## Propósito Duplo

1. **Produto em produção com manutenção sustentável** — **Clean Architecture, Feature-Based e DDD irrestritos** nas duas pontas, com guardiões estáticos, fitness functions, testes multi-camada e **mutation testing** garantindo qualidade contínua para **desenvolvedores humanos** e **agentes de IA**.
2. **Base de um curso didático** — cada escolha técnica, restrição de ambiente e evolução do código é registrada com contexto e justificativa, transformando o repositório em um guia real de engenharia de software moderna.

---

## Regra de Ouro do Ambiente (Docker-First)

Todo o projeto roda em **Docker**, tanto em **desenvolvimento** quanto em **produção** — incluindo o **PostgreSQL 18**, o **Firebase Auth Emulator** 100% offline e todas as ferramentas de teste e mutação (`gremlins` e `StrykerJS`).

Qualquer pessoa deve conseguir clonar e executar o projeto sem instalar Go, Node.js, pnpm, Vite+, Gremlins, Stryker, Firebase CLI, `sqlc` ou PostgreSQL na máquina local.

**Únicos pré-requisitos na máquina do desenvolvedor:**

- Docker (com Docker Compose — ou Colima / Rancher / Podman Desktop)
- Git
- Ferramentas nativas obrigatórias do sistema operacional

---

## Resumo da Stack Planejada

| Camada | Tecnologia Definida |
| --- | --- |
| **Backend** | **Go 1.27** (`golang:1.27-trixie`/`bookworm` em dev/build; `distroless/static-debian12:nonroot` ~20 MB em prod) + **`go-chi/chi/v5`** + **`go-chi/httprate`** + **`Huma v2`** (`humachi`, OpenAPI 3.1 + RFC 9457 `422`) + **`pgx/v5` + `sqlc` (3 blocos isolados) + `goose/v3`** (`NewProvider` + `PostgresSessionLocker` + `//go:embed`) + **`log/slog`** |
| **Autenticação** | **Firebase Auth** (e-mail/senha + Google + GitHub, Session Cookie `HttpOnly` de 7d atrás de ACLs `auth/infra/firebase` e `features/auth/infra/`, **Firebase Auth Emulator** Node puro offline no Docker em dev/testes/CI) |
| **Frontend** | **Node 26 LTS (`node:26-slim`)** + pnpm + TypeScript + **React 19** + **TanStack Start (`nitro/vite` v3 + `src/start.ts` nonce CSP)** + TanStack Query (`@tanstack/react-router-ssr-query`) + Tailwind v4 + shadcn/ui (Base UI + Toast) + Motion (`<LazyMotion>` core MIT) |
| **Contrato Front ↔ Back** | **OpenAPI 3.1** (`contracts/openapi.json` via `--export-openapi` + `ApiProblemDetails` RFC 9457 + Scalar em dev) + **`@hey-api/openapi-ts`** (MIT, consumido apenas em `features/*/infra/` e `src/app/`) + Proxy Same-Origin blindado (`/api/$` em `src/shared/server/` + CSP + `COOP` + Cloud Run IAM + `X-Client-IP`) |
| **Arquitetura** | **Clean Architecture + Feature-Based + DDD Irrestritos:** Backend em 4 anéis (`internal/shared/`, `internal/features/{auth,lists,tasks}/{domain,usecase,infra}`, `internal/platform/`, `internal/app/`, `tx.Transactor`, 3 pacotes `sqlcgen`); Frontend em DDD funcional (`src/shared/{kernel,server,api}`, `src/features/*/{domain,application,infra,ui}`, portas segregadas e Composition Root `src/app/`) |
| **Banco de Dados** | **PostgreSQL 18** (`postgres:18-alpine` em dev/CI; **2 projetos Neon separados em `aws-us-east-1`**: `todolist-staging` e `todolist-prod`) |
| **Qualidade, Testes e Mutação** | **Backend:** `golangci-lint` v2 (**15+ regras `depguard`** + `gosec` + `errorlint` + `exhaustive` + `formatters`), `architecture_test.go`, `sqlc`, `go test -race` (`check-coverage.sh` ≥95% `shared`/`domain`/`usecase`, ≥85% adapters/platform), `go test -fuzz` e **`gremlins@v0.10.0`** (90/85/80%) · **Frontend:** Vite+ (`pnpm exec vp check` MIT), **20 regras `dependency-cruiser`**, **3 Projetos Vitest** (`unit`, `ui` `jsdom` + `vitest-axe`, `ssr` Nitro) + `v8` por glob (`perFile`) e **`StrykerJS v10.x`** (5 tiers: 90/85/75%) |
| **Ambiente (Dev e Prod)** | Docker-First (`docker/dev.Dockerfile` glibc multi-target + `gremlins@v0.10.0` + `air` + `go.work` + `firebase.json`) + wrapper `./dev` / `dev.ps1` + Dev Container unificado (`Go 1.27 + gopls + Node 26 LTS + pnpm` para Zed OSS e VS Code) |
| **Deploy (App + Banco)** | GHCR (`linux/amd64`, deploy/promoção por digest `@sha256:...`) + **Google Cloud Run `us-east1` Tier 1** (`api-migrate` Job + `api` privado + `web` público em `staging` e `production` via WIF OIDC) + **Neon** + **Firebase Auth** |

---

## Mapa da Documentação

Toda a documentação do projeto vive em [`docs/`](./docs/README.md).

- **[Índice e Convenções da Documentação](./docs/README.md)** — como navegar e manter a documentação atualizada.
- **[01 — Visão e Escopo](./docs/01-visao-e-escopo.md)** — objetivos, requisitos iniciais e limites de escopo.
- **[02 — Domínio e Dados](./docs/02-dominio-e-dados.md)** — modelo DDD completo (`User`, `TodoList`, `TodoTask`), `internal/shared/`, `tx.Transactor`, 3 pacotes `sqlcgen` isolados e `pgx/v5` + `goose` / Neon.
- **[03 — Arquitetura e Stack](./docs/03-arquitetura-e-stack.md)** — papel de cada tecnologia, catálogo REST/OpenAPI, 4 anéis Clean Arch (Go e TS) e estrutura canônica do monorepo.
- **[04 — Ambiente Docker e Deploy](./docs/04-ambiente-docker-e-deploy.md)** — diretrizes Docker-first (dev/prod + Firebase Emulator + `gremlins`), catálogo `./dev`, Dev Container unificado, GHCR `@sha256:...` e deploy no Google Cloud Run + Neon.
- **[05 — ADRs (Decisões Arquiteturais)](./docs/05-adrs/README.md)** — registro formal do *porquê* de cada escolha (ADR-001 a ADR-018).
- **[06 — Plano Didático do Curso](./docs/06-plano-didatico-curso.md)** — estrutura pedagógica e trilha de módulos em 3 ciclos sem retrabalho.
- **[07 — Status do Planejamento e Roadmap](./docs/07-decisoes-pendentes-e-proximos-passos.md)** — checklist concluído, 15 subetapas e Definição de Pronto (DoD).
- **[08 — UI da v1, Testes e CI/CD](./docs/08-ui-testes-e-ci-cd.md)** — telas, direção visual *CSS Awards*, 15 SVGs 2D, Demo composta em `src/app/demo/`, pirâmide de testes + mutação (`gremlins` + `StrykerJS`) e GitHub Actions em 6 jobs.
- **[09 — Padrões de Produção e Engenharia](./docs/09-padroes-de-producao-e-engenharia.md)** — 15+ regras `depguard`, 4 fitness functions, 20 regras `dependency-cruiser`, `log/slog` Cloud Logging, CSP nonce, `/health/ready`, Graceful Shutdown e fluxo Git.
- **[10 — Progresso das Etapas](./docs/10-progresso-das-etapas.md)** — diário de execução das 15 subetapas (`1.1`–`5.2`) e ponto de retomada entre sessões.
- **[Glossário (`docs/glossary.md`)](./docs/glossary.md)**, **[Códigos de Erro (`docs/error-codes.md`)](./docs/error-codes.md)** e **[Go 1.27 + Chi para Devs TypeScript (`docs/go-para-devs-ts.md`)](./docs/go-para-devs-ts.md)**.
- **[Guia para Agentes de IA (`AGENTS.md`)](./AGENTS.md)** — regras obrigatórias e contexto rápido para agentes que atuarem no repositório.
