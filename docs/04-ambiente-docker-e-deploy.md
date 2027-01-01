# 04 — Ambiente Docker, Custos (FinOps) e Deploy (Google Cloud Run + Neon + Firebase)

Este documento estabelece a regra fundamental **Docker-First** ([ADR-001](./05-adrs/ADR-001-monorepo-hibrido-e-docker-first.md)), a política **Open-Source-First e FinOps** ([ADR-009](./05-adrs/ADR-009-politica-open-source-first-e-finops.md)), a topologia de desenvolvimento e produção (**Go 1.27 + Node 26 LTS + PostgreSQL 18 / Neon + Firebase Auth + Google Cloud Run**) e a matriz de variáveis de ambiente.

---

## 1. Regra Inviolável: Docker-First em Desenvolvimento e Produção

> **Princípio obrigatório:** qualquer desenvolvedor (ou aluno do curso) deve conseguir clonar o repositório e executar **100% do projeto** (inclusive autenticação e testes!) sem instalar Go, Node.js, pnpm, Vite+, `sqlc`, Firebase CLI ou PostgreSQL na máquina host.

### Pré-requisitos na máquina do desenvolvedor (Alinhados ao `ADR-009`)
- **Runtime de containers compatível com Docker Compose v2:**
  - **Linux:** **Docker Engine** + plugin Compose (open source, Apache-2.0).
  - **macOS:** **Colima** (MIT) ou **Rancher Desktop** / **Podman Desktop** (Apache-2.0, com socket de compatibilidade Docker).
  - **Windows:** **Rancher Desktop** ou **Podman Desktop** (Apache-2.0) sobre WSL2.
- **Git** e terminal nativo do sistema operacional.
- **IDE (opcional com Dev Containers):** **Zed** (open source, usando `gopls` + Oxlint) como primeira opção recomendada, e **VS Code** (`golang.go` MIT) como fallback gratuito.

### O que a máquina host NÃO pode exigir
- Go (`go`), `sqlc`, `golangci-lint`, `air`, Node.js / NVM / Volta, `pnpm` / `npm`, `vp`, Firebase CLI (`firebase`), `gcloud`, `make` ou PostgreSQL local.

---

## 2. Arquitetura do Ambiente de Desenvolvimento (Docker)

Decisões formalizadas em [ADR-001](./05-adrs/ADR-001-monorepo-hibrido-e-docker-first.md):

1. **1 único `docker/dev.Dockerfile` multi-target (`UID/GID 1000`):**
   - Consolida os targets `node-base`, `go-base`, `web-dev`, `api-dev`, `firebase-emulator` e `workspace` no mesmo Dockerfile com `ARG USER_UID=1000` e `ARG USER_GID=1000`, eliminando drift de versões e conflitos de permissão no bind mount Linux.
2. **Serviços separados espelhando a produção (`compose.yaml` com `name: todolist` fixo):**
   - Fixar **`name: todolist`** no topo do `compose.yaml` unifica `COMPOSE_PROJECT_NAME` entre `./dev`, Zed e VS Code.
   - `postgres`: **PostgreSQL 18 (`postgres:18-alpine`)** com volume persistente montado em **`/var/lib/postgresql`** (respeitando `PGDATA=/var/lib/postgresql/18/docker`) e `healthcheck`.
   - `firebase-auth`: **Firebase Auth Emulator** (porta `9099`, projeto `demo-todolist`), permitindo cadastro, login e OAuth simulado 100% offline sem conta GCP nem internet.
   - `api`: target `api-dev` (**Go 1.27** + **`air`** hot reload), conectado a `postgres` e **`FIREBASE_AUTH_EMULATOR_HOST=firebase-auth:9099`** (sem `http://`).
   - `web`: target `web-dev` (`node:26-slim` + `pnpm`) rodando `pnpm exec vp dev` (`API_INTERNAL_URL=http://api:3001`, `FIREBASE_AUTH_EMULATOR_PUBLIC_URL=http://localhost:9099`, `nitro({ devServer: { accessControl: false } })` + `server.host: true`).
   - `cli` (`profiles: ["tools"]`): target `workspace` (**Go 1.27 + `gopls` + `golangci-lint` v2 + `sqlc` + Node 26 LTS + pnpm**) para executar qualquer tarefa do monorepo.
   - Perfil `prod` (`./dev prod` → `docker compose --profile prod up --build postgres firebase-auth migrate api-prod web-prod`): valida localmente **exatamente as imagens de produção** (`migrate` rodando `./api --migrate` → `api-prod` na porta `4001` + `web-prod` na porta `4000`, usando healthchecks nativos sem `curl`).
