# 01 — Visão e Escopo

## 1. Visão Geral

O projeto é uma aplicação web **fullstack de Todo List** construída com **Go 1.27 (`go-chi/chi/v5` + `Huma v2`)** no backend e **TypeScript (TanStack Start + React 19 sobre Node 26 LTS)** no frontend, conectados por contrato **OpenAPI 3.1** com geração automática de SDK via **`@hey-api/openapi-ts`** atrás de Anti-Corruption Layers, autenticação gerenciada via **Firebase Auth**, banco **PostgreSQL 18 (Neon)** e hospedagem no **Google Cloud Run**. O domínio é propositalmente simples — usuários criam listas e adicionam tarefas dentro dessas listas — para permitir foco total em **Clean Architecture, Feature-Based e DDD irrestritos**, **qualidade verificada por testes e mutation testing multi-camada** e **reprodutibilidade Docker-first**.

---

## 2. Objetivos do Projeto

### Objetivo 1 — Aplicação Real em Produção
Construir um sistema funcional, testado (com cobertura por camada e testes de mutação), seguro e publicado em produção no **Google Cloud Run + Neon + Firebase Auth**, com arquitetura limpa e sustentável para manutenção futura por desenvolvedores humanos e agentes de IA.

### Objetivo 2 — Base de um Curso Didático
Transformar todo o ciclo de vida do projeto — do planejamento à publicação em produção — em um curso prático voltado a **desenvolvedores de nível Pleno → Sênior** (ou juniores avançados com base prévia em desenvolvimento web e TypeScript/Go), organizado em ciclos progressivos (*Vertical Slice First*, sem código descartável), mostrando:
- Como tomar e registrar decisões técnicas de forma consciente.
- Como aplicar **Clean Architecture, Feature-Based e DDD irrestritamente** tanto em **Go 1.27** quanto em **React 19 / TypeScript** (sem burocracia Java nem classes artificiais no frontend), travados por **15+ regras `depguard`**, **20 regras `dependency-cruiser`** e **fitness functions**.
- Como garantir ambientes 100% reproduzíveis com Docker (sem instalar Go, Node, Gremlins, Stryker nem Firebase CLI no host, rodando **PostgreSQL 18** e **Firebase Auth Emulator** offline).
- Como construir testes de ponta a ponta com **mutation testing além do `domain/`** (`gremlins` + `StrykerJS` + `go test -fuzz` + `vitest-axe` + Nitro SSR standalone), observabilidade e deploy imutável por digest `@sha256:...` no Google Cloud Run.

---

## 3. Princípios Norteadores

