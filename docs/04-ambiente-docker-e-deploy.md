# 04 — Ambiente Docker, Custos (FinOps) e Deploy (Google Cloud Run + Neon + Firebase)

Este documento estabelece a regra fundamental **Docker-First** ([ADR-001](./05-adrs/ADR-001-monorepo-hibrido-e-docker-first.md)), a política **Open-Source-First e FinOps** ([ADR-009](./05-adrs/ADR-009-politica-open-source-first-e-finops.md)), a topologia de desenvolvimento e produção (**Go 1.27 + Node 26 LTS + PostgreSQL 18 / Neon + Firebase Auth + Google Cloud Run**), o catálogo unificado `./dev` (incluindo cobertura, fuzzing e mutation testing) e a matriz de variáveis de ambiente.

---

## 1. Regra Inviolável: Docker-First em Desenvolvimento e Produção

> **Princípio obrigatório:** qualquer desenvolvedor (ou aluno do curso) deve conseguir clonar o repositório e executar **100% do projeto** (inclusive autenticação offline, testes `-race`, fuzzing e **mutation testing `gremlins` + `StrykerJS`**!) sem instalar Go, Node.js, pnpm, Vite+, `sqlc`, `gremlins`, `stryker`, Firebase CLI ou PostgreSQL na máquina host.

### Pré-requisitos na máquina do desenvolvedor (Alinhados ao `ADR-009`)
- **Runtime de containers compatível com Docker Compose v2:**
  - **Linux:** **Docker Engine** + plugin Compose (open source, Apache-2.0).
  - **macOS:** **Colima** (MIT) ou **Rancher Desktop** / **Podman Desktop** (Apache-2.0, com socket de compatibilidade Docker).
  - **Windows:** **Rancher Desktop** ou **Podman Desktop** (Apache-2.0) sobre WSL2.
- **Git** e terminal nativo do sistema operacional.
- **IDE (opcional com Dev Containers):** **Zed** (open source, usando `gopls` + Oxlint) como primeira opção recomendada, e **VS Code** (`golang.go` MIT) como fallback gratuito.

### O que a máquina host NÃO pode exigir
- Go (`go`), `sqlc`, `golangci-lint`, `gremlins`, `air`, Node.js / NVM / Volta, `pnpm` / `npm`, `vp`, `stryker`, Firebase CLI (`firebase`), `gcloud`, `make` ou PostgreSQL local.

---

## 2. Arquitetura do Ambiente de Desenvolvimento (Docker)

Decisões formalizadas em [ADR-001](./05-adrs/ADR-001-monorepo-hibrido-e-docker-first.md):

1. **1 único `docker/dev.Dockerfile` multi-target baseado em Debian glibc (`UID/GID 1000`):**
   - Consolida os targets `node-base`, `go-base`, `web-dev`, `api-dev`, `firebase-emulator` e `workspace` no mesmo Dockerfile:
     - `go-base`: **`golang:1.27-trixie`** (ou `bookworm`, **glibc + `gcc`** — obrigatório para `go test -race ./...`) com **`go-gremlins/gremlins`** pinado (**`ARG GREMLINS_VERSION=v0.10.0`**, Apache-2.0, jamais `@latest`) instalado em `/usr/local/bin/gremlins` (acessível por `USER dev`, **nunca** presente em `docker/api.Dockerfile`).
     - `node-base`: `node:26-slim` (**sem Chromium**, pois a v1 trava `jsdom` para testes de UI + StrykerJS), renomeando o usuário `node` (UID/GID `1000`) para `dev` (`usermod -l dev -d /home/dev -m node && groupmod -n dev node`) e pré-criando com `mkdir -p` + `chown -R 1000:1000` todos os pontos de montagem de volume (`/go/pkg/mod`, `/home/dev/.cache/go-build`, `/pnpm-store`, `/workspace/apps/web/node_modules`) antes de `USER dev`.
     - `firebase-emulator`: herda direto de **`node-base`** (**Node.js puro, sem Java/JRE** — `--only auth` não usa Java e economiza >200 MB) com `firebase-tools` pinado (`>=13`/`14`) e healthcheck HTTP em `http://127.0.0.1:9099/`.
