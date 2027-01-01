# ADR-015: Estratégia de Testes (`go test -race`, `postgres-test` + Emulator e Vitest Projects)

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Precisamos de uma suíte de testes rápida, confiável, 100% executável no Docker (sem Docker-in-Docker e sem exigir conta na nuvem), aproveitando o excelente ferramental nativo do Go (`testing`, `-race`, `httptest`) e do Vite+ (`Vitest Projects`) para validar regras de domínio, SQL/concorrência real no PostgreSQL 18, fluxo Firebase Auth no emulador e interatividade de Base UI/Motion no frontend.

## Decisão
1. **Backend (`apps/api`) — `testing` stdlib + `go test -race` + `httptest` + `postgres-test` (`tmpfs`):**
   - **Unitários (`internal/features/*/domain/*_test.go`):** table-driven tests puros em Go validando todas as invariantes de `TodoList`, `TodoTask`, `ListID`, `TaskID`, `CivilDate`, `Complete`/`Reopen` idempotentes e validação de bijeção do `Reorder` (zero banco, zero HTTP, zero mocks pesados).
   - **Cobertura seletiva travada no `domain/`:** gate no `./dev verify` e CI exigindo **≥ 95% de cobertura** nos pacotes `internal/features/*/domain` (`go test -race -coverprofile=...`), sem engessar camadas de cola/wire.
   - **Integração Real (`tests/integration/` ou build tag `integration`):** sobe o router completo Chi + Huma via `httptest.NewServer` contra **`postgres-test` (`postgres:18-alpine` em `tmpfs` no `compose.test.yaml`)**, usando um helper enxuto de limpeza `TRUNCATE users, lists, tasks CASCADE` entre casos (sem Testcontainers/DinD):
     - Valida CRUD completo (`PUT` limpando `description`/`dueDate`), tetos 200/500 no `Create`, **concorrência real no `Reorder` com goroutines paralelas + `-race`** (`pg_advisory_xact_lock` + `unnest` atualizando `updated_at`), `ON DELETE CASCADE`, `404` anti-enumeração, redação de logs `log/slog` (buffer em memória), `/health/ready`, rate limit `429` e `--seed` 2x idempotente.
     - Testes de auth usam `FakeSessionVerifier` para velocidade nos cenários de negócio **mais** suíte dedicada contra o **`firebase-auth` Emulator** validando `VerifyIDToken`, `SessionCookie`, `VerifySessionCookieAndCheckRevoked` e `RevokeRefreshTokens` de ponta a ponta.
   - **Arquitetura travada no lint:** `golangci-lint` v2 (`depguard`) garante todas as fronteiras de pacotes automaticamente.
2. **Frontend (`apps/web`) — Vite+ (`pnpm exec vp test`) com Vitest Projects:**
   - **Projeto `unit` (Node):** testa lógica pura (filtros, classificação timezone-safe de `dueDate`, helpers de reordenação, `error-messages.ts` — `ApiErrorCode`, `FirebaseAuthUiError`, `DemoLimitError`, 15 SVGs/6 cores), **`SameOriginProxy`** (allowlist, anti-traversal, remoção de `content-encoding`/`content-length`, `getSetCookie()`, CSRF fail-closed `Origin` + `Sec-Fetch-Site` + MIME + body vazio, `TRUST_EDGE_PROXY`, injeção de token IAM Cloud Run, síntese `502/503/504`), **`localStorageWorkspaceRepository` da Demo** (TTL 7 dias, limites 5/20, JSON corrompido) e headers de segurança (`CSP` + `robots.txt`).
   - **Projeto `ui` (`@testing-library/react` + `@testing-library/user-event` + `@testing-library/jest-dom` + `happy-dom`, ou Vitest Browser Mode com Chromium):** testa fluxos reais de componentes Base UI (`Tabs`, `Dialog`, `AlertDialog`, `Sheet`, `<Field>`), controles de teclado/acessibilidade do `Motion Reorder` e `DemoAppFrame`.
   - Validação complementar contra o build Nitro standalone (`node .output/server/index.mjs`) garantindo SSR, `APP_ENV=staging` e configuração runtime do Firebase sem `VITE_*`.
3. **E2E (Playwright em Docker):** registrado explicitamente como módulo bônus pós-v1.

## Consequências

### Positivas
- `go test -race` detecta *data races* reais em concorrência sem custo extra de ferramentas.
- Testes de integração em `postgres:18-alpine` (`tmpfs`) + Firebase Auth Emulator rodam em poucos segundos e 100% offline.
- Fecha a lacuna de testes de componentes acessíveis Base UI no frontend.

### Trade-offs e Pontos de Atenção
- Suites de integração compartilham o banco `postgres-test` em `tmpfs` e limpam as tabelas de forma determinística antes de cada teste (sem `t.Parallel()` competindo na mesma tabela).

## Valor Didático (Curso)
Ensina a testar Go de forma verdadeiramente idiomática (*table-driven tests*, `go test -race`, `httptest`, testes reais de concorrência em PostgreSQL e emulador offline) combinado a Vitest Projects no frontend.
