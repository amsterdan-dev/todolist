# ADR-010: Qualidade Automatizada, `golangci-lint` v2 (`depguard`), Vite+ (`vp check`) e `dependency-cruiser`

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Arquitetura limpa e código modular degradam rapidamente quando dependem apenas de revisão manual. Ao mesmo tempo, regras dogmáticas que lutam contra o ecossistema (como limites rígidos de linhas em código gerado ou componentes `shadcn/ui`) criam ruído sem agregar valor. Precisamos de guardiões automatizados calibrados no backend Go e no frontend TypeScript rodando em `./dev verify` e no CI.

## Decisão
1. **Backend (`apps/api`) — `golangci-lint` v2 + `depguard` + `gofmt` + `sqlc`:**
   - **`.golangci.yaml` (`version: "2"`):** ativa linters essenciais de produção (`errcheck`, `govet` com `nilness`/`unusedwrite`, `staticcheck`, `unused`, `ineffassign`, **`gosec`** para segurança, **`errorlint`** exigindo `errors.Is`/`errors.As`/`%w`, `revive`, `misspell`, `cyclop` e `funlen` calibrado em ~45 linhas fora de testes/código gerado).
   - **Guardião de arquitetura embutido (`depguard`):** trava automaticamente no lint as 4 fronteiras do [ADR-007](./ADR-007-arquitetura-clean-vertical-slices-feature-based.md):
     1. `internal/features/*/domain/` 100% puro (bloqueia `pgx`, `sqlcgen`, `net/http`, `huma`, `firebase`);
     2. Zero import cruzado entre `internal/features/{auth,lists,tasks}/`;
     3. `internal/platform/` nunca importa `internal/features/` nem `internal/app/`;
     4. `internal/features/*/http/` não importa `pgxpool` nem `sqlcgen` diretamente (passa sempre pelo `usecase/`).
   - **Formatação e geração determinística:** `gofmt` / `goimports` + `sqlc diff` / verificação no CI garantindo que `internal/platform/db/sqlcgen/` está sincronizado com `db/migrations/` e `db/queries/`.
   - **Isenções de tamanho:** `internal/platform/db/sqlcgen/**` (código gerado pelo `sqlc`) e arquivos `*_test.go`.
2. **Frontend (`apps/web`) — Vite+ (`vp check`), `dependency-cruiser` e Componentização Pragmática:**
   - **Vite+ (`vp` MIT pinado no `package.json`, executado via `pnpm exec vp`):** comando canônico **`vp check`** (configurado em `vite.config.ts` via `defineConfig` de `vite-plus` com `lint.options: { typeAware: true, typeCheck: true }`) executando formatação, lint *type-aware* e *type-check* em uma única passada (`no-explicit-any`, `no-floating-promises`, `consistent-type-imports`, `no-console`, `eqeqeq`, `curly`).
   - **Limites claros de componentização com isenções onde faz sentido ter mais linhas:**
     - **Obrigatório em todo código de aplicação (`routes/`, `features/`, `shared/lib/`, `shared/api/client.ts`):** ≤ **150 linhas/arquivo**, ≤ **80 linhas/função (`.tsx`)**, ≤ **40 linhas/função (`.ts`)**, `max-depth: 2` e `max-params: 4`.
     - **Isentos do teto de 150 linhas/arquivo:** **`shared/components/ui/**`** (preserva o fluxo oficial do `shadcn add` sobre Base UI mantendo `max-depth: 2` e proibição de `sidebar.tsx`), **`shared/illustrations/**`** (15 ilustrações 2D SVG autorais), **`shared/api/gen/**`**, `routeTree.gen.ts` e arquivos de teste.
   - **`dependency-cruiser`:** garante `no-cross-feature-imports`, `routes-only-import-feature-public-api`, `shared-is-feature-agnostic`, `features-consume-api-via-public-facade`, `no-radix-ui` e `no-circular`.

## Consequências

### Positivas
- Uma única ferramenta rápida no backend (`golangci-lint` v2) cobre estilo, segurança (`gosec`), erros (`errorlint`) e arquitetura (`depguard`), com integração instantânea no Zed e VS Code.
- Mantém features e rotas frontend altamente componentizadas sem sabotar `shadcn/ui` nem empobrecer os 15 SVGs autorais.

### Trade-offs e Pontos de Atenção
- Regras do `depguard` precisam ser mantidas sincronizadas caso uma nova feature seja adicionada no futuro.

## Valor Didático (Curso)
Ensina **fitness functions** executáveis nas duas linguagens: `golangci-lint` v2 + `depguard` no Go e `vp check` + `dependency-cruiser` no TypeScript.