2. **Serviços separados espelhando a produção (`compose.yaml` com `name: todolist` fixo):**
   - `name: todolist` no topo unifica `COMPOSE_PROJECT_NAME` entre `./dev`, Zed e VS Code.
   - `postgres`: **PostgreSQL 18 (`postgres:18-alpine`)** com volume persistente montado em **`/var/lib/postgresql`** (respeitando `PGDATA=/var/lib/postgresql/18/docker`) e `healthcheck`.
   - `firebase-auth`: **Firebase Auth Emulator** lendo **`firebase.json`** (`"host": "0.0.0.0"`, porta `9099`, `"ui": { "enabled": false }`), projeto `demo-todolist`, 100% offline.
   - `api`: target `api-dev` (**Go 1.27** + **`air`** com `tmp_dir = "/tmp/air"`, binário `/tmp/air/api`, `poll = true`, `poll_interval = 500`, `send_interrupt = true`, `kill_delay = "500ms"`), conectado a `postgres` e **`FIREBASE_AUTH_EMULATOR_HOST=firebase-auth:9099`** (sem `http://`).
   - `web`: target `web-dev` (`node:26-slim` + `pnpm` v10+ com `onlyBuiltDependencies`) rodando `pnpm exec vp dev` (`API_INTERNAL_URL=http://api:3001`, `FIREBASE_AUTH_EMULATOR_PUBLIC_URL=http://localhost:9099`, `nitro({ devServer: { accessControl: false } })`, `server.host: true` e `server.allowedHosts: ['localhost', '127.0.0.1', 'web']`).
   - `cli` (`profiles: ["tools"]`): target `workspace` (**Go 1.27 + `gopls` + `golangci-lint` v2 + `sqlc` + `gremlins@v0.10.0` + Node 26 LTS + pnpm**) com **`NODE_OPTIONS=--max-old-space-size=2048`** para testes e mutação (evitando OOM do StrykerJS, enquanto `docker/web.Dockerfile` mantém `384` em produção).
   - Perfil `prod` (`./dev prod` → `docker compose --profile prod up --build postgres firebase-auth migrate api-prod web-prod`): valida localmente **exatamente as imagens de produção**, mantendo `PORT=8080` interno nos containers mapeados para `4001:8080` (`api-prod`) e `4000:8080` (`web-prod`) no host, com `API_INTERNAL_URL=http://api-prod:8080`, `CLOUD_RUN_IAM_AUTH=false`, `TRUST_EDGE_PROXY=false` e healthchecks nativos sem `curl`.
3. **Banco de testes em arquivo separado (`compose.test.yaml`):**
   - Define `postgres-test` (`postgres:18-alpine`) rodando em **`tmpfs`** montado em **`/var/lib/postgresql`** (mantendo entrypoint oficial como `root` para ajustar permissões do UID `70` `postgres`) + serviço `cli-test` (conectado a `postgres-test` e `firebase-auth`).
   - Manter `tmpfs` fora do `compose.yaml` principal garante compatibilidade total com o parser de `dockerComposeFile` do **Zed**.
4. **Workspace Go (`go.work`), Caches e `.pnpm-store`:**
   - **`go.work`** na raiz (`go 1.27` + `use ./apps/api`) permite que `gopls` no Zed e VS Code funcione imediatamente ao abrir `/workspace`; builds de produção, `go test` e `gremlins` executam sempre com **`GOWORK=off`**.
   - Volumes dedicados para `go_pkg_mod` (`/go/pkg/mod`), `go_build_cache` (`/home/dev/.cache/go-build`) e `/pnpm-store` (fora de `node_modules`).
