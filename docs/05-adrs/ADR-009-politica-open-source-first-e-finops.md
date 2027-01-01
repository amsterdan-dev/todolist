# ADR-009: Política Open-Source-First, Fallback Gratuito e FinOps (Cloud Run + Neon + Firebase)

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Como o projeto é ao mesmo tempo um produto real sustentável e a base de um curso didático aberto a alunos, precisamos manter **100% das bibliotecas e ferramentas de teste/mutação open source** e desenhar uma topologia de nuvem com **tiers gratuitos generosos** na **Google Cloud + Neon**, transparente sobre regiões, custos e proteções contra conta surpresa.

## Decisão
Adotar a política **Open-Source-First (com exceções de serviços gerenciados gratuitos onde agregam alto valor operacional)**:

1. **Bibliotecas e ferramentas de código 100% open source:**
   - **Proibidos add-ons ou versões comerciais/restritivas no código:** `Motion+`, `Scalar Cloud/Enterprise`, bibliotecas proprietárias ou *source-available* restritivas.
   - **Stack Go 100% open source:** Go 1.27 + `go test -fuzz` + `log/slog` (BSD-3), **`go-chi/chi/v5`** (MIT), **`go-chi/httprate`** (MIT), **`Huma v2` + `humatest`** (MIT), **`pgx/v5`** (MIT), **`sqlc`** (MIT), **`goose/v3`** (MIT), **`google/uuid`** (BSD-3), **`golangci-lint` v2** (GPL-3 CLI), **`go-gremlins/gremlins` (`v0.10.0`)** (Apache-2.0 CLI), **`air`** (GPL-3 CLI) e **`firebase.google.com/go/v4`** (Apache-2.0, isolado na ACL `internal/features/auth/infra/firebase/` atrás de `authuc.IdentityGateway`).
   - **Stack Web 100% open source:** **Vite+** (MIT), **TanStack Start / Query / Router SSR Query / Form** (MIT), **`@base-ui/react`** (MIT), **Motion core** (MIT), **`@hey-api/openapi-ts`** (MIT), **`@testing-library/react`** (MIT), **`vitest-axe`** (MIT), **`jsdom`** (MIT), **`@vitest/coverage-v8`** (MIT), **`@stryker-mutator/{core,vitest-runner,typescript-checker}` (`v10.x`)** (Apache-2.0) e **`dependency-cruiser`** (MIT).
2. **Ferramentas na máquina host:**
   - Runtimes OCI open source (**Docker Engine** no Linux, **Colima** no macOS, **Rancher Desktop / Podman Desktop** no macOS/Windows), sem exigir **Docker Desktop** proprietário.
   - **Zed** (open source, usando `gopls` + Oxlint) como IDE principal e **VS Code** (`golang.go` MIT) como fallback gratuito.
3. **Topologia de Nuvem e FinOps (Google Cloud Run + Firebase Auth + Neon + GHCR):**
   - **GitHub público (Actions + GHCR + Rulesets + Environments):** **\$0** (imagens públicas no GHCR são puxadas diretamente pelo Cloud Run por digest `@sha256:...`, evitando o teto de 500 MB do Google Artifact Registry).
   - **Google Cloud Run (`api`, `web` e Job `api-migrate`) em região Tier 1:**
     - **Região recomendada:** **`us-east1`** (tarifa **Tier 1** com aproveitamento 100% do Always Free — **180.000 vCPU-s, 360.000 GiB-s e 2M requests/mês grátis** — e baixíssima latência até o Neon em **`aws-us-east-1`**). *Atenção:* regiões Tier 2 como `southamerica-east1` (São Paulo) custam 20–40% mais e drenam o crédito Always Free mais rápido além de adicionar latência até o banco Neon.
     - *Atenção transparente:* o Google Cloud exige **conta de billing (cartão de crédito)** para ativar o Cloud Run mesmo ficando em **\$0** dentro do Always Free; **Budget Alerts** (\$1/\$5/\$10 Real + Forecasted) **apenas notificam e não interrompem o faturamento** — a trava real de custos são as flags obrigatórias:
       - Job `api-migrate`: **`--execution-environment=gen2 --memory=512Mi --cpu=1 --tasks=1 --max-retries=0 --task-timeout=300s --args="--migrate"`** (`512Mi` é o mínimo obrigatório para `gen2`/Jobs);
       - Service `api`: **`--execution-environment=gen1 --memory=256Mi --cpu=1 --cpu-boost --cpu-throttling --concurrency=40 --min-instances=0 --max-instances=1`** (`staging`) / **`5`** (`prod`), startup probe `2s` / liveness `30s`;
       - Service `web`: **`--execution-environment=gen2 --memory=512Mi --cpu=1 --cpu-boost --cpu-throttling --concurrency=20 --min-instances=0 --max-instances=1`** (`staging`) / **`5`** (`prod`), startup probe `2s` / liveness `30s`.
     - **Secret Manager e Cloud Monitoring gratuitos (\$0):** pinar secrets por versão explícita (`:1`, nunca `:latest`) e destruir versões obsoletas após rotação para ficar sempre em **≤ 6 versões ativas gratuitas**; configurar 4 alertas gratuitos no Cloud Monitoring (`5xx`, falha no Job `api-migrate`, memória/saturação de instâncias e latência p95).
   - **Firebase Authentication:** serviço gerenciado proprietário gratuito (**até 50.000 MAUs grátis** no plano Spark) + **Firebase Auth Emulator** 100% offline no Docker; restringir `FIREBASE_PUBLIC_API_KEY` no GCP Console por API restrictions (somente Identity Toolkit API e Token Service API) e HTTP referrers (URL canônica + `authDomain`), mantendo plano Spark ou cota diária na Identity Toolkit API (App Check fica como requisito apenas se migrar para Blaze).
   - **Neon (Serverless PostgreSQL 18 — região `aws-us-east-1`):** **2 projetos Neon separados (`todolist-staging` e `todolist-prod`)** no tier gratuito **\$0** sem cartão (**100 CU-hours/mês, 1 GB storage e 6h de Instant Restore PITR independentes por projeto**, *scale-to-zero* em 5 min; **nunca** apontar Uptime Checks para `/health/ready` ou `/lists`).

## Consequências

### Positivas
- Custo real de operação próximo de **\$0/mês** com latência mínima entre Cloud Run (`us-east1`) e Neon (`aws-us-east-1`).
- 100% do código-fonte e das ferramentas de lint, testes e mutation testing (`gremlins` e `StrykerJS`) são open source e auditáveis.
- Binário Go ~20 MB (`--memory=256Mi`) + Nitro standalone (`--memory=512Mi`) maximizam o Always Free do Cloud Run.

### Trade-offs e Pontos de Atenção
- Google Cloud Run exige cartão cadastrado na conta de faturamento (alunos sem cartão acompanham 100% do curso localmente via `./dev prod` com Postgres 18 + Firebase Auth Emulator).
- Budget Alerts no GCP e `--max-instances` são obrigatórios contra picos de tráfego/DDoS.

## Valor Didático (Curso)
Ensina FinOps pragmático na nuvem real e governança de licenças open source (incluindo mutation testing OSS com Apache-2.0): escolha consciente de região Tier 1 (`us-east1`) pareada com banco serverless (`aws-us-east-1`), proteção de *scale-to-zero* no Neon, limite `--max-instances` + Budget Alerts e emulação 100% offline em dev.
