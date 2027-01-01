# ADR-010: Qualidade Automatizada, 15 Regras `depguard` (`golangci-lint` v2), 20 Regras `dependency-cruiser`, Fitness Functions e Mutação

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Clean Architecture, Feature-Based e DDD só permanecem íntegros ao longo do tempo quando são **verificados mecanicamente em todo commit e PR**. Ao mesmo tempo, cobertura de linha sozinha pode esconder testes fracos. Precisamos de guardiões estáticos sem furos (`golangci-lint` v2 com `depguard`, `dependency-cruiser`, Oxlint `vp check`), **fitness functions** executáveis e **mutation testing multi-camada** (`gremlins` + `StrykerJS`) rodando no `./dev verify` e no CI.

## Decisão
1. **Backend (`apps/api`) — `golangci-lint` v2 (`v2.16.0` binário oficial + `GOWORK=off`, 15+ Regras `depguard`) + `architecture_test.go` + `sqlc` + `gremlins`:**
   - **`.golangci.yaml` (`version: "2"`):** schema v2 oficial executado com **`GOWORK=off golangci-lint fmt --diff`** e **`GOWORK=off golangci-lint run`** (binário oficial `golangci/golangci-lint:v2.16.0`, obrigatório `>= v2.15.0` para Go 1.27), `formatters.enable: [gofmt, goimports]`, `linters.settings` e `linters.exclusions.rules`.
   - **Linters ativos:** `errcheck`, `govet` (`nilness`/`unusedwrite`), `staticcheck`, `unused`, `ineffassign`, **`gosec`**, **`errorlint`** (`errors.Is`/`errors.As`/`%w`), `revive`, `misspell`, `cyclop` (máx. 10), `funlen` (45/30 linhas fora de testes/gerados), **`exhaustive`** (`default-signifies-exhaustive: false`), **`nilerr`**, **`bodyclose`**, **`noctx`** e **`depguard`**.
   - **Regras `depguard` executáveis (TODOS os globs `files:` com prefixo `**/` e `{**/,}*.go`, ex.: `**/internal/features/*/domain/{**/,}*.go` — validado em `architecture_test.go` e teste negativo na PoC da 1.2; NUNCA desabilitadas em `*_test.go` nem `sqlcgen/`!):**
     - **`list-mode: strict` (Anéis 1 e 2 — núcleo 100% puro):**
       1. `shared-domainerr-pure` (apenas `$gostd`);
       2. `shared-domainid-pure` (apenas `$gostd`, `github.com/google/uuid`, `shared/domainerr`);
       3. `shared-clock-tx-pure` (apenas `$gostd`);
       4. `shared-authctx-pure` (apenas `$gostd`, `shared/domainid`);
       5. `domain-is-pure` (em `internal/features/*/domain/`: apenas `$gostd`, `shared/domainid`, `shared/domainerr` — **zero** `google/uuid` direto, `pgx`, `sqlc`, `chi`, `huma`, `firebase`, `net/http`, `usecase`, `infra`, `platform`, `app` ou outras features);
       6. `usecase-auth-pure`, `usecase-lists-pure`, `usecase-tasks-pure` (em `internal/features/<f>/usecase/`: apenas `$gostd`, próprio `<f>/domain`, `shared/{domainid,domainerr,clock,tx}` — **zero** `pgx`, `sqlc`, `net/http`, `huma`, `chi`, `firebase`, `authctx`, `infra`, `platform`, `app` ou outras features).
     - **`list-mode: lax` (Anel 3 — isolamento de features e adaptadores):**
       7. `feature-auth-isolation`, `feature-lists-isolation`, `feature-tasks-isolation` (proíbe importar qualquer outra `internal/features/<outra>` ou `internal/app`);
       8. `infra-http-isolation` (proíbe importar `domain/`, `infra/postgres`, `infra/firebase`, `platform/db`, `shared/tx`, `pgx`, `sqlcgen`, `firebase`);
       9. `infra-postgres-isolation` (proíbe importar `usecase/`, `infra/http`, `infra/firebase`, `platform/httpapi`, `shared/authctx`, `huma`, `chi`, `firebase`);
       10. `infra-firebase-isolation` (proíbe importar `usecase/`, `infra/postgres`, `infra/http`, `platform/db`, `platform/httpapi`, `pgx`, `sqlcgen`);
       11. `platform-is-feature-agnostic` (proíbe `internal/features/`, `internal/app/`, `firebase.google.com/go/v4`), mais `platform-db-no-http` e `platform-httpapi-no-db`.
   - **4 Fitness Functions em `internal/app/architecture_test.go`:**
     1. `TestEveryFeatureHasDepguardRules` (toda nova pasta em `internal/features/` exige regras `usecase-<f>-pure` e `feature-<f>-isolation` no `.golangci.yaml`);
     2. `TestEveryFeatureHasGremlinsPackageThreshold` (toda feature exige seus pacotes registrados sob `unleash.packages` em `.gremlins.yaml`);
     3. `TestSQLQueriesRespectFeatureTableOwnership` (garante que `auth.sql` toque apenas `users`, `lists.sql` apenas `lists` e `tasks.sql` apenas `tasks`);
     4. `TestApiErrorCodeCatalogComplete` (garante que `internal/app/error_catalog.go` inclui todos os códigos de `shared/domainerr`, `authdomain`, `listsdomain`, `tasksdomain` e `httpapi.EdgeErrorCodes()`).
   - **Sincronia de `sqlc`:** validada via **`sqlc generate && git diff --exit-code apps/api/internal/features/`** no `./dev verify` e no CI.
   - **Isenções de estilo em `linters.exclusions.rules`:** `sqlcgen/**` e `*_test.go` ficam isentos apenas de regras de estilo/tamanho (`funlen`/`cyclop`), **nunca** de `depguard`.