5. **Catálogo Unificado do Wrapper `./dev` e `dev.ps1` (autodetectando `/.dockerenv`):**
   - **Ambiente:** `./dev up`, `./dev up:d`, `./dev down`, `./dev logs`, `./dev ps`, `./dev shell`, `./dev prod`
   - **Lint, Build e Contratos:** `./dev check`, `./dev check:fix`, `./dev build`, `./dev sqlc`, `./dev openapi:gen`, `./dev db:add <nome>`, `./dev db:migrate`, `./dev db:seed`, `./dev ui:add <comp>`
   - **Testes Rápidos e Cobertura:**
     - `./dev test` — loop TDD rápido (< 10s): Go `GOWORK=off go test -race -count=1 ./...` + Web `pnpm --dir apps/web test` (`unit` + `ui`);
     - `./dev test:cov` — gates de cobertura por camada: Go `apps/api/scripts/check-coverage.sh` + Web `pnpm --dir apps/web test:cov` (`v8` por glob `perFile: true`);
     - `./dev test:api` / `./dev test:web` / `./dev test:web:watch` — suíte dedicada por ponta e modo watch TDD;
     - `./dev test:int` — `compose.test.yaml` `cli-test`: `GOWORK=off go test -race -tags=integration -p 1 -count=1 ./...` (`postgres-test` `tmpfs` + `firebase-auth` Emulator);
     - `./dev test:ssr` — `pnpm --dir apps/web build && pnpm --dir apps/web test:ssr` (smoke real sobre `.output/server/index.mjs`);
     - `./dev test:fuzz` — `apps/api/scripts/run-fuzz.sh` (`-fuzztime=5s` nos 7 alvos críticos de domínio e segurança).
   - **Mutation Testing Multi-Camada:**
     - `./dev test:mutate` — mutação rápida pré-PR nas duas pontas: Go `apps/api/scripts/run-gremlins-diff.sh origin/main` + Web `NODE_OPTIONS=--max-old-space-size=2048 pnpm --dir apps/web test:mutate` (`--incremental` + `scripts/check-mutation-thresholds.mjs`);
     - `./dev test:mutate:full` — mutação completa limpa (idêntica à `main`/semanal): Go `GOWORK=off gremlins unleash --schemata` + Web `pnpm --dir apps/web test:mutate:full` (`--incremental --force` + `check-mutation-thresholds.mjs`);
     - `./dev test:mutate:api [args...]` / `./dev test:mutate:web [glob]` — mutação focada em pacote ou arquivo durante TDD.
   - **Gate Completo Pré-PR (`./dev verify`):** `golangci-lint fmt --diff` + `golangci-lint run` (15+ regras `depguard`) + `sqlc generate && git diff --exit-code apps/api/internal/features/` + `--export-openapi` sync + `./dev test:cov` + `./dev test:fuzz` + `./dev test:int` + Web `vp check` + `check:arch` (20 regras) + OpenAPI SDK sync + `vp build` + `./dev test:ssr` + `./dev test:mutate`.
6. **Dev Container Único (`.devcontainer/`):**
   - Usa target `workspace` (`sleep infinity`, `init: true`), entregando **`gopls` (via `go.work`)**, `golangci-lint` v2, `sqlc`, `gremlins@v0.10.0` e **TypeScript/Oxlint** no Zed e no VS Code (`golang.go` MIT). Validar o path relativo de `dockerComposeFile` no Zed já na Subetapa 1.1 (com fallback para Dockerfile fino em `.devcontainer/` se necessário).

---

## 3. Arquitetura do Ambiente de Produção (Docker)

Construída por **dois Dockerfiles multi-stage dedicados** (`docker/api.Dockerfile` e `docker/web.Dockerfile`) com cache mounts BuildKit (`--mount=type=cache`) para Go e pnpm — **excluindo totalmente ferramentas de teste e mutação (`gremlins`, `stryker`, `vitest`, `jsdom`)**:

1. **`docker/api.Dockerfile` (Go 1.27, binário estático, não-root, PID 1, `linux/amd64`):**
   - Estágio `builder`: mesma versão patch **`golang:1.27.x-trixie`** (ou `bookworm`, compartilhando layer cache com `dev.Dockerfile`), `ENV GOWORK=off`, compilando `CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -trimpath -ldflags="-s -w" -o /out/api ./cmd/api` (embutindo migrations SQL via `//go:embed`).
   - Estágio final `runner`: **`gcr.io/distroless/static-debian12:nonroot`** (ou `static-debian13:nonroot` — inclui `ca-certificates`, `tzdata` e usuário `nonroot` UID `65532`, ~20 MB totais!), expondo `ENTRYPOINT ["/api"]`.
   - O mesmo binário executa **`--migrate`** (no **Cloud Run Job `api-migrate`** usando `DATABASE_DIRECT_URL`) e **`--healthcheck`** (lendo `os.Getenv("PORT")` com fallback `8080`, dispensando `curl`/`wget`).
