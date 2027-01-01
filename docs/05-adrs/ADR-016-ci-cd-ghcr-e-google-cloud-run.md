# ADR-016: CI/CD no GitHub Actions, Jobs de Mutação, GHCR, Homologação (`staging`) e Promoção Imutável no Google Cloud Run

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Antes de uma nova versão chegar aos usuários finais em produção, precisamos garantir automaticamente arquitetura limpa, cobertura por camada, **mutation testing multi-camada** (`gremlins` + `StrykerJS`), fuzzing e testes de integração, além de permitir validação em ambiente real HTTPS (`staging`) com promoção da **mesma imagem imutável (`@sha256:...`)** para `production` no **Google Cloud Run + Neon + GHCR**.

## Decisão
1. **CI Completo em 6 Jobs + Schedule Semanal (`ci.yml` + `pr-title.yml`):**
   - **Supply-chain obrigatório em todos os workflows (`ci.yml`, `cd.yml`, `promote.yml`, `pr-title.yml`):** declarar **`permissions: {}`** no topo do arquivo, permissões mínimas por job, actions pinadas por SHA e **`persist-credentials: false`** em todos os `actions/checkout`.
   - `pr-title.yml` (`Conventional PR Title`) valida títulos de PR em Conventional Commits.
   - `ci.yml` (`concurrency` `cancel-in-progress: true` em PRs e trigger adicional **`schedule: cron: '0 6 * * 1'`** para mutação completa semanal e fuzz estendido `30s`, sem disparar `cd.yml`):
     1. **`api-lint-and-unit`:** `GOWORK=off golangci-lint fmt --diff`, `GOWORK=off golangci-lint run` (`v2.16.0`, 15+ regras `depguard` com `**/` + `gosec` + `errorlint` + `exhaustive` + `nilerr` + `bodyclose` + `noctx`), sincronia `sqlc` (`sqlc generate && git diff --exit-code apps/api/internal/features/`), `apps/api/scripts/check-coverage.sh` (`GOWORK=off go test -race -count=1 -covermode=atomic`, incluindo `internal/app/architecture_test.go`), `apps/api/scripts/run-fuzz.sh` (`5s` PR/push; `30s` semanal) e sincronia de `contracts/openapi.json` (`--export-openapi`).
     2. **`api-integration`:** `postgres:18-alpine` (`tmpfs /var/lib/postgresql`) + `firebase-auth` Emulator (`127.0.0.1:9099`) → `GOWORK=off go test -race -tags=integration -p 1 -count=1 -v ./...`.
     3. **`api-mutation` (`needs: [api-lint-and-unit]`):** `actions/checkout` com **`fetch-depth: 0`** e `persist-credentials: false`, `gremlins@v0.10.0` (sempre `GOWORK=off` a partir de `apps/api`); em PRs executa `apps/api/scripts/run-gremlins-diff.sh origin/${{ github.base_ref }}` (`--threshold-min-mutants=3`); na `main` e no `schedule` semanal executa `gremlins unleash --schemata --workers 2 --test-cpu 1 --output reports/gremlins-full.json` (+ upload de artefato).
     4. **`web-quality-and-tests`:** Node 26 LTS + `pnpm@10.x` (instalado explicitamente, sem Corepack), `pnpm install --frozen-lockfile`, `pnpm exec vp check`, `pnpm run check:arch` (20 regras `dependency-cruiser`), sincronia de `src/shared/api/gen/`, `pnpm run test:cov` (`unit` + `ui` `jsdom` + `vitest-axe` + `v8` por glob `perFile: true`), `pnpm run build` e `pnpm run test:ssr` (smoke real sobre `.output/server/index.mjs`).
     5. **`web-mutation` (`needs: [web-quality-and-tests]`):** `NODE_OPTIONS=--max-old-space-size=2048`; em PRs usa **`actions/cache/restore@<SHA>`** (read-only) em `apps/web/reports/stryker-incremental.json` (`restore-keys: stryker-web-<head>- / stryker-web-main-`) e executa `pnpm run test:mutate` (`--incremental` + `scripts/check-mutation-thresholds.mjs`); na `main` e no `schedule` semanal executa `pnpm run test:mutate:full` (`--incremental --force` + `check-mutation-thresholds.mjs`), salva cache `stryker-web-main-${{ github.sha }}` e publica relatórios HTML/JSON (`retention-days: 14`).
     6. **`docker-build-api` e `docker-build-web` (somente em PRs):** validam `docker/api.Dockerfile` e `docker/web.Dockerfile` (imagens base pinadas por `@sha256:...` e mantidas pelo Dependabot) usando **apenas `cache-from: type=registry`** do GHCR (`:buildcache`, **sem `cache-to`** em PRs).
