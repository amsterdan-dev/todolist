# ADR-016: CI/CD no GitHub Actions, GHCR, Homologação (`staging`) e Promoção Imutável no Google Cloud Run

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Antes de uma nova versão chegar aos usuários finais em produção, stakeholders não técnicos precisam validar o app funcionando em um ambiente real HTTPS (sem rodar Docker local e sem risco aos dados de produção). Precisamos de um pipeline gratuito em repositório público que teste as imagens Docker reais, publique no **GHCR** por **digest criptográfico `@sha256:...`** (evitando tanto o limite de 500 MB do Artifact Registry quanto o cache de 1h de tags públicas no Cloud Run), rode migrations via **Cloud Run Job** sobre o **Neon** e promova a **mesma imagem imutável** de `staging` para `production` no **Google Cloud Run**.

## Decisão
1. **CI Completo em Todo PR (`ci.yml` + `pr-title.yml`):**
   - `pr-title.yml` (`Conventional PR Title`) valida títulos de PR em Conventional Commits.
   - `ci.yml` (com `permissions` de menor privilégio, actions pinadas por SHA e `concurrency` `cancel-in-progress: true` em PRs) roda em paralelo:
     - **Backend (Go 1.27 + `postgres:18-alpine` + `firebase-auth` Emulator em `127.0.0.1:9099`):** `golangci-lint fmt --diff`, `golangci-lint run` (`depguard` + `gosec` + `errorlint`), verificação de sincronia de `sqlc` (`sqlc generate && git diff --exit-code apps/api/internal/platform/db/sqlcgen/`), `go test -race` (unitários com cobertura ≥ 95% no `domain/` + integração contra Postgres 18 e Firebase Auth Emulator) e verificação de sincronia de `contracts/openapi.json` (`--export-openapi`).
     - **Frontend (Node 26 LTS + pnpm):** `pnpm install --frozen-lockfile`, `pnpm exec vp check`, `depcruise`, `pnpm exec vp test`, verificação de sincronia de `src/shared/api/gen/` e `pnpm exec vp build`.
     - **Docker Build API e Docker Build Web (somente em PRs):** validam `docker/api.Dockerfile` (`linux/amd64`, `distroless/static-debian12:nonroot`, `ENV GOWORK=off`) e `docker/web.Dockerfile` (`node:26-slim` + `.output/`) lendo cache **`type=registry`** do GHCR (`:buildcache`), sem duplicar builds na `main` com o `cd.yml`.
2. **CD Automático para Homologação (`cd.yml`):**
   - Disparado após `CI` verde na `main` com guarda explícita **`if: ${{ github.event.workflow_run.conclusion == 'success' && github.event.workflow_run.event == 'push' }}`**, `concurrency` `cancel-in-progress: false` e checkout explícito de `ref: ${{ github.event.workflow_run.head_sha }}`.
   - Compila imagens **`linux/amd64`** com cache **`type=registry`** no GHCR (`ghcr.io/<owner>/<repo>/{api,web}:buildcache,mode=max`).
   - Executa **smoke test completo em container** (com `APP_ENV=staging`, `CLOUD_RUN_IAM_AUTH=false`, `TRUST_EDGE_PROXY=false`, `FIREBASE_AUTH_EMULATOR_HOST=firebase-auth:9099`):
     - Sobe `postgres:18-alpine` (`/var/lib/postgresql`) + `firebase-auth` Emulator (`firebase.json`) → roda `/api --migrate` → sobe `api` e valida `/api --healthcheck` e `GET /health/ready` (`200`) → sobe `web` apontando para `api` e valida: `GET /api/health` (`200`), `GET /` (SSR + `CSP` nonce + `COOP` + `X-Robots-Tag: noindex, nofollow`), `GET /sign-in`, `GET /robots.txt`, **proxy real `GET /api/auth/me` via `web`** (`401`, `application/problem+json`, `code: "UNAUTHORIZED"`, `Cache-Control: private, no-store`, `X-Request-Id`) e **CSRF fail-closed `POST /api/auth/sign-out` sem `Origin`** (`403 FORBIDDEN`) → envia `docker stop` (`SIGTERM`) confirmando exit code `0` em ambos.
   - Publica no **GHCR** (`:<sha>` e `:staging` como rótulos legíveis — pacotes tornados públicos no bootstrap inicial) e **captura o digest criptográfico `ghcr.io/<owner>/<repo>/{api,web}@sha256:...`**.
   - Autentica no GCP via **Workload Identity Federation (OIDC)** (restrito por `attribute.repository` e GitHub Environment `staging` / `production`, sem chaves JSON) e executa deploy **sequencial por digest `@sha256:...`** usando `gcloud run jobs/services update` (pois `gcloud run deploy --allow-unauthenticated` exigiria `roles/run.admin`; políticas IAM, `--ingress=all` na `api`, `--args="--migrate"` com `=`, `--cpu-boost`, `--memory`, `--timeout=60s`, probes e `--max-instances` são fixados no bootstrap):
     1. `gcloud run jobs update todolist-api-migrate-staging --image=.../api@sha256:...` + `gcloud run jobs execute todolist-api-migrate-staging --wait` (`--tasks=1 --max-retries=0 --task-timeout=300s`, usando `DATABASE_DIRECT_URL` da branch `staging` do Neon);
     2. `gcloud run services update todolist-api-staging --image=.../api@sha256:...`;
     3. `gcloud run services update todolist-web-staging --image=.../web@sha256:...`.
