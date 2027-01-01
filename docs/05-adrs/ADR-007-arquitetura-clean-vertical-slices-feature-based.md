# ADR-007: Clean Vertical Slices (Feature-Based Pragmático) em Go no Backend e Feature-Based no Frontend

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Queremos uma arquitetura fácil de navegar, idiomática em **Go 1.27** e **React / TanStack Start**, que preserve a clareza de **Feature-Based** e a pureza de domínio inspirada na **Clean Architecture**, sem importar burocracia artificial de linguagens orientadas a objetos (como dezenas de interfaces de repositório ou mappers em camadas vazias num domínio de 2 tabelas) e com fronteiras verificadas automaticamente no CI.

## Decisão
1. **Backend (`apps/api`) — Clean Vertical Slices idiomático em Go (1 módulo `go.mod`):**
   - `cmd/api/main.go`: ponto de entrada fino com dispatch CLI (`--migrate`, `--export-openapi`, `--seed`, `--healthcheck`) e servidor HTTP com *graceful shutdown*.
   - `internal/app/`: Composition Root explícito (monta `pgxpool`, `SessionVerifier`, `UseCases`, `chi.Mux` + `Huma v2` e `SeedRunner`, sem frameworks de DI por reflexão).
   - `internal/features/{lists,tasks}/`: mantém a separação limpa e familiar em **3 pacotes coesos**:
     - `domain/` — **100% puro** (zero `pgx`, zero `net/http`, zero `huma`, zero `firebase`): entidades `TodoList` / `TodoTask`, IDs tipados `ListId` / `TaskId` (`uuid.NewV7()`), enums fechados, invariantes e erros sentinela tipados (`DomainError`).
     - `usecase/` — casos de uso CQRS-lite injetando `*pgxpool.Pool` / `*sqlcgen.Queries` e `clock func() time.Time` diretamente (sem `IRepository` redundante nem fakes manuais emulando SQL/advisory locks).
     - `http/` — handlers/operações **Huma v2 + Chi**, structs DTO de Request/Response e tradução de `DomainError` para `ApiProblemDetails`.
   - `internal/features/auth/`: pacote coeso para sessão Firebase (`POST /api/auth/session`, `GET /api/auth/me`, `POST /api/auth/sign-out`) consumindo a interface `platform/auth.SessionVerifier` + `sqlcgen.Queries`.
   - `internal/platform/`: infraestrutura compartilhada **100% agnóstica de features** (`config/`, `db/`, `auth/`, `httpapi/`, `observability/`).
   - **Regras de dependência travadas pelo `depguard` no `golangci-lint` v2:** (1) `domain/` 100% puro (zero `pgx`, `sqlcgen`, `net/http`, `huma`, `firebase`); (2) zero import cruzado entre `internal/features/*`; (3) `internal/platform/` nunca importa `internal/features/` nem `internal/app/`; (4) `internal/features/*/http/` nunca importa `pgxpool` nem `sqlcgen` diretamente (sempre delega para `usecase/`).
2. **Frontend (`apps/web`) — Feature-Based estrito:**
   - `routes/` finos (orquestração de rota, loaders SSR `ensureQueryData`, search params e composição por slots).
   - `features/{home,demo,auth,lists,tasks}/(components/, hooks/, lib/, index.ts)`.
   - `shared/` (`api/` com `gen/` + `client.ts` + fachada `index.ts`, `components/`, `illustrations/`, `lib/`, `styles/`).
   - **Regras travadas pelo `dependency-cruiser`:** `no-cross-feature-imports`, `routes-only-import-feature-public-api`, `shared-is-feature-agnostic`, `features-consume-api-via-public-facade`, `no-radix-ui` e `no-circular`.

## Consequências

### Positivas
- Preserva 100% da clareza visual Feature-Based + `domain/` rigorosamente puro com código Go limpo, idiomático e sem overengineering.
- Fronteiras arquiteturais garantidas automaticamente no CI via `depguard` (`golangci-lint` v2) e `dependency-cruiser`.
- Navegação imediata de qualquer endpoint HTTP até o UseCase, o Domínio e a query SQL em `db/queries/`.

### Trade-offs e Pontos de Atenção
- Como `usecase/` chama `pgxpool`/`sqlcgen` diretamente, os testes de UseCases rodam como integração rápida contra `postgres-test` em `tmpfs` (RAM), enquanto `domain/` concentra os testes unitários puros.

## Valor Didático (Curso)
Mostra como aplicar Clean Architecture e Feature-Based de forma verdadeiramente idiomática em Go (`internal/`, pacotes coesos por feature, `domain/` puro, sem cerimônia Java-style) com guardiões automatizados.
