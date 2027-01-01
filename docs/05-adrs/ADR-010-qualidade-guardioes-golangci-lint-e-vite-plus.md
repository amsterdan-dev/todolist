# ADR-010: Qualidade Automatizada, `golangci-lint` v2 (`depguard`), Vite+ (`vp check`) e `dependency-cruiser`

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Arquitetura limpa e código modular degradam rapidamente quando dependem apenas de revisão manual. Ao mesmo tempo, regras dogmáticas ou configurações incompletas de linters criam falsos erros em código gerado ou componentes `shadcn/ui`. Precisamos de guardiões automatizados com schemas reais e calibrados rodando em `./dev verify` e no CI.

## Decisão
1. **Backend (`apps/api`) — `golangci-lint` v2 (schema oficial v2) + `depguard` + `sqlc`:**
   - **`.golangci.yaml` (`version: "2"`):** usa explicitamente o schema v2 com `linters.settings`, `linters.exclusions.rules` e bloco de topo **`formatters.enable: [gofmt, goimports]`** (verificado via `golangci-lint fmt --diff`).
   - **Linters ativos:** `errcheck`, `govet` (`nilness`/`unusedwrite`), `staticcheck`, `unused`, `ineffassign`, **`gosec`**, **`errorlint`** (`errors.Is`/`errors.As`/`%w`), `revive`, `misspell`, `cyclop`, `funlen` (~45 linhas fora de testes/gerados) e **`depguard`**.
   - **Guardião de arquitetura embutido (`linters.settings.depguard.rules`):**
     1. **`domain-is-pure` (`list-mode: strict`):** permite exclusivamente `["$gostd", "github.com/google/uuid", "<mod>/internal/platform/domainerr", "<mod>/internal/platform/domainid"]` dentro de `internal/features/*/domain/`.
     2. **`no-cross-feature-imports` (`list-mode: lax`):** bloqueia qualquer import de `internal/features/<outra-feature>`.
     3. **`platform-is-feature-agnostic` (`list-mode: lax`):** bloqueia imports de `internal/features/` e `internal/app/` dentro de `internal/platform/`.
     4. **`http-uses-usecases-only` (`list-mode: lax`):** bloqueia `pgxpool` e `internal/platform/db/sqlcgen` dentro de `internal/features/*/http/` (incluindo `auth`, que segue `auth/http` → `auth/usecase`).
   - **Sincronia de `sqlc`:** validada via **`sqlc generate && git diff --exit-code apps/api/internal/platform/db/sqlcgen/`** no `./dev verify` e no CI.
   - **Isenções em `linters.exclusions.rules`:** `internal/platform/db/sqlcgen/**` e arquivos `*_test.go`.
2. **Frontend (`apps/web`) — Vite+ (`pnpm exec vp check`), `dependency-cruiser` e Componentização Pragmática:**
   - **Vite+ (`vp` MIT pinado no `package.json`, executado via `pnpm exec vp`):** comando canônico **`vp check`** configurado em `vite.config.ts` (`defineConfig` de `vite-plus`, `lint.options: { typeAware: true, typeCheck: true }`) executando formatação, lint *type-aware* e *type-check* em uma única passada (`no-explicit-any`, `no-floating-promises`, `consistent-type-imports`, `no-console`, `eqeqeq`, `curly` e **`no-restricted-imports`** garantindo imports de `m` via `motion/react-m` fora dos módulos de `Reorder`).
   - **Limites claros de componentização com `lint.overrides` e `ignorePatterns` completos:**
     - **Ativados explicitamente em todo código de aplicação (`routes/`, `features/`, `shared/lib/`, `shared/api/client.ts`):** `max-lines` (**150**), `max-lines-per-function` (**80** em `.tsx`, **40** em `.ts`, com `skipBlankLines: true, skipComments: true`), `max-depth: 2` e `max-params: 4`.
     - **Isentos de `max-lines` E `max-lines-per-function` via `lint.overrides`:** **`shared/components/ui/**`** (preserva o fluxo oficial do `shadcn add` Base UI mantendo `max-depth: 2` e proibição de `sidebar.tsx`) e **`shared/illustrations/**`** (15 ilustrações 2D SVG autorais ricas).
     - **Ignorados em `lint.ignorePatterns` E `fmt.ignorePatterns`:** **`src/shared/api/gen/**`** e **`src/routeTree.gen.ts`** (além de isenção de tamanho para testes `*.spec.ts`/`*.spec.tsx`).
   - **`dependency-cruiser`:** garante `no-cross-feature-imports`, `routes-only-import-feature-public-api`, `shared-is-feature-agnostic`, `features-consume-api-via-public-facade`, `no-radix-ui` e `no-circular`.

## Consequências

### Positivas
- Uma única ferramenta rápida no backend (`golangci-lint` v2) cobre formatação, estilo, segurança (`gosec`), erros (`errorlint`) e arquitetura (`depguard` em `list-mode: strict` no domínio).
- `lint.overrides` desligando tanto `max-lines` quanto `max-lines-per-function` em `ui/` e `illustrations/` evita bloqueios artificiais mantendo o rigor total em `routes/` e `features/`.

### Trade-offs e Pontos de Atenção
- Regras do `depguard` e `ignorePatterns` precisam permanecer sincronizadas caso novos diretórios gerados ou features sejam adicionados.

## Valor Didático (Curso)
Ensina **fitness functions** executáveis nas duas linguagens com configurações reais de produção: `golangci-lint` v2 (`depguard` + `formatters`) no Go e `vp check` (`overrides` + `no-restricted-imports`) + `dependency-cruiser` no TypeScript.
