# TodoList Fullstack (Go 1.27 + Chi + TanStack Start)

> **Status do projeto:** Planejamento da v1 auditado em 2 rodadas e concluído (**18 ADRs**; pronto para iniciar a **Subetapa 1.1**). Acompanhe o progresso em [`docs/10-progresso-das-etapas.md`](./docs/10-progresso-das-etapas.md).

Aplicação fullstack de gerenciamento de listas de tarefas construída com **Go 1.27 (`go-chi/chi/v5` + `Huma v2`)** no backend, **TypeScript (TanStack Start + React 19 sobre Node 26 LTS)** no frontend integrados via **OpenAPI 3.1**, autenticação com **Firebase Auth**, banco **PostgreSQL 18 (Neon)** e deploy no **Google Cloud Run** — desenhada para ser **intencionalmente simples**, pronta para **produção** e estruturada como **material base para um curso didático**.

---

## Propósito Duplo

1. **Produto em produção com manutenção sustentável** — arquitetura limpa (**Clean Vertical Slices com Domínio Rico Puro** em Go + **Feature-Based** no frontend), previsível e completamente documentada para **desenvolvedores humanos** e **agentes de IA**.
2. **Base de um curso didático** — cada escolha técnica, restrição de ambiente e evolução do código é registrada com contexto e justificativa, transformando o repositório em um guia real de engenharia de software moderna.

---

## Regra de Ouro do Ambiente (Docker-First)

Todo o projeto roda em **Docker**, tanto em **desenvolvimento** quanto em **produção** — incluindo o **PostgreSQL 18** e o **Firebase Auth Emulator** 100% offline.

Qualquer pessoa deve conseguir clonar e executar o projeto sem instalar Go, Node.js, pnpm, Vite+, Firebase CLI, `sqlc` ou PostgreSQL na máquina local.

**Únicos pré-requisitos na máquina do desenvolvedor:**

- Docker (com Docker Compose — ou Colima / Rancher / Podman Desktop)
- Git
- Ferramentas nativas obrigatórias do sistema operacional

---

## Resumo da Stack Planejada

| Camada | Tecnologia Definida |
| --- | --- |
| **Backend** | **Go 1.27** (`golang:1.27-trixie`/`bookworm` em dev/build; `distroless/static-debian12:nonroot` ~20 MB em prod) + **`go-chi/chi/v5`** + **`go-chi/httprate`** + **`Huma v2`** (`humachi`, OpenAPI 3.1 + RFC 9457 `422`) + **`pgx/v5` + `sqlc` + `goose/v3`** (`NewProvider` + `PostgresSessionLocker` + `//go:embed`) + **`log/slog`** |
| **Autenticação** | **Firebase Auth** (e-mail/senha + Google + GitHub, Session Cookie `HttpOnly` de 7d via `firebase-admin-go`, **Firebase Auth Emulator** Node puro offline no Docker em dev/testes/CI) |
| **Frontend** | **Node 26 LTS (`node:26-slim`)** + pnpm + TypeScript + **React 19** + **TanStack Start (`nitro/vite` v3 + `src/start.ts` nonce CSP)** + TanStack Query (`@tanstack/react-router-ssr-query`) + Tailwind v4 + shadcn/ui (Base UI + Toast) + Motion (`<LazyMotion>` core MIT) |
| **Contrato Front ↔ Back** | **OpenAPI 3.1** (`contracts/openapi.json` via `--export-openapi` + `ApiProblemDetails` RFC 9457 + Scalar em dev) + **`@hey-api/openapi-ts`** (MIT, plugin `@tanstack/react-query`) + Proxy Same-Origin blindado (`/api/$` + CSP + `COOP` + Cloud Run IAM + `X-Client-IP`) |
| **Arquitetura** | **Clean Vertical Slices** em Go (`internal/features/{auth,lists,tasks}/` + `internal/platform/domainid/` com `domain/` 100% puro) e Feature-Based estrito no frontend |
| **Banco de Dados** | **PostgreSQL 18** (`postgres:18-alpine` em dev/CI; **Neon `aws-us-east-1`** com branches `staging` e `main` na nuvem) |
| **Qualidade e Guardiões** | **Backend:** `golangci-lint` v2 (`depguard` `strict` no domínio + `gosec` + `errorlint` + `formatters`), `sqlc`, `go test -race` (≥ 95% no `domain/`) · **Frontend:** Vite+ (`pnpm exec vp check` MIT), Vitest Projects (`unit` + `ui` `jsdom`) e `dependency-cruiser` (`no-radix-ui`) |
| **Ambiente (Dev e Prod)** | Docker-First (`docker/dev.Dockerfile` glibc multi-target + `air` + `go.work` + `firebase.json`) + wrapper `./dev` / `dev.ps1` + Dev Container unificado (`Go 1.27 + gopls + Node 26 LTS + pnpm` para Zed OSS e VS Code) |
| **Deploy (App + Banco)** | GHCR (`linux/amd64`, deploy/promoção por digest `@sha256:...`) + **Google Cloud Run `us-east1` Tier 1** (`api-migrate` Job + `api` privado + `web` público em `staging` e `production` via WIF OIDC) + **Neon** + **Firebase Auth** |

