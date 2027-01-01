# ADR-009: Política Open-Source-First, Fallback Gratuito e FinOps (Cloud Run + Neon + Firebase)

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Como o projeto é ao mesmo tempo um produto real sustentável e a base de um curso didático aberto a alunos, precisamos manter **100% das bibliotecas de código open source** e desenhar uma topologia de nuvem com **tiers gratuitos generosos** na **Google Cloud + Neon**, transparente sobre custos e limites reais.

## Decisão
Adotar a política **Open-Source-First (com exceções de serviços gerenciados gratuitos onde agregam alto valor operacional)**:

1. **Bibliotecas e ferramentas de código 100% open source:**
   - **Proibidos add-ons ou versões comerciais/restritivas no código:** `Motion+`, `Scalar Cloud/Enterprise`, bibliotecas proprietárias ou *source-available* restritivas.
   - **Stack Go 100% open source:** Go 1.27 (BSD-3), **`go-chi/chi/v5`** (MIT), **`Huma v2`** (MIT), **`pgx/v5`** (MIT), **`sqlc`** (MIT), **`goose/v3`** (MIT), **`google/uuid`** (BSD-3), **`golangci-lint` v2** (GPL-3 CLI), **`air`** (GPL-3 CLI), **`log/slog`** (stdlib) e **`firebase.google.com/go/v4`** (Apache-2.0, isolado atrás da interface `SessionVerifier`).
   - **Stack Web 100% open source:** **Vite+** (MIT), **TanStack Start / Query / Router SSR Query / Form** (MIT), **`@base-ui/react`** (MIT), **Motion core** (MIT), **`@hey-api/openapi-ts`** (MIT), **`@testing-library/react`** (MIT) e **`dependency-cruiser`** (MIT).
2. **Ferramentas na máquina host:**
   - Runtimes OCI open source (**Docker Engine** no Linux, **Colima** no macOS, **Rancher Desktop / Podman Desktop** no macOS/Windows), sem exigir **Docker Desktop** proprietário.
   - **Zed** (open source, usando `gopls` + Oxlint) como IDE principal e **VS Code** (`golang.go` MIT) como fallback gratuito.
3. **Topologia de Nuvem e FinOps (Google Cloud Run + Firebase Auth + Neon + GHCR):**
   - **GitHub público (Actions + GHCR + Rulesets + Environments):** **\$0** (imagens públicas no GHCR são puxadas diretamente pelo Cloud Run, evitando o limite de 500 MB do Google Artifact Registry).
   - **Google Cloud Run (`api`, `web` e Job `api-migrate`):** tier **Always Free** (**180.000 vCPU-segundos/mês, 360.000 GiB-segundos/mês e 2 milhões de requests/mês grátis**), com *scale-to-zero* em `staging` e `production`.
     - *Atenção transparente:* o Google Cloud exige **conta de billing (cartão de crédito)** para ativar o Cloud Run mesmo ficando em **\$0** dentro do Always Free; é obrigatório configurar **Budget Alerts** (ex.: alertas em \$1, \$5 e \$10) no GCP.
   - **Firebase Authentication:** serviço gerenciado proprietário escolhido pela praticidade e generosidade do plano gratuito (**até 50.000 MAUs grátis** para e-mail/senha + Google + GitHub) + **Firebase Auth Emulator** 100% offline no Docker em dev/testes.
   - **Neon (Serverless PostgreSQL 18):** tier gratuito **\$0** sem cartão (com *Database Branching* para `staging` e `production` + *scale-to-zero* automático) e escala previsível em produção (eliminando o custo fixo do Cloud SQL que não possui free tier).

## Consequências

### Positivas
- Custo real de operação próximo de **\$0/mês** tanto para o mantenedor (em tráfego inicial/médio com `staging` + `production`) quanto para alunos.
- 100% do código-fonte e ferramentas locais são open source e auditáveis.
- Binário Go ~20 MB + Nitro standalone maximizam o aproveitamento do Always Free do Cloud Run.

### Trade-offs e Pontos de Atenção
- Google Cloud Run exige cartão cadastrado na conta de faturamento (alunos sem cartão conseguem acompanhar 100% do curso localmente via `./dev prod` com Postgres 18 + Firebase Auth Emulator).
- Budget Alerts no GCP e limites de `max-instances` no Cloud Run são obrigatórios para evitar surpresas em picos de tráfego/DDoS.

## Valor Didático (Curso)
Ensina FinOps pragmático na nuvem real: combinar Always Free do Cloud Run + GHCR + Neon + Firebase Auth para rodar `staging` e `production` com custo mínimo, proteção contra conta surpresa (`--max-instances` + Budget Alerts) e emulação 100% offline em dev.
