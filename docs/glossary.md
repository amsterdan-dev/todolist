# Glossário — Linguagem Ubíqua do Projeto

Este documento padroniza a tradução entre os termos de negócio/curso (**português**) e os identificadores usados no código (**inglês**), conforme [ADR-017](./05-adrs/ADR-017-fluxo-git-idioma-seed-e-glossario.md).

> **Regra:** Código-fonte (arquivos, pacotes, structs, funções, casos de uso, rotas, tabelas e testes) é escrito **100% em inglês**. Documentação, ADRs e explicações do curso são escritos em **português (`pt-BR`)**.

---

## 1. Autenticação e Usuários (`Auth`)

| Termo (Português) | Código (Inglês) | Definição |
| --- | --- | --- |
| Usuário | `User` (`users.id TEXT` = Firebase UID) | Pessoa autenticada via Firebase Auth, espelhada na tabela `users` no PostgreSQL e dona de suas listas e tarefas. |
| Sessão | Firebase Session Cookie (`todolist_session` `HttpOnly`) | Cookie `HttpOnly` de 7 dias emitido pela API Go via `firebase-admin-go` (`SessionCookie`) após trocar o `idToken` em `POST /api/auth/session`. |
| Verificador de sessão | `SessionVerifier` (`internal/platform/auth`) | Interface enxuta que desacopla o middleware/handlers Go do SDK do Firebase (facilitando testes unitários e de integração). |
| Emulador local | `firebase-auth` (`FIREBASE_AUTH_EMULATOR_HOST`) | Container Docker com Firebase Auth Emulator (porta `9099`) para dev e testes 100% offline. |
| Cadastrar-se | `SignUp` (`/sign-up`) | Criação de conta no Firebase Auth (e-mail/senha ou Google/GitHub) seguida da criação da sessão `HttpOnly`. |
| Entrar / Login | `SignIn` (`/sign-in`) | Autenticação via e-mail/senha ou provedor social (Google/GitHub). |
| Sair / Logout | `SignOut` (`POST /api/auth/sign-out`) | Revogação dos refresh tokens no Firebase, limpeza do cookie e `queryClient.clear()`. |
| Proxy mesma origem | `SameOriginProxy` (`/api/$`) | Encaminhamento server-side no TanStack Start de `/api/*` (exceto `/api/health`) para a API Go com Cloud Run IAM OIDC, strip Undici, CSRF fail-closed, `TRUST_EDGE_PROXY`, `CSP` e `COOP`. |

---

## 2. Listas (`Lists`)

| Termo (Português) | Código (Inglês) | Definição |
| --- | --- | --- |
| Lista | `TodoList` (API: `lists`) | Entidade rica pura pertencente a um único usuário (`userID` Firebase UID). |
| Identificador da lista | `ListID` (`type ListID uuid.UUID`) | Tipo nomeado distinto baseado em `uuid.NewV7()`. |
| Cor da lista | `ListColor` | Enum fechado (`slate`, `blue`, `emerald`, `amber`, `rose`, `violet`). |
| Ilustração da lista | `ListIllustration` | Enum fechado de **15 ilustrações 2D SVG autorais já na v1**, coloridas e animadas (hover + `ListCoverTransition` em tela cheia ao abrir a lista). |
| Demo interativa (Home) | `DemoWorkspace` (`features/demo`) | Mini-app completo na Home (`/`) em `<ClientOnly>` salvo apenas no `localStorage` com TTL de 7 dias e limites (5 listas / 20 tarefas por lista). |
| Repositório de dados da UI | `WorkspaceRepository` | Interface async mínima em `shared/lib/` que permite aos mesmos hooks TanStack Query rodarem tanto sobre `@hey-api/openapi-ts` quanto sobre `localStorageWorkspaceRepository` na Demo sem duplicar hooks. |
| Posição | `Position` (`int >= 0`) | Inteiro não negativo que define a ordem de exibição das listas (teto de 200 listas no `Create` e `Reorder`). |
| Criar lista | `CreateList` | Cria uma nova lista ao final da ordem do usuário (sob `pg_advisory_xact_lock`, validando teto de 200). |
| Listar listas do usuário | `ListUserLists` (`ListSummary`) | Query agregada `sqlc` (`COUNT FILTER`) retornando listas ordenadas por `position` com contadores de tarefas. |
| Atualizar lista | `UpdateList` (`PUT`) | Substitui `title`, `color` e `illustration` de uma lista do usuário. |
| Reordenar listas | `ReorderLists` | Atualiza atomicamente `position` e `updated_at` das listas do usuário via `unnest`. |
| Excluir lista | `DeleteList` | Remove a lista e, em cascata (`ON DELETE CASCADE`), todas as suas tarefas. |

---

## 3. Tarefas (`Tasks`)

