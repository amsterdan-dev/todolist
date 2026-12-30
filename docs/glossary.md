# Glossário — Linguagem Ubíqua do Projeto

Este documento padroniza a tradução entre os termos de negócio/curso (**português**) e os identificadores usados no código (**inglês**), conforme [ADR-022](./05-adrs/ADR-022-fluxo-git-idioma-codigo-seed-e-glossario.md).

> **Regra:** Código-fonte (arquivos, entidades, casos de uso, rotas, tabelas e testes) é escrito **100% em inglês**. Documentação, ADRs e explicações do curso são escritos em **português (`pt-BR`)**.

---

## 1. Autenticação e Usuários (`auth`)

| Termo (Português) | Código (Inglês) | Definição |
| --- | --- | --- |
| Usuário | `User` | Pessoa autenticada via Better Auth, dona de suas listas e tarefas. |
| Sessão | `Session` | Sessão autenticada mantida via cookie `HttpOnly` e persistida no PostgreSQL. |
| Conta social (OAuth) | `Account` | Vínculo de login social (Google ou GitHub) gerenciado pelo Better Auth. |
| Cadastrar-se | `SignUp` (`/sign-up`) | Criação de nova conta com nome, e-mail e senha. |
| Entrar / Login | `SignIn` (`/sign-in`) | Autenticação via e-mail/senha ou provedor social (Google/GitHub). |
| Sair / Logout | `SignOut` | Encerramento da sessão atual e invalidação do cookie. |
| Proxy mesma origem | `SameOriginProxy` | Encaminhamento server-side no TanStack Start de `/rpc/*` e `/api/auth/*` para o Fastify. |

---

## 2. Listas (`lists`)

| Termo (Português) | Código (Inglês) | Definição |
| --- | --- | --- |
| Lista | `List` | Agrupamento de tarefas pertencente a um único usuário. |
| Cor da lista | `ListColor` | Enum fechado (`slate`, `blue`, `emerald`, `amber`, `rose`, `violet`). |
| Ilustração da lista | `ListIllustration` | Enum fechado de 15 ilustrações 2D SVG coloridas e animadas (hover + transição em tela cheia ao abrir a lista). |
| Demo interativa (Home) | `DemoWorkspace` (`features/demo`) | Mini-app completo na Home (`/`) salvo apenas no `localStorage` com TTL de 7 dias e limites (5 listas / 20 tarefas por lista). |
| Fonte de dados da UI | `WorkspaceDataSource` | Contrato em `shared/` que permite aos componentes de `lists` e `tasks` rodar tanto sobre oRPC/TanStack Query quanto sobre o `localStorage` da Demo sem duplicar UI. |
| Posição | `position` | Inteiro `>= 0` que define a ordem de exibição na sidebar. |
| Criar lista | `CreateListUseCase` | Cria uma nova lista ao final da ordem do usuário autenticado. |
| Listar listas do usuário | `ListUserListsUseCase` (`ListSummary`) | Retorna todas as listas do usuário ordenadas por `position`, com contadores de tarefas. |
| Atualizar lista | `UpdateListUseCase` | Altera `title`, `color` e/ou `illustration` de uma lista do usuário. |
| Reordenar listas | `ReorderListsUseCase` | Atualiza atomicamente as posições das listas do usuário (drag-and-drop / teclado). |
| Excluir lista | `DeleteListUseCase` | Remove a lista e, em cascata (`ON DELETE CASCADE`), todas as suas tarefas. |
| Repositório de listas | `ListRepository` | Porta (`app/interfaces/`) implementada em memória (testes) e via Drizzle/PostgreSQL. |

---

## 3. Tarefas (`tasks`)

