# ADR-016: CI/CD no GitHub Actions, Jobs de Mutação, GHCR, Homologação (`staging`) e Promoção Imutável no Google Cloud Run

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Antes de uma nova versão chegar aos usuários finais em produção, precisamos garantir automaticamente arquitetura limpa, cobertura por camada, **mutation testing multi-camada** (`gremlins` + `StrykerJS`), fuzzing e testes de integração, além de permitir validação em ambiente real HTTPS (`staging`) com promoção da **mesma imagem imutável (`@sha256:...`)** para `production` no **Google Cloud Run + Neon + GHCR**.

## Decisão
1. **CI Completo em 6 Jobs + Schedule Semanal (`ci.yml` + `pr-title.yml`):**
   - `pr-title.yml` (`Conventional PR Title`) valida títulos de PR em Conventional Commits.
   - `ci.yml` (com `permissions` de menor privilégio, actions pinadas por SHA, `concurrency` `cancel-in-progress: true` em PRs e trigger adicional **`schedule: cron: '0 6 * * 1'`** para mutação completa semanal e fuzz estendido `30s`, sem disparar `cd.yml`):
     1. **`api-lint-and-unit`:** `golangci-lint fmt --diff`, `golangci-lint run` (15+ regras `depguard` + `gosec` + `errorlint` + `exhaustive` + `nilerr` + `bodyclose` + `noctx`), sincronia `sqlc` (`sqlc generate && git diff --exit-code apps/api/internal/features/`), `apps/api/scripts/check-coverage.sh` (`GOWORK=off go test -race -count=1 -covermode=atomic`, incluindo `internal/app/architecture_test.go`), `apps/api/scripts/run-fuzz.sh` (`5s` PR/push; `30s` semanal) e sincronia de `contracts/openapi.json` (`--export-openapi`).
     2. **`api-integration`:** `postgres:18-alpine` (`tmpfs /var/lib/postgresql`) + `firebase-auth` Emulator (`127.0.0.1:9099`) → `GOWORK=off go test -race -tags=integration -p 1 -count=1 -v ./...`.
     3. **`api-mutation` (`needs: [api-lint-and-unit]`):** `actions/checkout` com **`fetch-depth: 0`**, `gremlins@v0.10.0` (sempre `GOWORK=off` a partir de `apps/api`); em PRs executa `apps/api/scripts/run-gremlins-diff.sh origin/${{ github.base_ref }}`; na `main` e no `schedule` semanal executa `gremlins unleash --schemata --workers 2 --test-cpu 1 --output reports/gremlins-full.json` (+ upload de artefato).
     4. **`web-quality-and-tests`:** Node 26 LTS + `pnpm install --frozen-lockfile`, `pnpm exec vp check`, `pnpm run check:arch` (20 regras `dependency-cruiser`), sincronia de `src/shared/api/gen/`, `pnpm run test:cov` (`unit` + `ui` `jsdom` + `vitest-axe` + `v8` por glob `perFile: true`), `pnpm run build` e `pnpm run test:ssr` (smoke real sobre `.output/server/index.mjs`).
     5. **`web-mutation` (`needs: [web-quality-and-tests]`):** `NODE_OPTIONS=--max-old-space-size=2048`; em PRs restaura `actions/cache@<SHA>` em `apps/web/reports/stryker-incremental.json` (`restore-keys: stryker-web-<head>- / stryker-web-main-`) e executa `pnpm run test:mutate` (`--incremental` + `scripts/check-mutation-thresholds.mjs`); na `main` e no `schedule` semanal executa `pnpm run test:mutate:full` (`--incremental --force` + `check-mutation-thresholds.mjs`), salva cache `stryker-web-main-${{ github.sha }}` e publica relatórios HTML/JSON (`retention-days: 14`).
     6. **`docker-build-api` e `docker-build-web` (somente em PRs):** validam `docker/api.Dockerfile` (`linux/amd64`, `distroless/static-debian12:nonroot`, `ENV GOWORK=off`, sem `gremlins`) e `docker/web.Dockerfile` (`node:26-slim` + `.output/`, `NODE_OPTIONS=--max-old-space-size=384`, sem `stryker`/`vitest`/`jsdom`) lendo cache **`type=registry`** do GHCR (`:buildcache`).
