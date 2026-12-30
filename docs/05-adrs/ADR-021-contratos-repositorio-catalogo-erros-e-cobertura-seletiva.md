# ADR-021: Contratos de Repositório, Catálogo Vivo de Erros, Cobertura Seletiva e Smoke Test de Produção

- **Status:** Aceito
- **Data:** 2026-12-29

> **Nota de evolução:** Complementado por [ADR-023](./ADR-023-value-objects-seletivos-stryker-e-cd-ghcr-railway.md) e [ADR-024](./ADR-024-ambiente-homologacao-staging-e-promocao-producao.md) (smoke test completo no `cd.yml` com `node dist/db/migrate.js`, `api` + `web`).

## Contexto
Testes unitários com repositórios *in-memory* só são confiáveis se o fake se comportar igual ao PostgreSQL real. Da mesma forma, catálogos de códigos de erro na documentação costumam ficar obsoletos rapidamente, e imagens Docker podem construir com sucesso mas falhar ao subir em produção.

## Decisão

### 1. Testes de Contrato de Repositório (*Repository Contract Tests*)
Cada porta de repositório (`ListRepository`, `TaskRepository`) terá uma suíte de contrato (`*.contract.ts`) executada contra a implementação *in-memory* e contra Drizzle/PostgreSQL (`postgres-test`), recebendo callback `seedTask` para validar a projeção `ListSummary`.

### 2. Catálogo Vivo de Códigos de Erro Verificado por Teste (`docs/error-codes.md`)
- Todos os erros de domínio herdam de `DomainError` com `readonly code` estável em `UPPER_SNAKE_CASE`, declarados via `.errors(...)` em `packages/contracts` (exportando `ApiErrorCode`) e documentados nas **Seções 1–3** de [`docs/error-codes.md`](../error-codes.md).
- Um teste automatizado no `vp test` verifica sincronia 1:1 das **Seções 1–3** (15 erros de domínio em `*.error.ts`) com `.errors(...)` nos contratos, o mapa em `infra/http/` e a tabela de `docs/error-codes.md`; a cobertura pt-BR em `error-messages.ts` é travada em compilação via `Record<ApiErrorCode, string>`.

### 3. Meta de Cobertura Seletiva (`vp test`)
- Travar no `vite.config.ts` thresholds objetivos de **95%** (lines, functions, statements) e **90%** (branches) em `apps/api/src/features/*/domain/**` e `apps/api/src/features/*/app/usecases/**`, mantendo **100%** como meta de excelência (sem falsos negativos do V8 coverage).
- Na camada de UI (`apps/web`), priorizar testes de fluxos críticos, testes do `SameOriginProxy` e validação manual guiada (5 min) em browser real (Etapa 4: build prod Nitro + Redact no container dev; Etapa 5: revalidação no `--profile prod`).

### 4. Perfil `prod` Local e Smoke Test Completo no `cd.yml`
- O `compose.yaml` inclui o perfil `prod` (`docker compose --profile prod up --build`) rodando `node dist/db/migrate.js` → `api-prod` + `web-prod`.
- No `ci.yml` validamos testes + `docker build`; no `cd.yml` (após `ci.yml` verde na `main`) executamos o **smoke test completo** (`node dist/db/migrate.js` em Postgres limpo, `api` `/health/ready` = `200`, `web` `/api/health` + SSR `/sign-in` + proxy, e `docker stop` com exit code `0` em ambos).

## Consequências

### Positivas
- Elimina o clássico bug de "passa no fake *in-memory*, quebra no PostgreSQL".
- Garante que a documentação de erros e as traduções pt-BR nunca fiquem desatualizadas em relação ao código.
- Comprova antes de publicar no GHCR (`cd.yml`) que o artefato final realmente aplica migrations, sobe saudável e encerra limpo no `SIGTERM`.

### Trade-offs e Pontos de Atenção
- O smoke test no `cd.yml` adiciona alguns segundos antes do push ao GHCR, mas compensa evitando deploys quebrados na Railway.
- Alterar um erro de domínio exige atualizar `docs/error-codes.md` e `error-messages.ts` no mesmo commit/PR (comportamento desejado).

## Valor Didático (Curso)
Apresenta técnicas de teste de engenharia madura: *Contract Tests* para repositórios, documentação executável/verificada por teste, cobertura focada onde traz mais retorno e validação real do artefato Docker de produção.