1. **Clean Architecture, Feature-Based e DDD Irrestritos (com Simplicidade Idiomática):** zero concessões à Regra da Dependência (`domain/` e `usecase/`/`application/` 100% livres de `pgx`, `sqlcgen`, `huma`, `chi`, `firebase`, `@hey-api`, `localStorage` e TanStack Router), Domain Repositories, `tx.Transactor`, ACLs, autonomia de tabelas SQL por Bounded Context e fronteiras travadas por **15+ regras `depguard`**, **4 fitness functions** e **20 regras `dependency-cruiser`** ([ADR-007](./05-adrs/ADR-007-arquitetura-clean-vertical-slices-feature-based.md)).
2. **Tipagem forte ponta a ponta via OpenAPI 3.1 encapsulada em ACLs:** Go 1.27 + Huma v2 exportando `contracts/openapi.json` sob demanda (`--export-openapi`) e alimentando automaticamente o SDK `@hey-api/openapi-ts` consumido exclusivamente nas camadas `infra/` e `src/app/` do frontend ([ADR-004](./05-adrs/ADR-004-contrato-openapi-3-1-e-cliente-tipado.md)).
3. **Docker-first absoluto:** zero dependências de runtime ou toolchain na máquina do desenvolvedor; apenas Docker (ou runtime OCI open source compatível), Git e ferramentas básicas do sistema operacional ([ADR-001](./05-adrs/ADR-001-monorepo-hibrido-e-docker-first.md)).
4. **Qualidade rigorosa com Testes Multi-Camada e Mutation Testing nas duas pontas:** `golangci-lint` v2 (`depguard` + `gosec` + `errorlint` + `exhaustive`), `sqlc` isolado por feature, `go test -race`, `go test -fuzz` e **`gremlins@v0.10.0`** no backend; **Vite+ (`pnpm exec vp check`)**, 3 projetos Vitest (`unit`, `ui` `jsdom` + `vitest-axe`, `ssr` Nitro), `@vitest/coverage-v8` (`perFile`), `dependency-cruiser` e **`StrykerJS v10.x`** no frontend ([ADR-010](./05-adrs/ADR-010-qualidade-guardioes-golangci-lint-e-vite-plus.md), [ADR-015](./05-adrs/ADR-015-estrategia-testes-go-e-vitest-projects.md)).
5. **Open-Source-First no código com FinOps enxuto na nuvem:** 100% das bibliotecas e ferramentas de código/teste/mutação são open source (proibidos add-ons comerciais como Motion+ e Scalar Enterprise); na nuvem, combinamos os tiers gratuitos generosos de **GHCR**, **Google Cloud Run Always Free (`us-east1` Tier 1)**, **Firebase Auth (50k MAUs)** e **Neon (`aws-us-east-1`)** ([ADR-009](./05-adrs/ADR-009-politica-open-source-first-e-finops.md)).
6. **Documentação viva:** cada detalhe técnico e cada decisão ficam registrados no repositório ([ADR-018](./05-adrs/ADR-018-documentacao-continua-e-didatica.md)).

---

## 4. Escopo Funcional Inicial (Alto Nível)

O núcleo funcional compreende quatro capacidades principais:

1. **Home Pública e Demonstração Interativa Completa já na v1 (`/`)**
   - Página inicial em 3 seções: Header (logo + botão **"Entrar"** direcionando para `/lists` → redireciona para `/sign-in` se não logado) + Hero colorido/animado, **Demo interativa completa em largura reduzida** (composta em `src/app/demo/` reutilizando exatamente a mesma UI e hooks de `lists` e `tasks` sobre `ListRepository` e `TaskRepository` implementados por `DemoWorkspaceStore` + `BrowserStorageAdapter` com fallback em memória, `<ClientOnly>`, expiração de 7 dias e limites de 5 listas / 20 tarefas via `DemoPolicy`) e Footer ([ADR-013](./05-adrs/ADR-013-direcao-visual-home-demo-ilustracoes-svg.md)).
2. **Usuários e Autenticação (`/sign-in` e `/sign-up`)**
   - Cadastro, login e gerenciamento de sessão com **Firebase Auth + Session Cookie `HttpOnly`** via **e-mail e senha** e **login social (Google e GitHub)**, apresentados em página colorida e animada com **Tabs sincronizadas pela rota alternando entre Entrar e Criar conta**.
   - Verificação de e-mail para contas por senha, recuperação de senha e exclusão da própria conta ficam fora da v1 (módulos bônus pós-v1).
   - Isolamento de dados: cada usuário acessa e gerencia apenas suas próprias listas e tarefas (escopadas pelo Firebase UID).
3. **Gestão de Listas (`/lists`)**
   - Criar (até o teto de 200 listas), visualizar (com contagem de tarefas e **15 ilustrações 2D SVG coloridas autorais já na v1** animadas no hover), abrir com **transição expansiva em tela cheia**, editar (`PUT`: título, cor e ilustração), reordenar por drag-and-drop e excluir listas pertencentes ao usuário autenticado.