3. **Banco de testes em arquivo separado (`compose.test.yaml`):**
   - Define `postgres-test` (`postgres:18-alpine`) rodando em **`tmpfs`** montado em **`/var/lib/postgresql`** + serviço `cli-test` para testes de integração ultrarrápidos.
   - Manter `tmpfs` fora do `compose.yaml` principal garante compatibilidade total com o parser de `dockerComposeFile` do **Zed**.
4. **Caches Go e `.pnpm-store` sem conflitos:**
   - Volumes dedicados para `go_pkg_mod` (`/go/pkg/mod`) e `go_build_cache` (`/home/dev/.cache/go-build`).
   - Store do pnpm em volume dedicado fora de `node_modules` (`/pnpm-store`), evitando perda acidental em `rm -rf node_modules`.
5. **Interface de linha de comando (`docker compose` puro + wrapper `./dev` / `dev.ps1`):**
   - Todos os fluxos funcionam com `docker compose` puro (zero dependência de `make`).
   - O wrapper **`./dev`** (POSIX `sh`) e **`.\dev.ps1`** (PowerShell) expõem vocabulário unificado:
     - Ambiente: `./dev up`, `./dev up:d`, `./dev down`, `./dev logs`, `./dev ps`, `./dev shell`, `./dev prod`
     - Qualidade: `./dev check`, `./dev check:fix`, `./dev test`, `./dev test:int`, `./dev build`, `./dev verify`
     - Contratos, Banco e UI: `./dev sqlc`, `./dev openapi:gen`, `./dev db:add <nome>`, `./dev db:migrate`, `./dev db:seed`, `./dev ui:add <comp>`
   - **Autodetecção inteligente de Dev Container (`/.dockerenv`):** dentro do Dev Container, comandos de código executam `go`/`pnpm`/`sqlc`/`golangci-lint` diretamente, e `./dev up` detecta que os serviços já estão rodando e exibe as URLs ativas em vez de chamar `docker`.
6. **Dev Container Único (`.devcontainer/`):**
   - `.devcontainer/devcontainer.json` + `.devcontainer/compose.devcontainer.yaml` mantêm o serviço `workspace` (`sleep infinity`, `init: true`), entregando **`gopls`** (Go) e **TypeScript/Oxlint** na mesma janela no Zed e no VS Code. Na Subetapa 1.1 validaremos o path relativo de `dockerComposeFile` no Zed (usando Dockerfile fino em `.devcontainer/` como fallback se o bug conhecido de prefixo persistir).

---

## 3. Arquitetura do Ambiente de Produção (Docker)

Construída por **dois Dockerfiles multi-stage dedicados** (`docker/api.Dockerfile` e `docker/web.Dockerfile`) com cache mounts BuildKit (`--mount=type=cache`) para Go e pnpm:

1. **`docker/api.Dockerfile` (Go 1.27, binário estático, não-root, PID 1, `linux/amd64`):**
   - Estágio `build`: `golang:1.27-alpine` compila `CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -trimpath -ldflags="-s -w" -o /out/api ./cmd/api` (embutindo migrations Goose via `//go:embed`).
   - Estágio final `runner`: imagem mínima não-root (`gcr.io/distroless/static-debian12:nonroot` com `ca-certificates` e `tzdata`, ~20 MB totais!), expondo `ENTRYPOINT ["/api"]`.
   - O mesmo binário executa **`--migrate`** (no **Cloud Run Job `api-migrate`** usando `DATABASE_DIRECT_URL`) e **`--healthcheck`** (em `compose --profile prod`, sem precisar de `curl`/`wget`).
2. **`docker/web.Dockerfile` (Node 26 LTS, não-root, PID 1, `linux/amd64`):**
   - Estágio `builder`: `node:26-slim` + `pnpm`, instala dependências de `apps/web` com `--frozen-lockfile` e gera `.output/` via `pnpm exec vp build` (**proibição de `VITE_*` dependentes de ambiente**).
   - Estágio final `runner`: **`node:26-slim`**, usuário não-root `node`, copiando **apenas `.output/`** (zero `node_modules` e zero `pnpm`), `NODE_OPTIONS=--max-old-space-size=384`, `HOST=0.0.0.0`, `PORT=8080` (ou porta injetada pelo Cloud Run), healthcheck via `node -e "fetch(...)"` e `CMD ["node", ".output/server/index.mjs"]`.
3. **Graceful Shutdown e Saúde ([ADR-014](./05-adrs/ADR-014-observabilidade-slog-healthchecks-e-shutdown.md)):**
   - Processo principal como **PID 1** em ambos os containers (`/api` e `node`), encerrando limpo no `SIGTERM`/`SIGINT` com saída `0`.
   - Probes no Google Cloud Run apontam para `GET /health` (API) e `GET /api/health` (Web) para não falhar durante *cold start* do Neon; `GET /health/ready` testa `pool.Ping(ctx)`.