2. **CD Automático para Homologação (`cd.yml`):**
   - Disparado via **`on.workflow_run.branches: [main]`** com guarda endurecida **`if: ${{ github.event.workflow_run.conclusion == 'success' && github.event.workflow_run.event == 'push' && github.event.workflow_run.head_branch == 'main' && github.event.workflow_run.head_repository.full_name == github.repository }}`** (ignorando PRs, forks e `schedule`), `concurrency` `cancel-in-progress: false` e checkout explícito de `ref: ${{ github.event.workflow_run.head_sha }}` com `persist-credentials: false`.
   - Compila imagens **`linux/amd64`** com cache **`type=registry`** no GHCR (`ghcr.io/<owner>/<repo>/{api,web}:buildcache,mode=max`).
   - Executa **smoke test pré-push em container** (`APP_ENV=staging`, `CLOUD_RUN_IAM_AUTH=false`, `TRUST_EDGE_PROXY=false`, `FIREBASE_AUTH_EMULATOR_HOST=firebase-auth:9099`):
     - Sobe `postgres:18-alpine` + `firebase-auth` Emulator → `/api --migrate` → `api` (`/api --healthcheck`, `GET /health/ready` `200`) → `web` (`GET /api/health` `200`, `GET /` com `Cache-Control: private, no-store` + CSP nonce + `COOP` + `X-Robots-Tag`, `GET /sign-in`, `GET /robots.txt`, **`GET /api/auth/me` sem cookie → `401` rápido no proxy**, **`GET /api/auth/me` com `Cookie: todolist_session=invalid` → `401` real vindo da API Go**, e **CSRF `POST /api/auth/sign-out` sem `Origin` → `403`**) → `docker stop` (`SIGTERM`) confirmando exit code `0`.
   - Publica no **GHCR** (`:<sha>` e `:staging`), captura **`@sha256:...`**, autentica via **WIF OIDC** (`staging`) e atualiza sequencialmente:
     1. `todolist-api-migrate-staging` (`--execution-environment=gen2 --memory=512Mi --cpu=1 --tasks=1 --max-retries=0 --task-timeout=300s --args="--migrate"`, projeto Neon **`todolist-staging`**);
     2. `todolist-api-staging` (`--execution-environment=gen1 --memory=256Mi --cpu=1 --cpu-boost --cpu-throttling --concurrency=40 --max-instances=1`, probes `2s`/`30s`);
     3. `todolist-web-staging` (`--execution-environment=gen2 --memory=512Mi --cpu=1 --cpu-boost --cpu-throttling --concurrency=20 --max-instances=1`, probes `2s`/`30s`).
   - **Smoke check pós-deploy na URL real (`$APP_URL`):** valida `GET /api/health` (`200`), `GET /api/auth/me` sem cookie (`401` proxy) e `GET /api/auth/me` com `Cookie: todolist_session=invalid` (`401` vindo da API Go via IAM OIDC — comprova `web → IAM → api` ao vivo **sem acordar o Neon**!).
3. **Promoção Imutável para Produção (`promote.yml`) e Protocolo de Rollback Reverso:**
   - Protegido por GitHub **`environment: production`** (*Required reviewers*) e `concurrency` `cancel-in-progress: false`.
   - Usa **`docker buildx imagetools create`** (zero rebuild) para aplicar `:production` e `:latest` no mesmo `@sha256:...`, executa o rollout sequencial em `production` (`todolist-api-migrate-prod` no projeto Neon **`todolist-prod`** → `todolist-api-prod` `--max-instances=5` → `todolist-web-prod` `--max-instances=5`) e repete o **smoke check pós-deploy via IAM**.
   - **Rollback seguro em produção (ordem reversa obrigatória):** redirecionar tráfego primeiro no **`web`** e depois na **`api`** via `gcloud run services update-traffic <svc> --to-revisions=<REV_ANTERIOR>=100` (coberto por `roles/run.developer`). **Proibido** executar `goose down` automático em `staging`/`production` (compatibilidade garantida pela regra *expand-and-contract* em 2 releases).
4. **Matriz de Menor Privilégio IAM (Bootstrap em `us-east1` Tier 1):**
   - **`sa-deploy` (WIF):** `roles/run.developer` + `roles/iam.serviceAccountUser` escopado às SAs de runtime (sem `roles/run.admin`).
   - **`sa-web`:** `roles/run.invoker` exclusivamente no serviço `api` do respectivo ambiente.
   - **`sa-api`:** `roles/firebaseauth.admin` no projeto Firebase alvo (+ `roles/serviceusage.serviceUsageConsumer` se cross-project + API `identitytoolkit.googleapis.com`; **sem** `roles/iam.serviceAccountTokenCreator`) + acesso apenas ao secret `DATABASE_URL`.
   - **`sa-migrate`:** acesso apenas ao secret `DATABASE_DIRECT_URL`.
5. **Cuidados de Homologação (`APP_ENV=staging`):**
   - *Scale-to-zero* (`--min-instances=0`, `--max-instances=1`), **projeto Neon dedicado `todolist-staging` (`aws-us-east-1`)** isolado de `todolist-prod`, projeto Firebase Auth separado (domínio canônico em Authorized domains + callback `/__/auth/handler`), selo visual *"Ambiente de Homologação"*, `X-Robots-Tag: noindex, nofollow` e `/robots.txt` com `Disallow: /`.

## Consequências

### Positivas
- Encadear `api-mutation` após `api-lint-and-unit` e `web-mutation` após `web-quality-and-tests` evita gastar tempo de mutação quando lint ou unitários falham.
- `--diff` / `--incremental` mantêm PRs ágeis enquanto `main` e o `schedule` semanal garantem baseline completo sem drift e sem disparar deploy acidental.
- Imutabilidade criptográfica (`@sha256:...`) e menor privilégio IAM permanecem 100% intactos.

### Trade-offs e Pontos de Atenção
- Pacotes novos no GHCR nascem privados por padrão — no bootstrap da Subetapa 5.2 é necessário marcá-los como públicos.

## Valor Didático (Curso)
Ensina entrega contínua cloud-native com qualidade de ponta: 6 jobs de CI com mutation testing diferencial/incremental + semanal, smoke test real de proxy/CSRF, deploy por digest `@sha256:...`, WIF OIDC, Cloud Run Jobs e promoção imutável.