| Termo (Português) | Código (Inglês) | Definição |
| --- | --- | --- |
| Tarefa | `TodoTask` (API: `tasks`) | Entidade rica pura pertencente obrigatoriamente a uma única `TodoList`. |
| Identificador da tarefa | `TaskID` (`type TaskID uuid.UUID`) | Tipo nomeado distinto baseado em `uuid.NewV7()`. |
| Estado / Status | `TodoTaskStatus` | Enum fechado (`pending` \| `completed`). |
| Prioridade | `TodoTaskPriority` | Enum fechado (`low` \| `medium` \| `high`; padrão `medium`). |
| Data de vencimento | `DueDate` (`CivilDate` / `YYYY-MM-DD`) | Data civil pura opcional (coluna `date` no banco e timezone-safe no SSR). |
| Data de conclusão | `CompletedAt` | Timestamp em UTC preenchido ao concluir (`Complete`) e limpo ao reabrir (`Reopen`). |
| Criar tarefa | `CreateTask` | Cria uma nova tarefa ao final da ordem de uma lista do usuário (sob `pg_advisory_xact_lock`, validando teto de 500). |
| Listar tarefas da lista | `ListTasksByList` | Retorna tarefas de uma lista do usuário com filtros opcionais de `status` e `priority`. |
| Atualizar tarefa | `UpdateTask` (`PUT`) | Substitui `title`, `description`, `priority` e `dueDate` (permitindo limpar campos opcionais para `null`). |
| Alternar conclusão | `ToggleTaskStatus` | Alterna entre `pending` e `completed` via `task.ToggleStatus(now)`. |
| Reordenar tarefas | `ReorderTasks` | Atualiza atomicamente `position` e `updated_at` das tarefas dentro da mesma lista via `unnest`. |
| Excluir tarefa | `DeleteTask` | Remove definitivamente uma tarefa de uma lista do usuário. |

---

## 4. Arquitetura, Contratos e Operação

| Termo (Português) | Código (Inglês) | Definição |
| --- | --- | --- |
| Contrato OpenAPI | `contracts/openapi.json` | Especificação OpenAPI 3.1 exportada sob demanda via `--export-openapi` (`Huma v2` + `Chi`) que gera `apps/web/src/shared/api/gen/` via `@hey-api/openapi-ts`. |
| Erro de domínio | `DomainError` (`internal/platform/domainerr`) | Valor Go implementando `error` com `Code` estável (`UPPER_SNAKE_CASE`), inspecionado via `errors.As`. |
| Problema HTTP tipado | `ApiProblemDetails` | Resposta RFC 9457 (`application/problem+json`) expondo `code: ApiErrorCode` e `errors` no OpenAPI 3.1. |
| SQL tipado | `sqlc` (`db/queries/` → `sqlcgen/`) | Gerador que compila queries SQL puras em código Go fortemente tipado sobre `pgx/v5`. |
| Migrator de produção | `./api --migrate` (`goose` + `//go:embed`) | Modo CLI embutido no binário Go que aplica migrations sobre `DATABASE_DIRECT_URL` em um **Cloud Run Job** (`api-migrate`). |
| Banco serverless | **Neon** (PostgreSQL 18) | PostgreSQL gerenciado com *Database Branching* (`staging` e `main`), endpoint `-pooler` (`DATABASE_URL`) e direto (`DATABASE_DIRECT_URL`). |
| Runtime SSR Web | `Nitro` (`.output/server/index.mjs`) | Adaptador de servidor Node 26 LTS do TanStack Start em produção (com `SIGTERM`, `GET /api/health` e `node -e fetch` healthcheck). |
| Guardião de arquitetura | `depguard` (`golangci-lint` v2) / `dependency-cruiser` (front) | Verificação automática de Clean Vertical Slices e isolamento entre features no CI. |
| Registro de containers | `GHCR` (`ghcr.io`) | GitHub Container Registry onde o CD publica imagens públicas `linux/amd64` puxadas direto pelo Google Cloud Run. |
| Homologação | `staging` (`APP_ENV=staging`) | Ambiente isolado no Google Cloud Run + branch `staging` do Neon + projeto Firebase staging (*scale-to-zero*, `noindex`, selo visual). |
| Promoção de versão | `promote.yml` | Reaplicação de tag (`:production`) na exata imagem `:<sha>` validada em `staging` via `docker buildx imagetools create`, sem rebuild. |
| Sonda de vida (Liveness) | `GET /health` (`--healthcheck`) | Verifica apenas se o processo da API está vivo (usado nas probes do Cloud Run). |
| Sonda de prontidão (Readiness) | `GET /health/ready` | Verifica `pool.Ping(ctx)` no PostgreSQL 18 / Neon. |
| Encerramento gracioso | `GracefulShutdown` | Drenagem de requisições via `signal.NotifyContext` + `srv.Shutdown` ao receber `SIGTERM`/`SIGINT` (PID 1). |
| Semeadura de dados | `./api --seed` | Modo idempotente para popular usuário no Firebase Emulator e dados de demonstração no Postgres local (bloqueado em produção). |
