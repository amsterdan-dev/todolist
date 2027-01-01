# 01 — Visão e Escopo

## 1. Visão Geral

O projeto é uma aplicação web **fullstack de Todo List** construída com **Go 1.27 (`go-chi/chi/v5` + `Huma v2`)** no backend e **TypeScript (TanStack Start + React 19 sobre Node 26 LTS)** no frontend, conectados por contrato **OpenAPI 3.1** com geração automática de SDK e hooks TanStack Query via **`@hey-api/openapi-ts`**, autenticação gerenciada via **Firebase Auth**, banco **PostgreSQL 18 (Neon)** e hospedagem no **Google Cloud Run**. O domínio é propositalmente simples — usuários criam listas e adicionam tarefas dentro dessas listas — para permitir foco total em **boas práticas de engenharia**, **reprodutibilidade de ambiente**, **qualidade de código** e **clareza arquitetural**.

---

## 2. Objetivos do Projeto

### Objetivo 1 — Aplicação Real em Produção
Construir um sistema funcional, testado, seguro e publicado em produção no **Google Cloud Run + Neon + Firebase Auth**, com arquitetura limpa e sustentável para manutenção futura por desenvolvedores humanos e agentes de IA.

### Objetivo 2 — Base de um Curso Didático
Transformar todo o ciclo de vida do projeto — do planejamento à publicação em produção — em um curso prático voltado a **desenvolvedores de nível Pleno → Sênior** (ou juniores avançados com base prévia em desenvolvimento web e TypeScript/Go), organizado em ciclos progressivos (*Vertical Slice First*, sem código descartável), mostrando:
- Como tomar e registrar decisões técnicas de forma consciente.
- Como integrar um backend **Go 1.27 + Chi + Huma v2** (**Clean Vertical Slices com Domínio Rico Puro**) a um frontend **TanStack Start** com contrato OpenAPI 3.1 fortemente tipado ponta a ponta.
- Como garantir ambientes 100% reproduzíveis com Docker (sem instalar Go, Node nem Firebase CLI no host, rodando **PostgreSQL 18** e **Firebase Auth Emulator** offline).
- Como construir frontend, backend, autenticação BFF, SQL tipado (`pgx`/`sqlc`/`goose`), testes, observabilidade e deploy imutável por digest `@sha256:...` no Google Cloud Run como um sistema coeso.

---

## 3. Princípios Norteadores

1. **Simplicidade intencional:** resolver bem o problema central sem complexidade acidental (Clean Vertical Slices idiomático em Go com `pgx/v5` + `sqlc` direto nos UseCases sem ORM pesado nem `IRepository` redundante, e monorepo híbrido enxuto).
2. **Tipagem forte ponta a ponta via OpenAPI 3.1:** Go 1.27 + Huma v2 exportando `contracts/openapi.json` sob demanda (`--export-openapi`) e alimentando automaticamente tipos, SDK fetch e opções TanStack Query (`@hey-api/openapi-ts`) no frontend.
3. **Docker-first absoluto:** zero dependências de runtime ou toolchain na máquina do desenvolvedor; apenas Docker (ou runtime OCI open source compatível), Git e ferramentas básicas do sistema operacional ([ADR-001](./05-adrs/ADR-001-monorepo-hibrido-e-docker-first.md)).
4. **Qualidade rigorosa e pragmática nas duas pontas:** `golangci-lint` v2 (`depguard` + `gosec` + `errorlint` + `formatters`), `sqlc` e `go test -race` no backend; **Vite+ (`pnpm exec vp check`)**, Vitest Projects (`unit` + `ui` `jsdom`) e `dependency-cruiser` no frontend ([ADR-010](./05-adrs/ADR-010-qualidade-guardioes-golangci-lint-e-vite-plus.md)).
5. **Open-Source-First no código com FinOps enxuto na nuvem:** 100% das bibliotecas e ferramentas de código são open source (proibidos add-ons comerciais como Motion+ e Scalar Enterprise); na nuvem, combinamos os tiers gratuitos generosos de **GHCR**, **Google Cloud Run Always Free (`us-east1` Tier 1)**, **Firebase Auth (50k MAUs)** e **Neon (`aws-us-east-1`)** ([ADR-009](./05-adrs/ADR-009-politica-open-source-first-e-finops.md)).
6. **Documentação viva:** cada detalhe técnico e cada decisão ficam registrados no repositório ([ADR-018](./05-adrs/ADR-018-documentacao-continua-e-didatica.md)).

---

## 4. Escopo Funcional Inicial (Alto Nível)

O núcleo funcional compreende quatro capacidades principais:

