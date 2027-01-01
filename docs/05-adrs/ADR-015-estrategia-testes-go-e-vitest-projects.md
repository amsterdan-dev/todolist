# ADR-015: Estratégia de Testes (`go test -race`, `postgres-test` + Emulator e Vitest Projects)

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Precisamos de uma suíte de testes rápida, confiável, 100% executável no Docker (sem Docker-in-Docker e sem exigir conta na nuvem), aproveitando o ferramental nativo do Go (`testing`, `-race` sobre glibc, `httptest`) e do Vite+ (`Vitest Projects` com `jsdom` configurado corretamente para `@base-ui/react`) para validar regras de domínio, SQL/concorrência real no PostgreSQL 18, fluxo Firebase Auth no emulador e interatividade de Base UI/Motion no frontend.

## Decisão
1. **Backend (`apps/api`) — `testing` stdlib + `go test -race` (glibc) + `httptest` + `postgres-test` (`tmpfs`):**
   - **Unitários (`internal/features/*/domain/*_test.go` e `internal/platform/domainid/*_test.go`):** table-driven tests puros em Go validando todas as invariantes de `TodoList`, `TodoTask`, `ListID`, `TaskID`, `CivilDate`, `Complete`/`Reopen` idempotentes e validação de bijeção do `Reorder` (zero banco, zero HTTP, zero mocks pesados).
   - **Cobertura seletiva travada no `domain/`:** gate no `./dev verify` e CI exigindo **≥ 95% de cobertura** nos pacotes `internal/features/*/domain` (`go test -race -coverprofile=...`), sem engessar camadas de cola/wire.
   - **Integração Real (`tests/integration/` ou build tag `integration`):** sobe o router completo Chi + Huma via `httptest.NewServer` contra **`postgres-test` (`postgres:18-alpine` em `tmpfs` no `compose.test.yaml`)**, usando um helper enxuto de limpeza `TRUNCATE users, lists, tasks CASCADE` entre casos (sem Testcontainers/DinD):
     - Valida CRUD completo (`GET /api/lists/{listId}`, `PUT` limpando `description`/`dueDate` para `null`, filtros `?status=&priority=`), tetos 200/500 no `Create`, **concorrência real no `Reorder` com goroutines paralelas + `-race`** (`pg_advisory_xact_lock` + `unnest` atualizando `updated_at`), `ON DELETE CASCADE`, `404` anti-enumeração, `422 VALIDATION_FAILED` + `application/problem+json`, redação de logs `log/slog` (buffer em memória cobrindo `Authorization`, `X-Serverless-Authorization`, `Cookie`, `todolist_session`, `DATABASE_URL`/`DATABASE_DIRECT_URL`), `/health/ready`, rate limit `429` (`Retry-After`) e `--seed` 2x idempotente.
     - Testes de auth usam `FakeSessionVerifier` para velocidade nos cenários de negócio **mais** suíte dedicada contra o **`firebase-auth` Emulator** (incluído também no `ci.yml`) validando `VerifyIDToken` (com `auth_time <= 5 min`), `SessionCookie`, `VerifySessionCookieAndCheckRevoked`, `RevokeRefreshTokens` e `POST /api/auth/sign-out` idempotente.
   - **Arquitetura travada no lint:** `golangci-lint` v2 (`depguard` em `list-mode: strict` no domínio) garante todas as fronteiras de pacotes automaticamente.
2. **Frontend (`apps/web`) — Vite+ (`pnpm exec vp test`) com Vitest Projects:**
   - **Projeto `unit` (Node):** testa lógica pura (filtros, classificação determinística timezone-safe de `dueDate`, helpers de reordenação, `error-messages.ts` — `ApiErrorCode`, `FirebaseAuthUiError`, `DemoLimitError`, 15 SVGs/6 cores), **`SameOriginProxy`** (allowlist de headers removendo `authorization`/`x-serverless-authorization`/`host`/`x-forwarded-*`/`x-client-ip`, anti-traversal, strip `content-encoding`/`content-length`, `getSetCookie()`, CSRF fail-closed separando rotas com body JSON vs 0-byte, `CLOUD_RUN_IAM_AUTH` single-flight, `TRUST_EDGE_PROXY` rightmost → `X-Client-IP`, `204`/`304`, `GET`/`HEAD` sem `duplex`, síntese `502/503/504`), **`localStorageWorkspaceRepository` da Demo** (TTL 7 dias, limites 5/20, JSON corrompido, fallback em memória sob erro de storage) e **`security-headers.ts`** (garantindo CSP por `APP_ENV` sem vazar `localhost:9099`/`ws://` fora de `development`, `COOP` e `robots.txt`).
   - **Projeto `ui` (`jsdom` + `@testing-library/react` + `@testing-library/user-event` + `@testing-library/jest-dom`, ou Vitest Browser Mode com Chromium):** usa **`jsdom`** como padrão (mais estável que `happy-dom` com portais e `data-ending-style` do `@base-ui/react`) com **`vitest.setup.ts`** fornecendo polyfills obrigatórios de **`Element.prototype.getAnimations = () => []`**, `ResizeObserver` e `matchMedia`. Testa `Tabs`, `Dialog`, `AlertDialog`, `Sheet`, `<Field>`, teclado/acessibilidade do `Motion Reorder`, `DemoAppFrame` e `401` redirect seguro.
   - Validação complementar contra o build Nitro standalone (`node .output/server/index.mjs`) garantindo SSR, nonce CSP, `APP_ENV=staging` e configuração runtime do Firebase sem `VITE_*`.
3. **E2E (Playwright em Docker):** registrado explicitamente como módulo bônus pós-v1.

## Consequências

### Positivas
- `go test -race` roda 100% estável sobre base Debian glibc (`golang:1.27-trixie`/`bookworm`).
- Testes de integração em `postgres:18-alpine` (`tmpfs`) + Firebase Auth Emulator rodam em poucos segundos e 100% offline tanto localmente quanto no CI.
- `jsdom` + polyfill `getAnimations` evita falhas crônicas em testes de componentes `@base-ui/react`.

### Trade-offs e Pontos de Atenção
- Suites de integração compartilham o banco `postgres-test` em `tmpfs` e limpam as tabelas de forma determinística antes de cada teste (sem `t.Parallel()` competindo na mesma tabela).

## Valor Didático (Curso)
Ensina a testar Go de forma verdadeiramente idiomática (*table-driven tests*, `go test -race`, `httptest`, concorrência real com goroutines e emulador offline) combinado a Vitest Projects (`unit` Node + `ui` `jsdom` com polyfills para Base UI).
