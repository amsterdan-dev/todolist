# 04 — Ambiente Docker, Custos (FinOps) e Deploy na Railway

Este documento estabelece a regra fundamental **Docker-First**, a política **Open-Source-First** aplicada à infraestrutura ([ADR-025](./05-adrs/ADR-025-politica-open-source-first.md)), a topologia de desenvolvimento e produção, os perfis de custo e a matriz de variáveis de ambiente.

---

## 1. Regra Inviolável: Docker-First em Desenvolvimento e Produção

> **Princípio obrigatório:** qualquer desenvolvedor (ou aluno do curso) deve conseguir clonar o repositório e executar **100% do projeto** sem instalar Node.js, pnpm, Vite+, Turborepo ou PostgreSQL na máquina host.

### Pré-requisitos na máquina do desenvolvedor (Alinhados ao `ADR-025`)
- **Runtime de containers compatível com Docker Compose:**
  - **Linux:** **Docker Engine** + plugin Compose (open source, Apache-2.0).
  - **macOS:** **Colima** (MIT) ou **Rancher Desktop** / **Podman Desktop** (Apache-2.0).
  - **Windows:** **Rancher Desktop** ou **Podman Desktop** (Apache-2.0) sobre WSL2.
  - *(Nota `ADR-025`: o **Docker Desktop** é proprietário e exige licença paga para empresas grandes; ele funciona, mas não é obrigatório — sempre documentamos as opções open source acima.)*
- **Git** e terminal nativo do sistema operacional.
- **IDE (opcional com Dev Containers):** **Zed** (open source, suporte nativo a Dev Containers) como primeira opção recomendada, e **VS Code** (fallback gratuito com extensão *Dev Containers*).

### O que a máquina host NÃO pode exigir
- Node.js / NVM / Volta / Corepack, `pnpm` / `npm` / `yarn`, `vp` / `turbo`, `make` ou PostgreSQL local.

---

## 2. Arquitetura do Ambiente de Desenvolvimento (Docker)

Decisões formalizadas em [ADR-016](./05-adrs/ADR-016-monorepo-docker-compose-e-devcontainers.md) e refinadas após auditoria técnica:

1. **Serviços separados espelhando a produção (`compose.yaml`):**
   - `deps` (serviço de inicialização): compara o hash de `pnpm-lock.yaml` e executa `pnpm install --frozen-lockfile` uma única vez antes de `api` e `web` subirem (`condition: service_completed_successfully`), evitando *race conditions* de instalação simultânea.
   - `postgres`: PostgreSQL local com volume persistente e `healthcheck`.
   - `api`: Fastify + Better Auth + oRPC em modo dev com **`tsx watch`** (`depends_on: postgres` saudável + `deps` concluído).
   - `web`: TanStack Start em modo dev com *hot reload* (`API_INTERNAL_URL=http://api:3001`, validando o proxy same-origin na rede interna desde o dia 1).
   - `cli` (`profiles: ["tools"]`): compartilha os mesmos volumes para rodar comandos globais (`pnpm add`, `vp check`, `vp test`, `arch`, `drizzle-kit`, `db:seed`, `test:mutation`, `turbo`).
   - Perfil `prod` (`docker compose --profile prod up --build`): testa localmente **exatamente as imagens de produção** (`migrate` rodando `node dist/db/migrate.js` → `api-prod` + `web-prod`).
2. **Banco de testes em arquivo separado (`compose.test.yaml`):**
   - Define `postgres-test` rodando em **`tmpfs`** (RAM) para testes de integração ultrarrápidos (`docker compose -f compose.yaml -f compose.test.yaml ...`).
   - Manter `tmpfs` fora do `compose.yaml` principal garante compatibilidade total com o parser de `dockerComposeFile` do **Zed**.
