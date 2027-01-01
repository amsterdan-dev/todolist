# ADR-018: Documentação Contínua, Plano Didático em 3 Ciclos e Execução em 13 Subetapas Sem Retrabalho

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Projetos que nascem sem documentação viva acumulam conhecimento tácito difícil de manter por humanos e agentes de IA. Além disso, para funcionar bem como curso e caber com folga em sessões curtas de desenvolvimento (janelas de tokens de ~5h), a implementação precisa ser fatiada em entregas verticais definitivas — sem construir código descartável em uma subetapa para reescrevê-lo na seguinte.

## Decisão
1. **Documentação como Cidadã de Primeira Classe:**
   - Toda decisão arquitetural nova gera ou atualiza um ADR em `docs/05-adrs/`.
   - Todo erro de domínio novo atualiza `docs/error-codes.md`, `ApiErrorCode` (exportado para `contracts/openapi.json` → `src/shared/api/gen/`) e `apps/web/src/shared/lib/error-messages.ts` no mesmo PR.
   - `AGENTS.md` concentra as regras invioláveis e os pontos de entrada; [`docs/go-para-devs-ts.md`](../go-para-devs-ts.md) apoia quem vem de TypeScript a dominar Go 1.27 + Chi + `sqlc` + Huma v2.
2. **Trilha Didática em 3 Ciclos (*Vertical Slice First*, Sem Retrabalho):**
   - **Ciclo 1 (Etapas 1–2):** fundação Docker-first (Postgres 18, Firebase Auth Emulator com `firebase.json`, `go.work`, `dev.Dockerfile` glibc multi-target, Gate de PoC + `GET /api/health`) + Auth Firebase BFF + **fatia vertical definitiva de `Lists`** ponta a ponta na tela (já com `domain/` puro, `domainid/`, `sqlc`, `Huma v2` `422`/`PUT`, teto 200 e `Reorder` concorrente).
   - **Ciclo 2 (Etapas 3–4):** **fatia vertical definitiva de `Tasks`** + login social Google/GitHub via Firebase + hardening de produção + direção visual *CSS Awards* + **15 SVGs 2D autorais** + **Demo interativa completa na Home (`/`)**.
   - **Ciclo 3 (Etapa 5):** governança Git, Docker de produção mínimo (`distroless` Go + Nitro standalone), CI/CD com Emulator, GHCR, Cloud Run Jobs (`--migrate`), homologação `staging` (Neon branch `staging`) e promoção imutável por digest `@sha256:...` para `production` (Neon branch `main`).
3. **Execução em 13 Subetapas (`1.1` a `5.2`) com Diário Obrigatório:**
   - Cada subetapa corresponde a 1 branch tipada, 1 Pull Request (Squash merge), 1 tag `aula-XX-YY` e atualização obrigatória em [`docs/10-progresso-das-etapas.md`](../10-progresso-das-etapas.md) com entregas, validações e próximo passo exato.

## Consequências

### Positivas
- Elimina o retrabalho de construir um CRUD raso na Etapa 2 para reescrevê-lo na Etapa 3 — cada tag `aula-XX-YY` entrega código definitivo.
- Retomada imediata entre sessões sem precisar reler todo o repositório.
- Alinhamento 1:1 entre commits/tags Git, plano do curso e definição de pronto (DoD).

### Trade-offs e Pontos de Atenção
- Exige disciplina para atualizar o diário de progresso e a documentação em todo PR que mude escopo ou contratos.

## Valor Didático (Curso)
Ensina engenharia sustentável: ADRs vivos, planejamento *Vertical Slice First* sem código descartável e documentação contínua que acompanha o código real.