2. **`docker/web.Dockerfile` (Node 26 LTS, não-root, PID 1, `linux/amd64`):**
   - Estágio `builder`: `node:26-slim` + `pnpm`, instala dependências de `apps/web` com `--frozen-lockfile` e gera `.output/` via `pnpm exec vp build` (**proibição de `VITE_*` dependentes de ambiente**).
   - Estágio final `runner`: **`node:26-slim`**, usuário não-root `node`, copiando **apenas `.output/`** (zero `node_modules` e zero `pnpm`), `NODE_OPTIONS=--max-old-space-size=384`, `HOST=0.0.0.0`, `PORT=8080`, healthcheck validando status `2xx` via `node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/api/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"` e `CMD ["node", ".output/server/index.mjs"]`.
3. **Graceful Shutdown e Saúde ([ADR-014](./05-adrs/ADR-014-observabilidade-slog-healthchecks-e-shutdown.md)):**
   - Processo principal como **PID 1** em ambos os containers (`/api` e `node`), encerrando limpo no `SIGTERM`/`SIGINT` com saída `0` (`srv.Shutdown(8s)` + `pool.Close()` no Go antes do `SIGKILL` de 10s do Cloud Run).
   - Probes no Google Cloud Run apontam para `GET /health` (API) e `GET /api/health` (Web); `GET /health/ready` é exclusivo para checagem pontual/pós-deploy (nunca monitoração contínua, preservando o *scale-to-zero* do Neon).

---

## 4. Estratégia de Deploy, Homologação (`staging`) e FinOps (Google Cloud Run + Neon + Firebase)

### Topologia de Produção e Homologação (GHCR `@sha256:...` → Google Cloud Run `us-east1` + Neon `aws-us-east-1`)

```mermaid
flowchart TB
    Internet(("Usuários / Aprovadores"))

    subgraph GH["GitHub Actions — Repositório Público (CI 6 jobs + CD + Promoção | WIF OIDC)"]
        CD["cd.yml (main | push && success)\nBuild linux/amd64 (cache GHCR :buildcache)\n+ Smoke Test (postgres:18 + firebase-auth + --migrate + api + web + proxy 401/CSRF 403 + SIGTERM)"] --> GHCR[("GHCR Público ($0)\n...-api@sha256:... (:sha, :staging, :production)\n...-web@sha256:... (:sha, :staging, :production)")]
        Approve["Aprovação Humana / promote.yml\n(docker buildx imagetools create — sem rebuild)"] -. "Retag :production (mesmo @sha256:...)" .-> GHCR
    end

    subgraph GCP["Google Cloud Platform (Cloud Run us-east1 Tier 1 + Firebase Auth)"]
        subgraph Staging["Ambiente: staging (Homologação — Scale-to-Zero)"]
            JobStg["Cloud Run Job\napi-migrate-staging (--args=\"--migrate\")"]
            WebStg["Cloud Run Público (sa-web)\nweb-staging (APP_ENV=staging, CSP nonce, noindex)"]
            ApiStg["Cloud Run Privado IAM (sa-api)\napi-staging (Go 1.27 distroless + ADC)"]
            WebStg <-->|"IAM OIDC + Cookie + X-Client-IP"| ApiStg
        end

        subgraph Prod["Ambiente: production (Produção — Always Free Tier 1)"]
            JobProd["Cloud Run Job\napi-migrate-prod (--args=\"--migrate\")"]
            WebProd["Cloud Run Público (sa-web)\nweb-prod (APP_ENV=production, CSP nonce)"]
            ApiProd["Cloud Run Privado IAM (sa-api)\napi-prod (Go 1.27 distroless + ADC)"]
            WebProd <-->|"IAM OIDC + Cookie + X-Client-IP"| ApiProd
        end

        FB["Firebase Auth\n(Projeto Staging / Projeto Prod — Authorized domains configurados)"]
    end

    subgraph Neon["Neon aws-us-east-1 (Serverless PostgreSQL 18 — Free Tier $0)"]
        NeonStg[("Branch: staging\n(Pooled -> sa-api | Direct -> sa-migrate)")]
        NeonProd[("Branch: main\n(Pooled -> sa-api | Direct -> sa-migrate)")]
    end

    GHCR -. "1. update --image=...@sha256:... (Job -> api -> web)" .-> JobStg
    GHCR -. "1. update --image=...@sha256:..." .-> ApiStg
    GHCR -. "1. update --image=...@sha256:..." .-> WebStg
    GHCR -. "2. Após aprovação (@sha256:...)" .-> JobProd
    GHCR -. "2. update --image=...@sha256:..." .-> ApiProd
    GHCR -. "2. update --image=...@sha256:..." .-> WebProd
    JobStg --> NeonStg
    ApiStg <--> NeonStg
    JobProd --> NeonProd
    ApiProd <--> NeonProd
    ApiStg <--> FB
    ApiProd <--> FB
    Internet -->|"URL canônica HTTPS (308 se legada)"| WebStg
    Internet -->|"URL canônica HTTPS (308 se legada)"| WebProd
```

