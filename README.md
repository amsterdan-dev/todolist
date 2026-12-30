# TodoList Fullstack (TypeScript)

> **Status do projeto:** **v1 100% concluída!** Todas as **13 subetapas (`1.1` a `5.2`)** implementadas, validadas em Docker e tagueadas de `aula-01-01` a `aula-05-02`. Veja [`docs/10-progresso-das-etapas.md`](./docs/10-progresso-das-etapas.md) e o guia de deploy em [`docs/11-guia-de-deploy-railway-e-coolify.md`](./docs/11-guia-de-deploy-railway-e-coolify.md).

Aplicação fullstack de gerenciamento de listas de tarefas construída com **TypeScript end-to-end**, desenhada para ser **intencionalmente simples**, pronta para **produção** e estruturada como **material base para um curso didático** para futuros desenvolvedores.

---

## Propósito Duplo

1. **Produto em produção com manutenção sustentável** — arquitetura limpa, previsível e completamente documentada para que tanto **desenvolvedores humanos** quanto **agentes de IA** compreendam o sistema sem depender de conhecimento tácito.
2. **Base de um curso didático** — cada escolha técnica, restrição de ambiente e evolução do código é registrada com contexto e justificativa, transformando o repositório em um guia real de engenharia de software moderna.

---

## Regra de Ouro do Ambiente (Docker-First)

Todo o projeto roda em **Docker**, tanto em **desenvolvimento** quanto em **produção**.

Qualquer pessoa deve conseguir clonar e executar o projeto sem instalar Node.js, pnpm, Vite+, PostgreSQL ou qualquer outra ferramenta da stack na máquina local.

**Únicos pré-requisitos na máquina do desenvolvedor:**

- Docker (com Docker Compose)
- Git
- Ferramentas nativas obrigatórias do sistema operacional

---

## Resumo da Stack Planejada

| Camada | Tecnologia Definida |
| --- | --- |
| **Linguagem** | TypeScript (end-to-end) |
| **Monorepo** | Turborepo |
| **Gerenciador de Pacotes** | pnpm |
| **Frontend** | TanStack Start (`nitro`) + TanStack Redact + TanStack Query + Tailwind v4 + shadcn/ui (Base UI + Toast) + Motion (`motion.dev` core MIT) |
| **Backend** | Fastify + Better Auth + Drizzle ORM (`node dist/db/migrate.js` em prod) |
| **Comunicação Front ↔ Back** | oRPC (Contract-First via `packages/contracts` + Zod v4 + Proxy Same-Origin; fallback: tRPC) |
| **Arquitetura** | Clean Architecture + Feature-Based (`src/main/` Composition Root no backend) e Feature-Based estrito (frontend) |
| **Banco de Dados** | PostgreSQL (schema e migrations com Drizzle ORM) |
| **Testes, Lint e Formatação** | Vite+ (`vp` MIT — Vitest, Oxlint, Oxfmt) + `dependency-cruiser` + Stryker leve |
| **Ambiente (Dev e Prod)** | Docker-First (Docker Engine / Colima / Rancher / Podman) + Dev Containers (Zed OSS / VS Code) |
| **Deploy (App + Banco)** | GHCR + Railway (`staging` + `production` no Hobby; Perfil Curso \$0 na Railway Free; exit strategy Coolify) |

---

## Mapa da Documentação

Toda a documentação do projeto vive em [`docs/`](./docs/README.md).

- **[Índice e Convenções da Documentação](./docs/README.md)** — como navegar e manter a documentação atualizada.
- **[01 — Visão e Escopo](./docs/01-visao-e-escopo.md)** — objetivos, requisitos iniciais e limites de escopo.
- **[02 — Domínio e Dados](./docs/02-dominio-e-dados.md)** — modelo conceitual (`Usuário → Listas → Tarefas`) e regras iniciais.
- **[03 — Arquitetura e Stack](./docs/03-arquitetura-e-stack.md)** — papel de cada tecnologia e proposta inicial do monorepo.
- **[04 — Ambiente Docker e Deploy](./docs/04-ambiente-docker-e-deploy.md)** — diretrizes Docker-first (dev/prod) e deploy na Railway.
- **[05 — ADRs (Decisões Arquiteturais)](./docs/05-adrs/README.md)** — registro formal do *porquê* de cada escolha já feita.
- **[06 — Plano Didático do Curso](./docs/06-plano-didatico-curso.md)** — estrutura pedagógica e conexão entre engenharia e ensino.
- **[07 — Status do Planejamento e Roadmap](./docs/07-decisoes-pendentes-e-proximos-passos.md)** — checklist concluído e ordem das etapas de implementação.
- **[08 — UI da v1, Testes e CI/CD](./docs/08-ui-testes-e-ci-cd.md)** — telas, temas, drag-and-drop com Motion, pirâmide de testes (`vp test`) e GitHub Actions.
- **[09 — Padrões de Produção e Engenharia](./docs/09-padroes-de-producao-e-engenharia.md)** — `dependency-cruiser`, Object Calisthenics no backend, logs Pino com redação, `/health/ready`, Graceful Shutdown e fluxo Git.
- **[10 — Progresso das Etapas](./docs/10-progresso-das-etapas.md)** — diário de execução das 13 subetapas (`1.1`–`5.2`) concluídas.
- **[11 — Guia Operacional de Deploy](./docs/11-guia-de-deploy-railway-e-coolify.md)** — passo a passo para GitHub Ruleset, Railway Hobby (`staging` + `production`), Perfil Curso (\$0) e Coolify.
- **[Glossário (`docs/glossary.md`)](./docs/glossary.md)** e **[Códigos de Erro (`docs/error-codes.md`)](./docs/error-codes.md)** — linguagem ubíqua (código em inglês / docs em pt-BR) e catálogo vivo de erros validado por teste.
- **[Guia para Agentes de IA (`AGENTS.md`)](./AGENTS.md)** — regras obrigatórias e contexto rápido para agentes que atuarem no repositório.
