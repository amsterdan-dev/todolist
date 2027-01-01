# ADR-007: Clean Vertical Slices (Feature-Based Pragmático) em Go no Backend e Feature-Based no Frontend

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Queremos uma arquitetura fácil de navegar, idiomática em **Go 1.27** e **React / TanStack Start**, que preserve a clareza de **Feature-Based** e a pureza de domínio inspirada na **Clean Architecture**, sem importar burocracia artificial de OOP nem criar imports cruzados entre features, com fronteiras verificadas automaticamente no CI.

## Decisão
1. **Backend (`apps/api`) — Clean Vertical Slices idiomático em Go (1 módulo `go.mod`):**
   - `cmd/api/main.go`: ponto de entrada fino com dispatch CLI (`--migrate`, `--export-openapi`, `--seed`, `--healthcheck`) e servidor HTTP com *graceful shutdown*.
   - `internal/app/`: Composition Root explícito (monta `pgxpool`, `SessionVerifier`, `UseCases`, `chi.Mux` + `Huma v2` e `SeedRunner`, sem frameworks de DI por reflexão).
   - `internal/features/{lists,tasks}/`: mantém a separação limpa e familiar em **3 pacotes coesos**:
     - `domain/` — **100% puro** (zero `pgx`, zero `sqlcgen`, zero `net/http`, zero `huma`, zero `firebase`): entidades `TodoList` / `TodoTask`, enums fechados, invariantes e métodos comportamentais (reutilizando `ListID`, `TaskID` e `UserID` do pacote puro `internal/platform/domainid/` para garantir zero acoplamento entre `tasks` e `lists`).
     - `usecase/` — casos de uso CQRS-lite injetando `*pgxpool.Pool` / `*sqlcgen.Queries` e `clock func() time.Time` diretamente (sem `IRepository` redundante nem fakes manuais emulando SQL/advisory locks).
     - `http/` — handlers/operações **Huma v2 + Chi**, structs DTO de Request/Response e tradução de `domainerr.Error` para `ApiProblemDetails`.
   - `internal/features/auth/`: segue o mesmo padrão coeso (`usecase/` + `http/`, evitando exceções especiais na regra `http-uses-usecases-only`), gerenciando `POST /api/auth/session`, `GET /api/auth/me` e `POST /api/auth/sign-out` sobre `platform/auth.SessionVerifier` + `sqlcgen.Queries`.
   - `internal/platform/`: infraestrutura e tipos puros compartilhados **100% agnósticos de features** (`config/`, `domainerr/`, `domainid/`, `db/`, `auth/`, `httpapi/`, `observability/`).
   - **Regras de dependência travadas pelo `depguard` no `golangci-lint` v2:** (1) `domain-is-pure` (`list-mode: strict`, permitindo apenas `$gostd`, `github.com/google/uuid`, `internal/platform/domainerr` e `internal/platform/domainid`); (2) `no-cross-feature-imports`; (3) `platform-is-feature-agnostic`; (4) `http-uses-usecases-only` (`http/` nunca importa `pgxpool` nem `sqlcgen`).
2. **Frontend (`apps/web`) — Feature-Based estrito:**
   - `src/start.ts` (middleware global CSP nonce + headers), `src/router.tsx` (`setupRouterSsrQueryIntegration` + `ssr.nonce`) e `src/routes/` finos (orquestração de rota, loaders SSR `ensureQueryData`, search params e composição por slots).
   - `features/{home,demo,auth,lists,tasks}/(components/, hooks/, lib/, index.ts)`.
   - `shared/` (`api/` com `gen/` + `client.ts` + fachada `index.ts`, `components/`, `illustrations/`, `lib/`, `styles/`).
   - **Regras travadas pelo `dependency-cruiser`:** `no-cross-feature-imports`, `routes-only-import-feature-public-api`, `shared-is-feature-agnostic`, `features-consume-api-via-public-facade`, `no-radix-ui` e `no-circular`.

## Consequências

### Positivas
- `internal/platform/domainid/` permite que `tasks/domain` use `ListID` tipado sem jamais importar `lists/domain`, mantendo `no-cross-feature-imports` 100% intacta.
- Preserva 100% da clareza visual Feature-Based + `domain/` puro em Go idiomático.
- Fronteiras arquiteturais garantidas automaticamente no CI via `depguard` (`golangci-lint` v2) e `dependency-cruiser`.

### Trade-offs e Pontos de Atenção
- Como `usecase/` chama `pgxpool`/`sqlcgen` diretamente, os testes de UseCases rodam como integração rápida contra `postgres-test` em `tmpfs` (RAM), enquanto `domain/` concentra os testes unitários puros.

## Valor Didático (Curso)
Mostra como aplicar Clean Architecture e Feature-Based de forma verdadeiramente idiomática em Go (`internal/`, `domainid/` compartilhado sem acoplar features, `domain/` puro com `depguard` em `list-mode: strict`).