3. **Volumes `pnpm` sem erro `EXDEV` nem `EACCES`:**
   - Unificar `PNPM_STORE_DIR` no mesmo filesystem/volume que armazena `node_modules` (ou usar `package-import-method=copy` quando necessário) para evitar erros `EXDEV` de hardlinks entre volumes distintos no Linux.
   - Pré-criar todos os diretórios de mount points (`node_modules`, `apps/*/node_modules`, `packages/*/node_modules`) com `chown` para o usuário não-root no `docker/dev.Dockerfile`, evitando `EACCES` no host Linux.
   - Mapear UID/GID do host para que arquivos criados no container (`pnpm-lock.yaml`, migrations SQL, componentes `shadcn`) tenham permissão normal no host.
4. **Interface de linha de comando (`docker compose` puro + atalho `./dev` / `dev.ps1`):**
   - Todos os fluxos funcionam com `docker compose` puro (zero dependência de `make`), compatível com Linux, macOS e Windows.
   - Para reduzir digitação tanto fora quanto dentro do Dev Container, centralizamos scripts raiz intuitivos no `package.json` (`pnpm check`, `pnpm check:fix`, `pnpm arch`, `pnpm test`, `pnpm test:int`, `pnpm verify` pré-PR, `pnpm db:generate`, `pnpm db:migrate`, `pnpm db:seed`, `pnpm ui:add <comp>`) e oferecemos um wrapper enxuto (~40 linhas) sem dependências extras: **`./dev`** (POSIX `sh`, Linux/macOS/Git Bash) e **`.\dev.ps1`** (PowerShell Windows).
   - O wrapper usa o mesmo vocabulário (`./dev up`, `./dev verify`, `./dev test:int`, `./dev db:migrate`, `./dev ui:add button`, `./dev prod`, `./dev help`), autodetecta se já está dentro do container (`/.dockerenv`) para chamar `pnpm` direto e imprime o comando `docker compose` real que está executando (mantendo transparência didática no curso).
5. **Dev Containers para Zed e VS Code (`.devcontainer/`):**
   - `.devcontainer/devcontainer.json` + `.devcontainer/compose.devcontainer.yaml` mantêm um serviço `workspace` (`sleep infinity`) compartilhando os mesmos volumes e rede, executando TypeScript LSP e Vite+/Oxc dentro do container.

---

## 3. Arquitetura do Ambiente de Produção (Docker)

Construída por **dois Dockerfiles multi-stage dedicados** (`docker/api.Dockerfile` e `docker/web.Dockerfile`):

1. **Multi-stage builds com `turbo prune --docker`:**
   - Isola apenas o app alvo (`@todolist/api` ou `@todolist/web`) e suas dependências internas (`packages/contracts`, `packages/tsconfig`).
   - `apps/web/vite.config.ts` é **100% autocontido** (sem importar `vite.config.ts` da raiz) para não quebrar o build após `turbo prune`.
   - **Proibição de `VITE_*` dependentes de ambiente:** nenhuma variável de build pode congelar `APP_ENV` ou URLs dentro do bundle cliente, garantindo que a imagem `web:<sha>` promovida de `staging` para `production` seja 100% imutável.
2. **Artefatos de Runtime Enxutos (`node:24-slim >= 24.16` LTS, não-root, PID 1):**
   - **Runtime Node pinado:** todas as imagens (dev e prod) usam **`node:24-slim` (`>= 24.16` LTS)**, garantindo estabilidade de longo prazo e `crypto.randomUUIDv7()` nativo sem dependência externa no domínio.
   - **`api.Dockerfile`:** compila com **`tsdown`** (ou `vp pack`) emitindo entrypoints explícitos **`dist/main/server.js`** e **`dist/db/migrate.js`** (mantendo `pino` externo e empacotando `@todolist/contracts`), e copia apenas `./migrations` (`*.sql` + `meta/_journal.json`, ancorado em `WORKDIR /app`) — **sem `drizzle-kit` nem `pnpm` na imagem final**. Executa `CMD ["node", "dist/main/server.js"]` em `host: '::'`.
   - **`web.Dockerfile`:** gera o servidor Node standalone via plugin **`nitro/vite` v3** do TanStack Start (`.output/server/index.mjs`), copiando **apenas `.output/`** (sem `node_modules`) para o estágio final `node:24-slim`, escutando em `HOST='::'` e `PORT`, com rota leve própria `GET /api/health` e `CMD ["node", ".output/server/index.mjs"]`.