### Perfis de Custo e FinOps ([ADR-009](./05-adrs/ADR-009-politica-open-source-first-e-finops.md))

| Componente | Tier Gratuito / Região | Proteção de Custos e Flags |
| --- | --- | --- |
| **GitHub Actions + GHCR** | **\$0** (repositório público) | Tornar pacotes públicos no bootstrap; deploy por **`@sha256:...`** elimina cache de 1h no Cloud Run e evita o teto de 500 MB do Artifact Registry. |
| **Google Cloud Run (`api`, `web`, `migrate`)** | **\$0** no **Always Free** em **`us-east1` (Tier 1)** (evitar `southamerica-east1` Tier 2 que custa 20–40% mais) | Cartão no billing GCP + **Budget Alerts** (\$1/\$5/\$10); Services: `--min-instances=0`, `--max-instances=2` (`staging`) / `5` (`prod`), `--memory=256Mi` (API) / `512Mi` (Web), `--cpu-boost`, `--timeout=60s`, startup/liveness probes em `/health` e `/api/health`; Job: `--tasks=1`, `--max-retries=0`, `--task-timeout=300s`, `--args="--migrate"`. |
| **Firebase Authentication** | **\$0** até **50.000 MAUs/mês** | Projetos separados (`staging`/`production`), cadastrar domínios canônicos em **Authorized domains** + callback `https://<authDomain>/__/auth/handler` no Google/GitHub OAuth; Emulator offline no Docker. |
| **Neon (PostgreSQL 18)** | **\$0** no Free Tier em **`aws-us-east-1`** (sem cartão) | Branches `staging` e `main` com *scale-to-zero*; nunca apontar monitoração contínua para `/health/ready`. |
| **Alunos sem cartão de crédito** | **\$0** 100% local | `./dev prod` executa o stack completo de produção (Go `distroless` + Nitro + Postgres 18 + Firebase Emulator) no Docker local. |

### Regras Operacionais de Bootstrap, IAM, CD e Promoção ([ADR-016](./05-adrs/ADR-016-ci-cd-ghcr-e-google-cloud-run.md))
- **URL canônica determinística:** padronizar `https://<svc>-<project-number>.<region>.run.app` como `APP_URL` e `API_INTERNAL_URL` (redirecionando `308` caso a URL legada `*.a.run.app` seja acessada).
- **Segregação de Service Accounts (menor privilégio):**
  - `sa-deploy` (WIF OIDC restrito por `attribute.repository`/GitHub Environment): `roles/run.developer` + `roles/iam.serviceAccountUser` nas SAs de runtime (sem `roles/run.admin`, pois CD usa `gcloud run jobs/services update`).
  - `sa-web`: `roles/run.invoker` exclusivamente no serviço `api` (`--no-allow-unauthenticated`, `--ingress=all`).
  - `sa-api`: `roles/firebaseauth.admin` no projeto Firebase alvo (+ `roles/serviceusage.serviceUsageConsumer` em cross-project + API `identitytoolkit.googleapis.com`; sem `roles/iam.serviceAccountTokenCreator`) + acesso apenas ao secret `DATABASE_URL`.
  - `sa-migrate`: acesso apenas ao secret `DATABASE_DIRECT_URL`.
- **Cache BuildKit no GHCR:** `cache-from/to: type=registry,ref=ghcr.io/<owner>/<repo>/{api,web}:buildcache,mode=max` (escrita na `main`, leitura em PRs).

---

## 5. Matriz Consolidada de Variáveis de Ambiente (`.env.example`)

Todas as variáveis são validadas no boot do servidor HTTP (isoladas dos ramos CLI `--migrate`, `--export-openapi` e `--healthcheck`).