2. **CD Automático para Homologação (`cd.yml`):**
   - Disparado após `CI` verde na `main` com guarda explícita **`if: ${{ github.event.workflow_run.conclusion == 'success' && github.event.workflow_run.event == 'push' }}`** (ignorando execuções agendadas `schedule`!), `concurrency` `cancel-in-progress: false` e checkout explícito de `ref: ${{ github.event.workflow_run.head_sha }}`.
   - Compila imagens **`linux/amd64`** com cache **`type=registry`** no GHCR (`ghcr.io/<owner>/<repo>/{api,web}:buildcache,mode=max`).
   - Executa **smoke test completo em container** (com `APP_ENV=staging`, `CLOUD_RUN_IAM_AUTH=false`, `TRUST_EDGE_PROXY=false`, `FIREBASE_AUTH_EMULATOR_HOST=firebase-auth:9099`):
     - Sobe `postgres:18-alpine` (`/var/lib/postgresql`) + `firebase-auth` Emulator (`firebase.json`) → roda `/api --migrate` → sobe `api` e valida `/api --healthcheck` e `GET /health/ready` (`200`) → sobe `web` apontando para `api` e valida: `GET /api/health` (`200`), `GET /` (SSR + `CSP` nonce + `COOP` + `X-Robots-Tag: noindex, nofollow`), `GET /sign-in`, `GET /robots.txt`, **proxy real `GET /api/auth/me` via `web`** (`401`, `application/problem+json`, `code: "UNAUTHORIZED"`, `Cache-Control: private, no-store`, `X-Request-Id`) e **CSRF fail-closed `POST /api/auth/sign-out` sem `Origin`** (`403 FORBIDDEN`) → envia `docker stop` (`SIGTERM`) confirmando exit code `0` em ambos.
   - Publica no **GHCR** (`:<sha>` e `:staging` como rótulos legíveis — pacotes tornados públicos no bootstrap inicial) e **captura o digest criptográfico `ghcr.io/<owner>/<repo>/{api,web}@sha256:...`**.
   - Autentica no GCP via **Workload Identity Federation (OIDC)** (restrito por `attribute.repository` e GitHub Environment `staging` / `production`, sem chaves JSON) e executa deploy **sequencial por digest `@sha256:...`** usando `gcloud run jobs/services update`:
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
   - *Scale-to-zero* (`--min-instances=0`, `--max-instances=2`), branch `staging` no Neon (`aws-us-east-1`), projeto Firebase Auth separado (domínio canônico em Authorized domains + callback `/__/auth/handler`), selo visual *"Ambiente de Homologação"*, `X-Robots-Tag: noindex, nofollow` e `/robots.txt` com `Disallow: /`.

## Consequências

### Positivas
- Encadear `api-mutation` após `api-lint-and-unit` e `web-mutation` após `web-quality-and-tests` evita gastar tempo de mutação quando lint ou unitários falham.
- `--diff` / `--incremental` mantêm PRs ágeis enquanto `main` e o `schedule` semanal garantem baseline completo sem drift e sem disparar deploy acidental.
- Imutabilidade criptográfica (`@sha256:...`) e menor privilégio IAM permanecem 100% intactos.

### Trade-offs e Pontos de Atenção
- Pacotes novos no GHCR nascem privados por padrão — no bootstrap da Subetapa 5.2 é necessário marcá-los como públicos.

## Valor Didático (Curso)
Ensina entrega contínua cloud-native com qualidade de ponta: 6 jobs de CI com mutation testing diferencial/incremental + semanal, smoke test real de proxy/CSRF, deploy por digest `@sha256:...`, WIF OIDC, Cloud Run Jobs e promoção imutável.