4. **Gestão de Tarefas (`/lists/$listId`)**
   - Criar (até o teto de 500 tarefas/lista), visualizar (sem cor/imagem de card, mas com **cores semânticas distintas por propriedade** para escaneabilidade imediata e filtros de status/prioridade), editar (`PUT`: título, descrição, prioridade e vencimento — permitindo limpar descrição e data), concluir/reabrir, reordenar por drag-and-drop dentro da lista e excluir tarefas.

> **Nota:** Detalhes completos dos Bounded Contexts, Aggregates, Value Objects, portas e casos de uso estão em [02 — Domínio e Dados](./02-dominio-e-dados.md).

---

## 5. Requisitos Não-Funcionais Definidos

| Categoria | Requisito |
| --- | --- |
| **Portabilidade de ambiente** | Rodar integralmente no Docker em desenvolvimento e em produção (incluindo Postgres 18, Firebase Auth Emulator, `gremlins` e `StrykerJS`), sem exigir Go, Node.js, pnpm ou CLI de nuvem no host. |
| **Manutenibilidade e Arquitetura** | Monorepo híbrido enxuto (`go.work`, `firebase.json`, `apps/api` em Go 1.27 + `apps/web` em Node 26/TS + `contracts/openapi.json`) seguindo **Clean Architecture + Feature-Based + DDD irrestritos**, orquestrado por `./dev` / `dev.ps1`. |
| **Qualidade, Cobertura e Mutação** | Backend: `golangci-lint` v2 (15+ regras `depguard` + `gosec` + `exhaustive`), `architecture_test.go`, `sqlc` isolado, `check-coverage.sh` (≥95% `shared`/`domain`/`usecase`, ≥85% adapters/platform), `go test -fuzz` e **`gremlins@v0.10.0`** (90/85/80%) · Frontend: Vite+ (`vp check`), 20 regras `dependency-cruiser`, 3 Projetos Vitest (`unit`, `ui` `jsdom` + `vitest-axe`, `ssr`), `v8` (`perFile`: 95/90/80%) e **`StrykerJS v10.x`** (5 tiers: 90/85/75%). |
| **Experiência de interface** | Visual colorido, vivo e autoral inspirado em *CSS Awards* (zero estética de IA, sem imagens fotorrealistas), **15 ilustrações 2D SVG autorais já na v1** animadas com Motion (`<LazyMotion>`), transição expansiva ao abrir listas e shadcn/ui (Base UI) acessível sobre React 19 padrão. |
| **Deploy** | Imagens `linux/amd64` no GHCR + **Google Cloud Run `us-east1` Tier 1** (`api-migrate` Job + `api` privado + `web` público em `staging` e `production` por digest criptográfico `@sha256:...`) + **Neon** + **Firebase Auth**. |

---

## 6. Fora de Escopo na v1 (Evoluções Futuras / Módulos Bônus)

Para preservar a simplicidade inicial, os itens abaixo ficam explicitamente fora do escopo da v1 (registrados para módulos bônus futuros do curso):

- **Domain Events in-process / Event Bus / Transactional Outbox** (decisão YAGNI formalizada no [ADR-008](./05-adrs/ADR-008-modelo-dominio-list-task-e-reordenacao.md): na v1 não há reações assíncronas nem side effects entre agregados, e toda mutação já ocorre dentro de `tx.Transactor.WithinTx`, tornando a introdução futura 100% aditiva).
- Exclusão da própria conta (`DELETE /api/auth/account` removendo usuário no Firebase Auth + `ON DELETE CASCADE` no PostgreSQL).
- Tracing distribuído com OpenTelemetry / Cloud Trace ou Grafana local.
- Testes E2E com Playwright em Docker (`compose.e2e.yaml` dedicado pós-v1).
- Colaboração em tempo real / compartilhamento de listas entre múltiplos usuários.
- Notificações por e-mail/push, lembretes recorrentes, verificação/reset de senha ou integrações externas.
- Mover tarefa entre listas diferentes, trava otimista (`version`) ou aplicativo mobile nativo.