3. **Promoção Imutável para Produção (`promote.yml`):**
   - Protegido por GitHub **`environment: production`** (*Required reviewers* grátis em repo público) e `concurrency` `cancel-in-progress: false`.
   - Usa **`docker buildx imagetools create`** (zero rebuild) para aplicar `:production` e `:latest` no mesmo digest `@sha256:...` validado em `staging`, e repete a sequência imutável por **`@sha256:...`** no Cloud Run `production` (`todolist-api-migrate-prod` → `todolist-api-prod` → `todolist-web-prod`, sobre branch `main` do Neon).
4. **Matriz de Menor Privilégio IAM (Bootstrap em `us-east1` Tier 1):**
   - **`sa-deploy` (WIF):** `roles/run.developer` + `roles/iam.serviceAccountUser` escopado às SAs de runtime (sem `roles/run.admin`).
   - **`sa-web`:** `roles/run.invoker` exclusivamente no serviço `api` do respectivo ambiente.
   - **`sa-api`:** `roles/firebaseauth.admin` no projeto Firebase alvo (+ `roles/serviceusage.serviceUsageConsumer` se cross-project + API `identitytoolkit.googleapis.com`; **sem** `roles/iam.serviceAccountTokenCreator`) + acesso apenas ao secret `DATABASE_URL`.
   - **`sa-migrate`:** acesso apenas ao secret `DATABASE_DIRECT_URL`.
5. **Cuidados de Homologação (`APP_ENV=staging`):**
   - *Scale-to-zero* (`--min-instances=0`, `--max-instances=2`), branch `staging` no Neon (`aws-us-east-1`), projeto Firebase Auth separado (com domínio canônico cadastrado em Authorized domains + callback `/__/auth/handler`), selo visual *"Ambiente de Homologação"*, `X-Robots-Tag: noindex, nofollow` e `/robots.txt` com `Disallow: /`.

## Consequências

### Positivas
- **Imutabilidade criptográfica real (`@sha256:...`):** contorna o cache de até 1h do Cloud Run para tags públicas do GHCR e garante que o exato binário testado em `staging` chegue em `production`.
- Smoke test valida realmente o salto `web -> api` (não `/api/health` local) e a barreira CSRF antes de publicar no GHCR.
- Segregação de SAs (`sa-deploy`, `sa-web`, `sa-api`, `sa-migrate`) + WIF OIDC elimina chaves JSON e aplica menor privilégio real.

### Trade-offs e Pontos de Atenção
- Pacotes novos no GHCR nascem privados por padrão — no bootstrap da Subetapa 5.2 é necessário marcá-los como públicos (ou, em evolução futura para imagens privadas, usar Artifact Registry Remote Repository).

## Valor Didático (Curso)
Ensina entrega contínua cloud-native de nível sênior: deploy por digest `@sha256:...`, menor privilégio IAM (`gcloud run services update` sob `roles/run.developer`), WIF OIDC por GitHub Environment, Cloud Run Jobs com `--args="--migrate"`, smoke test real de proxy/CSRF e promoção imutável.
