# ADR-018: Documentação Contínua, Plano Didático em 3 Ciclos e Execução em 13 Subetapas Sem Retrabalho

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Projetos que nascem sem documentação viva acumulam conhecimento tácito difícil de manter por humanos e agentes de IA. Além disso, para funcionar bem como curso e caber com folga em sessões curtas de desenvolvimento (janelas de tokens de ~5h), a implementação precisa ser fatiada em entregas verticais definitivas — nascendo já com **Clean Architecture, Feature-Based, DDD irrestritos e mutation testing multi-camada desde a Etapa 1**, sem código descartável.

## Decisão
1. **Documentação como Cidadã de Primeira Classe:**
   - Toda decisão arquitetural nova gera ou atualiza um ADR em `docs/05-adrs/`.
   - **Regra de propagação obrigatória para novos erros de domínio:** todo erro novo exige atualização em `internal/features/<f>/domain/errors.go` (ou `internal/shared/domainerr`), registro em `internal/app/error_catalog.go` (verificado por `TestApiErrorCodeCatalogComplete`), atualização de [`docs/error-codes.md`](../error-codes.md), regeneração de `contracts/openapi.json` → `apps/web/src/shared/api/gen/` e tradução pt-BR em `apps/web/src/features/<f>/ui/*-error-messages.ts` (ou `shared/i18n/common-error-messages.ts`) agregada em **`apps/web/src/app/error-catalog.ts`** (`satisfies Record<ApiErrorCode, string>`) no mesmo PR.
   - `AGENTS.md` concentra as regras invioláveis e os pontos de entrada; [`docs/go-para-devs-ts.md`](../go-para-devs-ts.md) apoia quem vem de TypeScript a dominar Go 1.27, Clean Arch + DDD, `tx.Transactor`, `sqlc`, Huma v2 e `gremlins`.
2. **Trilha Didática em 3 Ciclos (*Vertical Slice First*, Sem Retrabalho):**
   - **Ciclo 1 (Etapas 1–2):** fundação Docker-first (Postgres 18, Firebase Auth Emulator com `firebase.json`, `go.work`, `dev.Dockerfile` glibc com `gremlins@v0.10.0`, **Gate de PoC já na 1.2** provando `depguard`, `dependency-cruiser`, `gremlins`, `StrykerJS` + `vitest.stryker.config.ts` e `test:ssr`) + `tx.Transactor` + Bounded Context `auth` + **fatia vertical definitiva de `Lists`** ponta a ponta com portas segregadas (`ListRepository`), `zeroTaskCountsReader` temporário no Composition Root (substituído na 3.1 sem editar `lists/`) e mutação multi-camada.
   - **Ciclo 2 (Etapas 3–4):** **fatia vertical definitiva de `Tasks`** (`ListOwnershipChecker` + `taskCountsAdapter` sem cross-feature import nem cross-table SQL) + login social Google/GitHub via ACL + hardening de produção + 4 fitness functions + direção visual *CSS Awards* + **15 SVGs 2D autorais** + **Demo interativa completa na Home (`/`)** composta em `src/app/demo/`.
   - **Ciclo 3 (Etapa 5):** governança Git (Ruleset cobrindo os 6 jobs do `ci.yml` incluindo `api-mutation` e `web-mutation` + `schedule` semanal), Docker de produção mínimo (`distroless` Go + Nitro standalone sem ferramentas de teste/mutação), GHCR, Cloud Run Jobs (`--migrate`), homologação `staging` (Neon branch `staging`) e promoção imutável por digest `@sha256:...` para `production` (Neon branch `main`).
3. **Execução em 13 Subetapas (`1.1` a `5.2`) com Diário Obrigatório:**
   - Cada subetapa corresponde a 1 branch tipada, 1 Pull Request (Squash merge), 1 tag `aula-XX-YY` e atualização obrigatória em [`docs/10-progresso-das-etapas.md`](../10-progresso-das-etapas.md) com entregas, validações e próximo passo exato.

## Consequências

### Positivas
- Elimina qualquer retrabalho arquitetural ou de testes: Clean Arch, DDD e mutation testing nascem provados no Gate de PoC da Subetapa 1.2 e crescem organicamente até a 5.2.
- Retomada imediata entre sessões sem precisar reler todo o repositório.
- Alinhamento 1:1 entre commits/tags Git, plano do curso e definição de pronto (DoD).

### Trade-offs e Pontos de Atenção
- Exige disciplina para atualizar o diário de progresso, `.gremlins.yaml` e a documentação em todo PR que mude escopo, features ou contratos.

## Valor Didático (Curso)
Ensina engenharia sustentável de nível sênior: ADRs vivos, planejamento *Vertical Slice First* sem código descartável, propagação travada de contratos/erros e documentação contínua que acompanha o código real.