---

## Mapa da Documentação

Toda a documentação do projeto vive em [`docs/`](./docs/README.md).

- **[Índice e Convenções da Documentação](./docs/README.md)** — como navegar e manter a documentação atualizada.
- **[01 — Visão e Escopo](./docs/01-visao-e-escopo.md)** — objetivos, requisitos iniciais e limites de escopo.
- **[02 — Domínio e Dados](./docs/02-dominio-e-dados.md)** — modelo conceitual (`Usuário → Listas → Tarefas`), `domainid` (`ListID`/`TaskID`/`UserID`) e `pgx/v5` + `sqlc` + `goose` / Neon.
- **[03 — Arquitetura e Stack](./docs/03-arquitetura-e-stack.md)** — papel de cada tecnologia, catálogo REST/OpenAPI (`PUT`, `GET /api/lists/{listId}`) e estrutura do monorepo híbrido.
- **[04 — Ambiente Docker e Deploy](./docs/04-ambiente-docker-e-deploy.md)** — diretrizes Docker-first (dev/prod + Firebase Emulator), Dev Container unificado, GHCR `@sha256:...` e deploy no Google Cloud Run + Neon.
- **[05 — ADRs (Decisões Arquiteturais)](./docs/05-adrs/README.md)** — registro formal do *porquê* de cada escolha (ADR-001 a ADR-018).
- **[06 — Plano Didático do Curso](./docs/06-plano-didatico-curso.md)** — estrutura pedagógica e trilha de módulos em 3 ciclos sem retrabalho.
- **[07 — Status do Planejamento e Roadmap](./docs/07-decisoes-pendentes-e-proximos-passos.md)** — checklist concluído, 13 subetapas e Definição de Pronto (DoD).
- **[08 — UI da v1, Testes e CI/CD](./docs/08-ui-testes-e-ci-cd.md)** — telas, direção visual *CSS Awards*, 15 SVGs 2D, Demo na Home, Motion Reorder, pirâmide de testes e GitHub Actions.
- **[09 — Padrões de Produção e Engenharia](./docs/09-padroes-de-producao-e-engenharia.md)** — `golangci-lint` v2 (`depguard`), `dependency-cruiser`, `log/slog` Cloud Logging, CSP nonce, `/health/ready`, Graceful Shutdown e fluxo Git.
- **[10 — Progresso das Etapas](./docs/10-progresso-das-etapas.md)** — diário de execução das 13 subetapas (`1.1`–`5.2`) e ponto de retomada entre sessões.
- **[Glossário (`docs/glossary.md`)](./docs/glossary.md)**, **[Códigos de Erro (`docs/error-codes.md`)](./docs/error-codes.md)** e **[Go 1.27 + Chi para Devs TypeScript (`docs/go-para-devs-ts.md`)](./docs/go-para-devs-ts.md)**.
- **[Guia para Agentes de IA (`AGENTS.md`)](./AGENTS.md)** — regras obrigatórias e contexto rápido para agentes que atuarem no repositório.