1. **Home Pública e Demonstração Interativa Completa já na v1 (`/`)**
   - Página inicial em 3 seções: Header (logo + botão **"Entrar"** direcionando para `/lists` → redireciona para `/sign-in` se não logado) + Hero colorido/animado, **Demo interativa completa em largura reduzida** (rodando os mesmos componentes de listas e tarefas via `WorkspaceRepository` sob TanStack Query + `<ClientOnly>`, persistida no `localStorage` com fallback em memória, expiração de 7 dias e limites de 5 listas / 20 tarefas) e Footer ([ADR-013](./05-adrs/ADR-013-direcao-visual-home-demo-ilustracoes-svg.md)).
2. **Usuários e Autenticação (`/sign-in` e `/sign-up`)**
   - Cadastro, login e gerenciamento de sessão com **Firebase Auth + Session Cookie `HttpOnly`** via **e-mail e senha** e **login social (Google e GitHub)**, apresentados em página colorida e animada com **Tabs sincronizadas pela rota alternando entre Entrar e Criar conta**.
   - Verificação de e-mail para contas por senha, recuperação de senha e exclusão da própria conta ficam fora da v1 (módulos bônus pós-v1).
   - Isolamento de dados: cada usuário acessa e gerencia apenas suas próprias listas e tarefas (escopadas pelo Firebase UID).
3. **Gestão de Listas (`/lists`)**
   - Criar (até o teto de 200 listas), visualizar (com contagem de tarefas e **15 ilustrações 2D SVG coloridas autorais já na v1** animadas no hover), abrir com **transição expansiva em tela cheia**, editar (`PUT`: título, cor e ilustração), reordenar por drag-and-drop e excluir listas pertencentes ao usuário autenticado.
4. **Gestão de Tarefas (`/lists/$listId`)**
   - Criar (até o teto de 500 tarefas/lista), visualizar (sem cor/imagem de card, mas com **cores semânticas distintas por propriedade** para escaneabilidade imediata e filtros de status/prioridade), editar (`PUT`: título, descrição, prioridade e vencimento — permitindo limpar descrição e data), concluir/reabrir, reordenar por drag-and-drop dentro da lista e excluir tarefas.

> **Nota:** Detalhes completos das entidades, invariantes e casos de uso estão em [02 — Domínio e Dados](./02-dominio-e-dados.md).

---

## 5. Requisitos Não-Funcionais Definidos

| Categoria | Requisito |
| --- | --- |
| **Portabilidade de ambiente** | Rodar integralmente no Docker em desenvolvimento e em produção (incluindo Postgres 18 e Firebase Auth Emulator offline), sem exigir Go, Node.js, pnpm ou CLI de nuvem no host. |
| **Manutenibilidade** | Monorepo híbrido enxuto (`go.work`, `firebase.json`, `apps/api` em Go 1.27 + `apps/web` em Node 26/TS + `contracts/openapi.json`), orquestrado por `./dev` / `dev.ps1`, com documentação detalhada, ADRs e guia de Go para devs TS. |
| **Qualidade automatizada** | Backend validado com `golangci-lint` v2 (`depguard` + `gosec`), `sqlc` e `go test -race` (≥ 95% no `domain/`); frontend validado com Vite+ (`pnpm exec vp check`), Vitest Projects (`unit` + `ui` `jsdom`) e `dependency-cruiser`. |
| **Experiência de interface** | Visual colorido, vivo e autoral inspirado em *CSS Awards* (zero estética de IA, sem imagens fotorrealistas), **15 ilustrações 2D SVG autorais já na v1** animadas com Motion (`<LazyMotion>`), transição expansiva ao abrir listas e shadcn/ui (Base UI) acessível sobre React 19 padrão. |
| **Deploy** | Imagens `linux/amd64` no GHCR + **Google Cloud Run `us-east1` Tier 1** (`api-migrate` Job + `api` privado + `web` público em `staging` e `production` por digest criptográfico `@sha256:...`) + **Neon** + **Firebase Auth**. |

---

## 6. Fora de Escopo na v1 (Evoluções Futuras / Módulos Bônus)

Para preservar a simplicidade inicial, os itens abaixo ficam explicitamente fora do escopo da v1 (registrados para módulos bônus futuros do curso):

- Exclusão da própria conta (`DELETE /api/auth/account` removendo usuário no Firebase Auth + `ON DELETE CASCADE` no PostgreSQL).
- Tracing distribuído com OpenTelemetry / Cloud Trace ou Grafana local.
- Testes E2E com Playwright em Docker.
- Colaboração em tempo real / compartilhamento de listas entre múltiplos usuários.
- Notificações por e-mail/push, lembretes recorrentes, verificação/reset de senha ou integrações externas.
- Mover tarefa entre listas diferentes, trava otimista, eventos de domínio ou aplicativo mobile nativo.