3. **Graceful Shutdown e Saúde ([ADR-020](./05-adrs/ADR-020-observabilidade-healthchecks-e-graceful-shutdown.md)):**
   - Node como **PID 1** em ambos os containers, encerrando no `SIGTERM`/`SIGINT` com timeout de segurança de **10s** e saída `0`.
   - API expõe `GET /health` (liveness) e `GET /health/ready` (readiness com timeout de **2s** no `SELECT 1`).

---

## 4. Estratégia de Deploy, Homologação (`staging`) e Perfis de Custo (FinOps)

### Topologia de Produção e Homologação (GHCR → Railway)

```mermaid
flowchart TB
    Internet(("Usuários / Aprovadores"))

    subgraph GH["GitHub Actions — Repositório Público (CI + CD + Promoção)"]
        CD["cd.yml (automático na main)\nBuild linux/amd64 + Smoke Test (api + web)"] --> GHCR[("GHCR (Grátis)\n...-api:<sha> / :staging / :production\n...-web:<sha> / :staging / :production")]
        Approve["Aprovação Humana / promote.yml\n(docker buildx imagetools create — sem rebuild)"] -. "Retag :production" .-> GHCR
    end

    subgraph Railway["Projeto na Railway (Hobby Plan — Dois Ambientes Isolados)"]
        subgraph Staging["Ambiente: staging (Homologação — App Sleeping)"]
            WebStg["Web (Público — Nitro)\nAPP_ENV=staging\nnoindex + selo Homologação"]
            ApiStg["API (Rede Privada IPv6)\npre-deploy: node dist/db/migrate.js"]
            PGStg[("PostgreSQL Staging\n(Dados isolados / seed)")]
            WebStg <--> ApiStg
            ApiStg <--> PGStg
        end

        subgraph Prod["Ambiente: production (Produção — Always-on)"]
            WebProd["Web (Público — Nitro)\nAPP_ENV=production\nProxy /rpc/* e /api/auth/*"]
            ApiProd["API (Rede Privada IPv6)\npre-deploy: node dist/db/migrate.js"]
            PGProd[("PostgreSQL Produção\n(Dados reais)")]
            WebProd <--> ApiProd
            ApiProd <--> PGProd
        end
    end

    GHCR -. "1. Deploy sequencial (:staging: api → web)" .-> ApiStg
    GHCR -. "1. Deploy sequencial (:staging: api → web)" .-> WebStg
    GHCR -. "2. Após aprovação (:production: api → web)" .-> ApiProd
    GHCR -. "2. Após aprovação (:production: api → web)" .-> WebProd
    Internet -->|"Homologação (HTTPS)"| WebStg
    Internet -->|"Produção (HTTPS)"| WebProd
```

### Perfis de Custo e Conformidade com o `ADR-025` (FinOps)

O **GitHub** (Actions, GHCR, Rulesets e Environments com Required Reviewers) é **100% gratuito em repositórios públicos** — portanto, o repositório do projeto/curso é **público** (em repositórios privados, `workflow_dispatch` manual em `promote.yml` funciona gratuitamente, enquanto Rulesets exige Pro e Environments com Required Reviewers exige Enterprise).

Na hospedagem, documentamos explicitamente três perfis para conciliar o ambiente real do mantenedor com a barreira financeira zero para alunos:

| Perfil | Custo Real | Topologia | Quando Usar |
| --- | :---: | --- | --- |
| **1. Produção do Projeto (Mantenedor — Oficial)** | **~US\$ 5–12/mês** (Railway Hobby já assinado) | Railway **Hobby Plan** com **2 ambientes** (`staging` em *App Sleeping* + `production` *always-on*, 6 serviços, 2 volumes) puxando imagens do GHCR. | Aplicação oficial em produção + homologação contínua para validação de stakeholders. |
| **2. Perfil Curso / Gratuito (Alunos)** | **\$0** (sem cartão) | GitHub público + **1 ambiente único na Railway Free** (`web` + `api` + `postgres` = limite exato de 3 serviços + 1 volume, com App Sleeping) + `docker compose --profile prod up` local para homologação. | Alunos e portfólio com custo zero (100% aderente ao [ADR-025](./05-adrs/ADR-025-politica-open-source-first.md)). |
| **3. Exit Strategy 100% Open Source (Self-Hosted)** | **~€4–5/mês fixos** (ou **\$0** Oracle ARM) | **Coolify (Apache-2.0)** rodando os mesmos containers do GHCR (`staging` + `production` + 2 Postgres) em 1 VPS barata. | Menor custo fixo para 2 ambientes reais e saída completa de lock-in proprietário. |