---

## 4. Estratégia de Deploy, Homologação (`staging`) e FinOps (Google Cloud Run + Neon + Firebase)

### Topologia de Produção e Homologação (GHCR → Google Cloud Run + Neon)

```mermaid
flowchart TB
    Internet(("Usuários / Aprovadores"))

    subgraph GH["GitHub Actions — Repositório Público (CI + CD + Promoção | WIF OIDC)"]
        CD["cd.yml (automático na main)\nBuild linux/amd64 (cache GHCR :buildcache)\n+ Smoke Test (postgres:18 + firebase-auth + --migrate + api + web + SIGTERM)"] --> GHCR[("GHCR Público ($0)\n...-api:<sha> / :staging / :production\n...-web:<sha> / :staging / :production")]
        Approve["Aprovação Humana / promote.yml\n(docker buildx imagetools create — sem rebuild)"] -. "Retag :production" .-> GHCR
    end

    subgraph GCP["Google Cloud Platform (Cloud Run Always Free + Firebase Auth)"]
        subgraph Staging["Ambiente: staging (Homologação — Scale-to-Zero)"]
            JobStg["Cloud Run Job\napi-migrate-staging (--migrate)"]
            WebStg["Cloud Run Público\nweb-staging (APP_ENV=staging, CSP, noindex)"]
            ApiStg["Cloud Run Privado (IAM)\napi-staging (Go 1.27 + ADC)"]
            WebStg <-->|"IAM OIDC + Cookie"| ApiStg
        end

        subgraph Prod["Ambiente: production (Produção — Scale-to-Zero / Always Free)"]
            JobProd["Cloud Run Job\napi-migrate-prod (--migrate)"]
            WebProd["Cloud Run Público\nweb-prod (APP_ENV=production, CSP)"]
            ApiProd["Cloud Run Privado (IAM)\napi-prod (Go 1.27 + ADC)"]
            WebProd <-->|"IAM OIDC + Cookie"| ApiProd
        end

        FB["Firebase Auth\n(Projeto Staging / Projeto Prod — até 50k MAUs grátis)"]
    end

    subgraph Neon["Neon (Serverless PostgreSQL 18 — Free Tier $0)"]
        NeonStg[("Branch: staging\n(Pooled p/ API | Direct p/ Job)")]
        NeonProd[("Branch: main\n(Pooled p/ API | Direct p/ Job)")]
    end

    GHCR -. "1. Job migrate -> api -> web (:<sha>)" .-> JobStg
    GHCR -. "1. Deploy (:<sha>)" .-> ApiStg
    GHCR -. "1. Deploy (:<sha>)" .-> WebStg
    GHCR -. "2. Após aprovação (:<sha>)" .-> JobProd
    GHCR -. "2. Deploy (:<sha>)" .-> ApiProd
    GHCR -. "2. Deploy (:<sha>)" .-> WebProd
    JobStg --> NeonStg
    ApiStg <--> NeonStg
    JobProd --> NeonProd
    ApiProd <--> NeonProd
    ApiStg <--> FB
    ApiProd <--> FB
    Internet -->|"Homologação (HTTPS)"| WebStg
    Internet -->|"Produção (HTTPS)"| WebProd
```

### Perfis de Custo e FinOps ([ADR-009](./05-adrs/ADR-009-politica-open-source-first-e-finops.md))

| Componente | Tier Gratuito / Custo Inicial | Proteção de Custos |
| --- | --- | --- |
| **GitHub Actions + GHCR** | **\$0** (repositório público) | Imagens públicas puxadas direto pelo Cloud Run (evita teto de 500 MB do Artifact Registry). |
| **Google Cloud Run (`api`, `web`, `migrate`)** | **\$0** dentro do **Always Free** (2M requests/mês, 180k vCPU-s, 360k GiB-s) | Requer cartão no billing GCP; configurar **Budget Alerts** (\$1/\$5/\$10), `--min-instances=0` e `--max-instances=2` (staging) / `5` (prod). |
| **Firebase Authentication** | **\$0** até **50.000 MAUs/mês** | Projetos separados para `staging` e `production`; **Emulator offline** no Docker em dev. |
| **Neon (PostgreSQL 18)** | **\$0** no Free Tier (sem cartão) | Branches `staging` e `main` com *scale-to-zero* automático. |
| **Alunos sem cartão de crédito** | **\$0** 100% local | `./dev prod` executa o stack completo de produção (Go binário + Nitro + Postgres 18 + Firebase Emulator) no Docker local. |

