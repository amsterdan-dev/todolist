# Glossário — Linguagem Ubíqua do Projeto

Este documento padroniza a tradução entre os termos de negócio/curso (**português**) e os identificadores usados no código (**inglês**), conforme [ADR-017](./05-adrs/ADR-017-fluxo-git-idioma-seed-e-glossario.md).

> **Regra:** Código-fonte (arquivos, pacotes, structs, funções, casos de uso, rotas, tabelas e testes) é escrito **100% em inglês**. Documentação, ADRs e explicações do curso são escritos em **português (`pt-BR`)**.

---

## 1. Autenticação e Usuários (`Auth`)

| Termo (Português) | Código (Inglês) | Definição |
| --- | --- | --- |
| Usuário | `User` (`users.id TEXT` = Firebase UID) | Pessoa autenticada via Firebase Auth, espelhada na tabela `users` (com `email` em índice não-único) e dona de suas listas e tarefas. |
| Sessão | Firebase Session Cookie (`todolist_session` `HttpOnly`) | Cookie `HttpOnly` fixo de 7 dias emitido pela API Go via `firebase-admin-go` (`SessionCookie`) após trocar `idToken` recente (`auth_time <= 5 min`) em `POST /api/auth/session`. |
| Verificador de sessão | `SessionVerifier` (`internal/platform/auth`) | Interface enxuta que desacopla middleware/handlers Go do SDK Firebase (timeout `4s` separando `401` de `503`). |
| Emulador local | `firebase-auth` (`FIREBASE_AUTH_EMULATOR_HOST`, `firebase.json`) | Container Docker Node puro com Firebase Auth Emulator (`0.0.0.0:9099`) para dev, testes e CI 100% offline. |
| Cadastrar-se | `SignUp` (`/sign-up`) | Criação de conta no Firebase Auth (`inMemoryPersistence`) seguida de `updateProfile` e `POST /api/auth/session`. |
| Entrar / Login | `SignIn` (`/sign-in`) | Autenticação via e-mail/senha ou popup síncrono Google/GitHub (`signInWithPopup`). |
| Sair / Logout | `SignOut` (`POST /api/auth/sign-out`) | Endpoint idempotente: revogação best-effort no Firebase, limpeza do cookie (`Max-Age=-1`), `signOutFirebaseIfInitialized()` e `queryClient.clear()`. |
| Proxy mesma origem | `SameOriginProxy` (`/api/$`) | Encaminhamento server-side no TanStack Start de `/api/*` (exceto `/api/health`) com allowlist de headers (removendo `x-serverless-authorization`), Cloud Run IAM OIDC single-flight, `X-Client-IP` rightmost, CSRF fail-closed e `src/start.ts` CSP nonce. |

---

## 2. Listas (`Lists`)

| Termo (Português) | Código (Inglês) | Definição |
| --- | --- | --- |
| Lista | `TodoList` (API: `lists`) | Entidade rica pura pertencente a um único usuário (`domainid.UserID`). |
| Identificador da lista | `domainid.ListID` (`type ListID uuid.UUID`) | Tipo nomeado distinto baseado em `uuid.NewV7()` em `internal/platform/domainid/`. |
| Cor da lista | `ListColor` | Enum fechado (`slate`, `blue`, `emerald`, `amber`, `rose`, `violet`). |
| Ilustração da lista | `ListIllustration` | Enum fechado de **15 ilustrações 2D SVG autorais já na v1**, coloridas e animadas (hover + `ListCoverTransition` via `createPortal` ao abrir a lista). |
| Demo interativa (Home) | `DemoWorkspace` (`features/demo`) | Mini-app completo na Home (`/`) em `<ClientOnly>` salvo em `localStorage` (com fallback em memória) com TTL de 7 dias e limites (5 listas / 20 tarefas). |
| Repositório de dados da UI | `WorkspaceRepository` | Interface async mínima em `shared/lib/` que compartilha exatamente as mesmas `*QueryKey()` do `@hey-api/openapi-ts` entre produção e Demo. |
| Posição | `Position` (`int >= 0`) | Inteiro não negativo sem constraint `UNIQUE` (teto de 200 listas no `Create` e `Reorder`). |
| Criar lista | `CreateList` (`listsuc.NewCreateList`) | Cria uma nova lista ao final da ordem do usuário (sob `pg_advisory_xact_lock`, validando teto de 200). |
| Listar listas do usuário | `ListUserLists` (`ListSummary`) | Query agregada `sqlc` (`COUNT FILTER`) retornando listas ordenadas por `position` com contadores de tarefas. |
| Obter lista por ID | `GetListByID` (`GET /api/lists/{listId}`) | Retorna `ListSummary` de uma única lista do usuário (`404` se inexistente/alheia). |
| Atualizar lista | `UpdateList` (`PUT`) | Substitui `title`, `color` e `illustration` de uma lista do usuário. |
| Reordenar listas | `ReorderLists` | Atualiza atomicamente `position` e `updated_at` das listas via subconsulta `2x unnest`. |
| Excluir lista | `DeleteList` | Remove a lista e, em cascata (`ON DELETE CASCADE`), todas as suas tarefas. |

---

## 3. Tarefas (`Tasks`)

