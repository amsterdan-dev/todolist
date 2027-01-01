# ADR-016: CI/CD no GitHub Actions, GHCR, Homologação (`staging`) e Promoção Imutável no Google Cloud Run

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Antes de uma nova versão chegar aos usuários finais em produção, stakeholders não técnicos precisam validar o app funcionando em um ambiente real HTTPS (sem rodar Docker local e sem risco aos dados de produção). Precisamos de um pipeline gratuito em repositório público que teste as imagens Docker reais, publique no **GHCR** (evitando o limite de 500 MB do Google Artifact Registry), rode migrations via **Cloud Run Job** sobre o **Neon** e promova a **mesma imagem imutável** de `staging` para `production` no **Google Cloud Run**.

## Decisão
1. **CI Completo em Todo PR (`ci.yml` + `pr-title.yml`):**
   - `pr-title.yml` (`Conventional PR Title`) valida títulos de PR em Conventional Commits.
   - `ci.yml` (com `permissions` de menor privilégio, actions pinadas por SHA e `concurrency` `cancel-in-progress: true` em PRs) roda em paralelo:
     - **Backend (Go 1.27 + `postgres:18-alpine`):** `gofmt` check, `golangci-lint` v2 (incluindo `depguard` + `gosec` + `errorlint`), verificação de sincronia de `sqlc` (`sqlc generate` + `git diff --exit-code`), `go test -race` (unitários com cobertura ≥ 95% no `domain/` + integração contra Postgres 18) e verificação de sincronia de `contracts/openapi.json` (`--export-openapi`).
     - **Frontend (Node 26 LTS + pnpm):** `pnpm install --frozen-lockfile`, `pnpm exec vp check`, `depcruise`, `pnpm exec vp test`, verificação de sincronia de `src/shared/api/gen/` e `pnpm exec vp build`.
     - **Docker Build API e Docker Build Web (somente em PRs):** validam `docker/api.Dockerfile` (`linux/amd64`, binário Go estático) e `docker/web.Dockerfile` (`node:26-slim` + `.output/`) lendo cache **`type=registry`** do GHCR (`:buildcache`), sem duplicar builds na `main` com o `cd.yml`.
2. **CD Automático para Homologação (`cd.yml`):**
   - Disparado após `CI` verde na `main` (`concurrency` `cancel-in-progress: false` e checkout explícito de `ref: ${{ github.event.workflow_run.head_sha }}`).
   - Compila imagens **`linux/amd64`** (arquitetura nativa do Google Cloud Run) com cache **`type=registry`** no GHCR (`ghcr.io/<owner>/<repo>/{api,web}:buildcache,mode=max`).
   - Executa **smoke test completo em container** (`postgres:18-alpine` em `/var/lib/postgresql` + `firebase-auth` Emulator + `./api --migrate` + `api` `--healthcheck` + `/health/ready` + `web` em `APP_ENV=staging` validando `CSP`, `X-Robots-Tag`, `/robots.txt`, `/api/health`, `/`, `/sign-in`, proxy `/api/health` e `SIGTERM` exit `0`).
   - Publica no **GHCR** (`:<sha>` e `:staging`) — o Cloud Run puxa imagens públicas do GHCR diretamente!
   - Autentica no GCP via **Workload Identity Federation (OIDC — sem chave JSON estática!)** e executa deploy **sequencial por tag imutável `:<sha>`** em `staging`:
     1. Atualiza o **Cloud Run Job `todolist-api-migrate-staging`** para `api:<sha>` e executa **`gcloud run jobs execute ... --wait`** contra `DATABASE_DIRECT_URL` (branch `staging` do Neon);
     2. Atualiza o serviço privado **`todolist-api-staging`** (`--no-allow-unauthenticated`, `--max-instances=2`) para `api:<sha>`;
     3. Atualiza o serviço público **`todolist-web-staging`** (`--allow-unauthenticated`, `APP_ENV=staging`, `CLOUD_RUN_IAM_AUTH=true`, `--max-instances=2`) para `web:<sha>`.
3. **Promoção Imutável para Produção (`promote.yml`):**
   - Protegido por GitHub **`environment: production`** (*Required reviewers* grátis em repo público) e `concurrency` `cancel-in-progress: false`.
   - Usa **`docker buildx imagetools create`** (zero rebuild, preservando digest `@sha256:...`) para aplicar `:production` e `:latest` na exata imagem `:<sha>` validada em `staging`, e repete a sequência imutável no Cloud Run `production`: Job `todolist-api-migrate-prod` (branch `main` do Neon) → serviço privado `todolist-api-prod` → serviço público `todolist-web-prod`.
4. **Cuidados de Homologação (`APP_ENV=staging`):**
   - *Scale-to-zero* (`--min-instances=0`) no Cloud Run e branch `staging` no Neon, projeto Firebase Auth separado de produção, selo visual *"Ambiente de Homologação"*, `X-Robots-Tag: noindex, nofollow` e `/robots.txt` com `Disallow: /`.

## Consequências

### Positivas
- **Artifact Promotion real e imutável:** a exata imagem `:<sha>` validada em `staging` vai para `production` sem rebuild.
- **Zero chaves JSON estáticas do GCP** graças a Workload Identity Federation no GitHub Actions e ADC no Cloud Run.
- Uso de GHCR público contorna o teto de 500 MB do Artifact Registry e mantém custo em **\$0**.
- Migrations isoladas em Cloud Run Job abortam o rollout antes de atualizar `api` e `web` caso algo falhe.

### Trade-offs e Pontos de Atenção
- O primeiro acesso após inatividade em `staging` tem um breve *cold start* do Neon (o binário Go em si inicia em dezenas de milissegundos).
- Exige configurar Workload Identity Federation e secrets de ambiente no GitHub (sem eles, `cd.yml` ainda compila, testa e publica no GHCR normalmente).

## Valor Didático (Curso)
Ensina entrega contínua cloud-native de nível sênior: Workload Identity Federation sem chaves JSON, Cloud Run Jobs para migrations pré-deploy, serviço privado protegido por IAM (`roles/run.invoker`), smoke test em container com Firebase Emulator e promoção imutável via GHCR.