### Regras Operacionais de CD e Promoção ([ADR-016](./05-adrs/ADR-016-ci-cd-ghcr-e-google-cloud-run.md))
- **Autenticação GCP sem chaves JSON:** GitHub Actions autentica no Google Cloud via **Workload Identity Federation (OIDC)**.
- **Migrations em Cloud Run Job (pré-deploy):** `gcloud run jobs update ... --image=ghcr.io/.../api:<sha>` + `gcloud run jobs execute ... --wait` — se falhar, `api` e `web` nunca são atualizados.
- **Promoção imutável sem rebuild (`promote.yml`):** usa **`docker buildx imagetools create`** para aplicar `:production` e `:latest` na exata imagem `:<sha>` validada em `staging` e repete a sequência imutável (`api-migrate-prod` → `api-prod` → `web-prod`).
- **Cache BuildKit no GHCR:** `cache-from/to: type=registry,ref=ghcr.io/<owner>/<repo>/{api,web}:buildcache,mode=max` (escrita na `main`, leitura em PRs).

---

## 5. Matriz Consolidada de Variáveis de Ambiente (`.env.example`)

Todas as variáveis são validadas no boot do servidor HTTP (isoladas dos ramos CLI `--migrate`, `--export-openapi` e `--healthcheck`).

| Variável | Serviço | Obrigatória? | Exemplo / Regra |
| --- | :---: | :---: | --- |
| `APP_ENV` | `api`, `web` | Sim | `development` \| `staging` \| `production` (controla `/docs` Scalar, formato `slog`, selo de homologação e `noindex`) |
| `NODE_ENV` | `web` | Sim | `development` em dev; **`production` em `staging` e `production`** |
| `PORT` | `api`, `web` | Sim | `3001` (`api` dev) / `3000` (`web` dev); `8080` injetado automaticamente pelo Cloud Run |
| `HOST` | `web` | Não | `0.0.0.0` (padrão em Docker e Google Cloud Run) |
| `NODE_OPTIONS` | `web` | Prod | `--max-old-space-size=384` |
| `LOG_LEVEL` | `api` | Não | `info` (padrão); `error` nos testes |
| `DATABASE_URL` | `api` | Sim | Pooled Neon (`-pooler`) em nuvem; `postgres:18-alpine` em dev (usado pelo `pgxpool`) |
| `DATABASE_DIRECT_URL` | `api` (`--migrate`) | Sim (`--migrate`) | Direct Neon (sem `-pooler`) em nuvem; mesma URL de `DATABASE_URL` em dev |
| `FIREBASE_PROJECT_ID` | `api`, `web` | Sim | `demo-todolist` em dev; ID do projeto Firebase (`staging` ou `production`) na nuvem |
| `FIREBASE_AUTH_EMULATOR_HOST` | `api` | Apenas Dev/Test | `firebase-auth:9099` (**sem `http://`**); **ausente** em `staging`/`production` (onde usa ADC do Cloud Run) |
| `FIREBASE_PUBLIC_API_KEY` | `web` (SSR) | Sim | Chave pública do Firebase Web SDK lida em runtime no `__root.tsx` (em dev: `demo-key`) |
| `FIREBASE_PUBLIC_AUTH_DOMAIN` | `web` (SSR) | Sim | Domínio Auth do projeto Firebase (lido em runtime, **zero `VITE_*`**) |
| `FIREBASE_AUTH_EMULATOR_PUBLIC_URL` | `web` (SSR) | Apenas Dev | `http://localhost:9099` — instrui o browser a chamar `connectAuthEmulator(...)` em dev |
| `API_INTERNAL_URL` | `web` | Sim | `http://api:3001` (Docker) ou `https://todolist-api-<env>-<hash>.a.run.app` (Cloud Run) |
| `APP_URL` | `api`, `web` | Sim | URL pública do `web` (`http://localhost:3000` ou `https://...`) — base de CSRF `Origin` e cookie `Secure` |
| `CLOUD_RUN_IAM_AUTH` | `web` | Sim | `false` em dev; **`true` no Cloud Run** (anexa Google OIDC ID Token para chamar a API privada) |
| `TRUST_EDGE_PROXY` | `web` | Sim | `false` em dev (`socket.remoteAddress`); **`true` no Cloud Run** (extrai IP cliente do Google Front End) |
| `ALLOW_DB_SEED` | `api` (`--seed`) | Condicional | Deve ser `'true'`, `APP_ENV != 'production'` e `FIREBASE_AUTH_EMULATOR_HOST` definido |

*(Secrets/Vars do GitHub Actions: `GCP_WORKLOAD_IDENTITY_PROVIDER`, `GCP_SERVICE_ACCOUNT`, `GCP_PROJECT_ID`, `GCP_REGION` — sem eles o CD ainda compila, testa e publica no GHCR normalmente.)*