| Variável | Serviço | Obrigatória? | Exemplo / Regra |
| --- | :---: | :---: | --- |
| `APP_ENV` | `api`, `web` | Sim | `development` \| `staging` \| `production` (controla `/docs` Scalar, formato `slog`, selo de homologação e `noindex`) |
| `NODE_ENV` | `web` | Sim | `development` em dev; **`production` em `staging` e `production`** |
| `PORT` | `api`, `web` | Não | Padrão `3001` (`api` dev) / `3000` (`web` dev) / `8080` (prod e Cloud Run) |
| `HOST` | `web` | Não | `0.0.0.0` (padrão em Docker e Google Cloud Run) |
| `NODE_OPTIONS` | `web` / `cli` | Prod / Mutação | `--max-old-space-size=384` em prod (`web.Dockerfile`); `--max-old-space-size=2048` no `cli` para `StrykerJS` |
| `LOG_LEVEL` | `api` | Não | `info` (padrão); `error` nos testes |
| `DATABASE_URL` | `api` | Sim | Pooled Neon (`-pooler`) em nuvem; `postgres:18-alpine` em dev (acessado por `sa-api`) |
| `DATABASE_DIRECT_URL` | `api` (`--migrate`) | Sim (`--migrate`) | Direct Neon (sem `-pooler`) em nuvem; mesma URL de `DATABASE_URL` em dev (acessado por `sa-migrate`) |
| `DATABASE_POOL_MAX_CONNS` | `api` | Não | `5` (padrão recomendado para `pgxpool` sobre Neon Free/Serverless) |
| `FIREBASE_PROJECT_ID` | `api`, `web` | Sim | `demo-todolist` em dev; ID do projeto Firebase (`staging` ou `production`) na nuvem |
| `FIREBASE_AUTH_EMULATOR_HOST` | `api`, `cli-test`, `--seed` | Apenas Dev/Test/CI | `firebase-auth:9099` (Docker) ou `127.0.0.1:9099` (CI), **sem `http://`**; **proibida em `production`** (boot falha se definida) |
| `FIREBASE_PUBLIC_API_KEY` | `web` (SSR `createServerFn`) | Sim | Chave pública do Firebase Web SDK lida em runtime no `__root.tsx` (em dev: `demo-key`) |
| `FIREBASE_PUBLIC_AUTH_DOMAIN` | `web` (SSR `createServerFn`) | Sim | `demo-todolist.firebaseapp.com` em dev; `<project>.firebaseapp.com` em `staging`/`production` (**zero `VITE_*`**) |
| `FIREBASE_AUTH_EMULATOR_PUBLIC_URL` | `web` (SSR `createServerFn`) | Apenas Dev | `http://localhost:9099` — instrui o browser a chamar `connectAuthEmulator(...)` apenas em `development` |
| `API_INTERNAL_URL` | `web` | Sim | `http://api:3001` (dev), `http://api-prod:8080` (`./dev prod`) ou URL canônica `https://todolist-api-<env>-<num>.us-east1.run.app` (Cloud Run) |
| `APP_URL` | `api`, `web` | Sim | URL pública canônica do `web` (`http://localhost:3000` em dev, `http://localhost:4000` em `./dev prod`, ou URL canônica Cloud Run) |
| `CLOUD_RUN_IAM_AUTH` | `web` | Sim | `false` em dev / `./dev prod`; **`true` no Cloud Run** (anexa Google OIDC ID Token para chamar a API privada) |
| `TRUST_EDGE_PROXY` | `web`, `api` | Sim | `false` em dev / `./dev prod`; **`true` no Cloud Run** (`web` extrai IP rightmost → `X-Client-IP`; `api` valida `X-Client-IP`) |
| `ALLOW_DB_SEED` | `api` (`--seed`) | Condicional | Deve ser `'true'`, `APP_ENV != 'production'` e `FIREBASE_AUTH_EMULATOR_HOST` definido |

*(GitHub Environments `staging` e `production` guardam cada um suas próprias variáveis/secrets: `GCP_WORKLOAD_IDENTITY_PROVIDER`, `GCP_DEPLOY_SERVICE_ACCOUNT`, `GCP_PROJECT_ID`, `GCP_REGION=us-east1` — permitindo inclusive projetos GCP/Firebase totalmente separados entre `staging` e `production`.)*