| Termo (Português) | Código (Inglês) | Definição |
| --- | --- | --- |
| Tarefa | `Task` | Item acionável pertencente obrigatoriamente a uma única `List`. |
| Estado / Status | `TaskStatus` | Enum fechado (`pending` \| `completed`). |
| Prioridade | `TaskPriority` | Enum fechado (`low` \| `medium` \| `high`; padrão `medium`). |
| Data de vencimento | `dueDate` (`YYYY-MM-DD`) | Data civil pura opcional (sem fuso horário) na qual a tarefa deve ser concluída. |
| Data de conclusão | `completedAt` | Data/hora em UTC preenchida ao concluir (`complete()`) e limpa ao reabrir (`reopen()`). |
| Criar tarefa | `CreateTaskUseCase` | Cria uma nova tarefa ao final da ordem de uma lista do usuário. |
| Listar tarefas da lista | `ListTasksByListUseCase` | Retorna tarefas de uma lista do usuário com filtros opcionais de `status` e `priority`. |
| Atualizar tarefa | `UpdateTaskUseCase` | Altera `title`, `description`, `priority` e/ou `dueDate`. |
| Alternar conclusão | `ToggleTaskStatusUseCase` | Alterna entre `pending` e `completed` via `task.toggleStatus()`. |
| Reordenar tarefas | `ReorderTasksUseCase` | Atualiza atomicamente as posições das tarefas dentro da mesma lista. |
| Excluir tarefa | `DeleteTaskUseCase` | Remove definitivamente uma tarefa de uma lista do usuário. |
| Repositório de tarefas | `TaskRepository` | Porta (`app/interfaces/`) implementada em memória (testes) e via Drizzle/PostgreSQL. |

---

## 4. Arquitetura, Contratos e Operação

| Termo (Português) | Código (Inglês) | Definição |
| --- | --- | --- |
| Contrato compartilhado | `packages/contracts` | Definição Contract-First das procedures oRPC + schemas Zod. |
| DTO de aplicação | `app/dtos/` | Tipos puros de entrada e saída de cada `UseCase`, independentes de HTTP/oRPC. |
| Erro de domínio | `DomainError` | Exceção base pura em `shared/domain/` com `readonly code` estável. |
| Objeto de valor (seletivo) | `UniqueId` (UUIDv7), `UserId` (`text`), `Position`, `ListTitle`, `TaskTitle`, `TaskDescription` | Value Objects imutáveis criados apenas onde existe regra real de validação no domínio. |
| Raiz de composição | `CompositionRoot` (`apps/api/src/main/`) | Módulo externo a `shared/` e `features/` que instancia Fastify, plugins e router raiz oRPC. |
| Verificador de posse da lista | `ListOwnershipChecker` (`DrizzleListOwnershipChecker`) | Porta simples em `tasks/app/interfaces/` (implementada em `tasks/infra/repositories/`) que valida se `listId` pertence ao `userId` sem acoplar features. |
| Migrator de produção | `node dist/db/migrate.js` | Script compilado usando `drizzle-orm/node-postgres/migrator` executado no pre-deploy (sem `drizzle-kit` na imagem final). |
| Runtime SSR Web | `Nitro` (`.output/server/index.mjs`) | Adaptador de servidor Node do TanStack Start em produção (com `HOST='::'`, `SIGTERM` e `GET /api/health`). |
| Teste de contrato | `*.contract.ts` | Suíte de testes executada tanto no repositório *in-memory* quanto no Drizzle/PostgreSQL. |
| Teste de mutação | `MutationTesting` (Stryker) | Validação da força real dos testes unitários em `domain/` e `app/usecases/` (sob demanda + CI semanal). |
| Registro de containers | `GHCR` (`ghcr.io`) | GitHub Container Registry onde o CD publica as imagens testadas antes do deploy na Railway. |
| Homologação | `staging` (`APP_ENV=staging`) | Ambiente isolado na Railway onde stakeholders validam o app antes da produção (com *App Sleeping*, `noindex` e selo visual). |
| Promoção de versão | `promote.yml` | Reaplicação de tag (`:production`) na exata imagem `:<sha>` validada em `staging`, sem rebuild. |
| Sonda de vida (Liveness) | `GET /health` | Verifica apenas se o processo Node está vivo. |
| Sonda de prontidão (Readiness) | `GET /health/ready` | Verifica se o serviço pode receber tráfego (incluindo conexão ativa com o PostgreSQL). |
| Encerramento gracioso | `GracefulShutdown` | Drenagem de requisições e fechamento do banco ao receber `SIGTERM`/`SIGINT`. |
| Semeadura de dados | `db:seed` | Script idempotente para popular dados de demonstração em desenvolvimento. |