### Regras Operacionais de CD e Promoção (`ADR-023` e `ADR-024`)
- **Pre-deploy command (em `staging` e `production`):** `node dist/db/migrate.js` no serviço `api` — se falhar, a Railway aborta o rollout antes da troca de tráfego.
- **Promoção imutável sem rebuild (`promote.yml`):** usa **`docker buildx imagetools create`** para aplicar `:production` e `:latest` na exata imagem `:<sha>` validada em `staging`.
- **Redeploy sequencial com polling real:** como `railway redeploy` é assíncrono, o workflow salva o ID do deployment anterior de `api`, dispara `railway redeploy --service api --yes`, faz **polling com timeout** em `railway deployment list --service api --limit 1 --json` + `jq` aguardando status `SUCCESS` (abortando em `FAILED`/`CRASHED`), e só então aciona o `redeploy` de `web`.
- **Cache BuildKit:** `cache-from: type=gha` e `cache-to: type=gha,mode=max` no GitHub Actions.

---

## 5. Matriz Consolidada de Variáveis de Ambiente (`.env.example`)

Todas as variáveis são validadas no boot via **Zod v4** (falha rápida se faltar variável obrigatória).

| Variável | Serviço | Obrigatória? | Exemplo / Regra |
| --- | :---: | :---: | --- |
| `NODE_ENV` | `api`, `web` | Sim | `development` em dev; **`production` em `staging` e `production`** |
| `APP_ENV` | `api`, `web` | Sim | `development` \| `staging` \| `production` (controla `/docs`, `pino-pretty`, selo de homologação e `noindex`) |
| `PORT` | `api`, `web` | Sim | `3001` (`api`), `3000` (`web`) — injetado pela Railway em nuvem |
| `HOST` | `api`, `web` | Sim | `::` (suporta IPv4 e rede interna IPv6 `*.railway.internal`) |
| `LOG_LEVEL` | `api` | Não | `info` (padrão); `silent` nos testes |
| `DATABASE_URL` | `api` | Sim | `postgresql://postgres:docker@postgres:5432/todolist` (em nuvem: rede privada Railway) |
| `API_INTERNAL_URL` | `web` | Sim | `http://api:3001` (Docker) ou `http://api.railway.internal:3001` (Railway) |
| `APP_URL` | `api`, `web` | Sim | URL pública do `web` (ex.: `http://localhost:3000` ou `https://...`) — base do Better Auth, CSRF `Origin` e `useSecureCookies` |
| `BETTER_AUTH_SECRET` | `api` | Sim | String aleatória com **mínimo 32 caracteres** (nunca versionar valor real) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | `api` | Condicional | Devem ser preenchidos **em par** (validação Zod `.refine()`); se ambos vazios, botão Google fica oculto |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | `api` | Condicional | Devem ser preenchidos **em par** (validação Zod `.refine()`); se ambos vazios, botão GitHub fica oculto |
| `ALLOW_DB_SEED` | `api` (`db:seed`) | Condicional | Deve ser `'true'` e `APP_ENV !== 'production'` para o seed executar |
| `ENABLE_REDACT` | `web` (build) | Não | `'true'` (padrão); `'false'` ativa fallback imediato para React padrão |

*(Secrets do GitHub Actions: `RAILWAY_STAGING_TOKEN` e `RAILWAY_PRODUCTION_TOKEN`, opcionais — sem eles o CD apenas publica as imagens testadas no GHCR.)*