2. **Frontend (`apps/web`) — Vite+ (`pnpm exec vp check`), 20 Regras `dependency-cruiser` e `StrykerJS`:**
   - **Vite+ (`vp` MIT pinado no `package.json`, executado via `pnpm exec vp`):** **`vp check`** configurado em `vite.config.ts` (`defineConfig` de `vite-plus`, `lint.options: { typeAware: true, typeCheck: true }`) executando formatação, lint *type-aware* e *type-check* em uma passada:
     - Regras base: `no-explicit-any`, `no-floating-promises`, `consistent-type-imports`, `no-console`, `eqeqeq`, `curly`, **`no-restricted-imports`** (garante `m` de `motion/react-m` fora dos módulos de `Reorder`).
     - **Blindagem DDD funcional e XSS no `vite.config.ts` (`lint.overrides` + `oxlint-plugin-eslint`):** **`no-restricted-globals`** (`window`, `document`, `localStorage`, `sessionStorage`, `fetch`) em `shared/kernel/**`, `features/*/domain/**` e `features/*/application/**`; como o Oxlint não possui `no-restricted-syntax` nativo em Rust, registramos **`oxlint-plugin-eslint`** em `jsPlugins: [{ name: 'eslint-js', specifier: 'oxlint-plugin-eslint' }]` usando **`eslint-js/no-restricted-syntax`** para proibir `new Date()` e `crypto.randomUUID()` em `shared/kernel/**` e `features/*/domain/**`, `ClassDeclaration` em `src/features/**` e **`dangerouslySetInnerHTML`** em `apps/web/src/**` (comprovado com teste negativo no Gate de PoC da Subetapa 1.3).
     - **Componentização pragmática:** `max-lines` (**150**), `max-lines-per-function` (**80** em `.tsx`, **40** em `.ts`, `skipBlankLines`/`skipComments`), `max-depth: 2` e `max-params: 4` em todo código de aplicação (`routes/`, `app/`, `features/`, `shared/kernel/`, `shared/server/`, `shared/api/client.ts`, `shared/i18n/`, `shared/lib/`).
     - **Isentos de `max-lines` E `max-lines-per-function` via `lint.overrides`:** **`shared/components/ui/**`** (mantendo `max-depth: 2` e proibição de `sidebar.tsx`), **`shared/illustrations/**`** (15 SVGs 2D autorais), **`**/*.spec.{ts,tsx}`**, **`src/test/**`**, **`tests/ssr/**`** e **`scripts/**`**.
     - **Ignorados em `lint.ignorePatterns` E `fmt.ignorePatterns`:** **`src/shared/api/gen/**`** e **`src/routeTree.gen.ts`**.
   - **20 Regras pnpm-safe no `apps/web/.dependency-cruiser.cjs` (`pnpm run check:arch`):** configurado com `doNotFollow: { path: 'node_modules' }`, `tsConfig: { fileName: './tsconfig.json' }` (sem `preserveSymlinks`) e regex pnpm-safe `(?:/|^)node_modules/(?:\.pnpm/[^/]+/node_modules/)?(?:@radix-ui/|firebase/|@tanstack/react-router)` nas regras de pacotes npm (comprovado com teste negativo na PoC da 1.3):
     `shared-kernel-is-pure`, `feature-domain-is-pure`, `feature-application-no-infra-or-api`, `feature-infra-boundaries`, `feature-ui-no-infra-or-api`, `feature-public-api-no-infra`, `no-cross-feature-imports`, `features-never-depend-on-routes-or-app`, `no-router-in-features`, `routes-only-import-feature-public-api`, `app-only-import-feature-public-or-infra-entry`, `shared-is-feature-agnostic`, `features-consume-api-via-public-facade`, `only-infra-and-app-consume-shared-api`, `no-server-only-in-client-layers`, `shared-ui-and-illustrations-boundaries`, `no-direct-firebase-outside-auth-infra`, `no-radix-ui`, `no-test-code-in-production` e `no-circular`.
3. **Mutation Testing como Guardião de Qualidade (`./dev verify` e CI):**
   - `go-gremlins/gremlins@v0.10.0` no Backend e `StrykerJS v10.x` + `check-mutation-thresholds.mjs` no Frontend integram o `./dev verify` e os jobs obrigatórios do `ci.yml` ([ADR-015](./ADR-015-estrategia-testes-go-e-vitest-projects.md)).

## Consequências

### Positivas
- Impossível violar Clean Architecture, Feature-Based, DDD ou autonomia de tabelas SQL silenciosamente — nem mesmo ao criar novas features.
- Regras `depguard` ativas até em `*_test.go` impedem testes unitários de vazar acoplamento de infraestrutura.
- Isenções explícitas em `ui/**` e `illustrations/**` preservam a ergonomia do shadcn Base UI e a riqueza dos 15 SVGs.

### Trade-offs e Pontos de Atenção
- Criar uma nova feature exige registrá-la no `.golangci.yaml` (`depguard`) e `.gremlins.yaml` (`packages:`), lembrado imediatamente por `internal/app/architecture_test.go`.

## Valor Didático (Curso)
Ensina governança arquitetural de nível staff/sênior: 15 regras `depguard` em `golangci-lint` v2, 4 fitness functions Go, 20 regras `dependency-cruiser`, AST guards (`no-restricted-syntax`/`globals`) no Oxlint e mutation testing travado no pipeline.