| Termo (Português) | Código (Inglês) | Definição |
| --- | --- | --- |
| Tarefa | `TodoTask` (API: `tasks`) | Entidade rica pura pertencente obrigatoriamente a uma única `TodoList`. |
| Identificador da tarefa | `domainid.TaskID` (`type TaskID uuid.UUID`) | Tipo nomeado distinto baseado em `uuid.NewV7()` em `internal/platform/domainid/`. |
| Estado / Status | `TodoTaskStatus` | Enum fechado (`pending` \| `completed`). |
| Prioridade | `TodoTaskPriority` | Enum fechado (`low` \| `medium` \| `high`; padrão `medium`). |
| Data de vencimento | `DueDate` (`CivilDate` / `YYYY-MM-DD`) | Data civil pura opcional (coluna `date` no banco e protocolo determinístico de cookie `tz` no SSR). |
| Data de conclusão | `CompletedAt` | Timestamp em UTC preenchido ao concluir (`Complete`) e limpo ao reabrir (`Reopen`). |
| Criar tarefa | `CreateTask` | Cria uma nova tarefa ao final da ordem de uma lista do usuário (sob `pg_advisory_xact_lock`, validando teto de 500). |
| Listar tarefas da lista | `ListTasksByList` | Retorna tarefas de uma lista do usuário com filtros opcionais de `status` e `priority`. |
| Atualizar tarefa | `UpdateTask` (`PUT`) | Substitui `title`, `description`, `priority` e `dueDate` (campos sem `omitempty`, permitindo limpar para `null`). |
| Alternar conclusão | `ToggleTaskStatus` | Alterna entre `pending` e `completed` via `task.ToggleStatus(now)`. |
| Reordenar tarefas | `ReorderTasks` | Atualiza atomicamente `position` e `updated_at` das tarefas dentro da mesma lista via subconsulta `2x unnest`. |
| Excluir tarefa | `DeleteTask` | Remove definitivamente uma tarefa de uma lista do usuário. |

---

## 4. Arquitetura, Contratos e Operação

| Termo (Português) | Código (Inglês) | Definição |
| --- | --- | --- |
| Contrato OpenAPI | `contracts/openapi.json` | Especificação OpenAPI 3.1 exportada sob demanda via `--export-openapi` (`Huma v2` + `Chi`) que gera `apps/web/src/shared/api/gen/` via `@hey-api/openapi-ts`. |
| Erro de domínio | `domainerr.Error` (`internal/platform/domainerr`) | Valor Go implementando `error` com `Code` estável (`UPPER_SNAKE_CASE`), inspecionado via `errors.As`. |
| IDs compartilhados | `internal/platform/domainid` | Pacote puro contendo `ListID`, `TaskID` e `UserID` sem acoplar features entre si. |
| Problema HTTP tipado | `ApiProblemDetails` | Resposta RFC 9457 (`application/problem+json` via `ContentTypeFilter`) expondo `code: ApiErrorCode` e `errors: []*huma.ErrorDetail`. |
| SQL tipado | `sqlc` (`db/queries/` → `sqlcgen/`) | Gerador que compila queries SQL puras em código Go fortemente tipado sobre `pgx/v5` (`QueryExecModeCacheDescribe`). |
| Migrator de produção | `/api --migrate` (`goose.NewProvider` + `PostgresSessionLocker` + `//go:embed`) | Modo CLI embutido no binário Go que aplica migrations DDL sobre `DATABASE_DIRECT_URL` em um **Cloud Run Job** (`api-migrate`). |
| Banco serverless | **Neon** (PostgreSQL 18, `aws-us-east-1`) | PostgreSQL gerenciado com *Database Branching* (`staging` e `main`), endpoint `-pooler` (`DATABASE_URL`) e direto (`DATABASE_DIRECT_URL`). |
| Runtime SSR Web | `Nitro` (`.output/server/index.mjs`) | Adaptador de servidor Node 26 LTS do TanStack Start em produção (`src/start.ts` + `SIGTERM` + `GET /api/health`). |
| Guardião de arquitetura | `depguard` (`golangci-lint` v2) / `dependency-cruiser` (front) | Verificação automática de Clean Vertical Slices e isolamento entre features no CI. |
| Registro de containers | `GHCR` (`ghcr.io`, digest `@sha256:...`) | GitHub Container Registry onde o CD publica imagens públicas `linux/amd64` implantadas por digest criptográfico no Google Cloud Run. |
| Homologação | `staging` (`APP_ENV=staging`) | Ambiente isolado no Google Cloud Run (`us-east1`) + branch `staging` do Neon + projeto Firebase staging (*scale-to-zero*, `noindex`, selo visual). |
| Promoção de versão | `promote.yml` | Reaplicação de tag (`:production`) no mesmo digest `@sha256:...` validado em `staging` via `docker buildx imagetools create`, sem rebuild. |
| Sonda de vida (Liveness) | `GET /health` (`--healthcheck`) | Verifica apenas se o processo da API está vivo (usado nas probes do Cloud Run). |
| Sonda de prontidão (Readiness) | `GET /health/ready` | Verifica `pool.Ping(ctx)` pontualmente (nunca em monitoração contínua, preservando *scale-to-zero* do Neon). |
| Encerramento gracioso | `GracefulShutdown` | Drenagem de requisições via `signal.NotifyContext` + `srv.Shutdown(8s)` + `pool.Close()` ao receber `SIGTERM`/`SIGINT` (PID 1). |
| Semeadura de dados | `/api --seed` | Modo determinístico e idempotente (`demo-user-0001` + UUIDs constantes) para popular o Firebase Emulator e o Postgres local (bloqueado em produção). |
