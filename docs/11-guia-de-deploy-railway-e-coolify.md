# 11 — Guia Operacional de Deploy (GitHub, Railway Hobby, Perfil Curso \$0 e Coolify)

Este guia reúne o passo a passo operacional para ativar a governança no GitHub e colocar o projeto no ar em qualquer um dos três perfis documentados no [04 — Ambiente Docker e Deploy](./04-ambiente-docker-e-deploy.md) e no [ADR-024](./05-adrs/ADR-024-ambiente-homologacao-staging-e-promocao-producao.md).

---

## 1. Governança no GitHub (Repositório Público — Grátis)

1. **Aplicar o Ruleset da `main`** (`.github/ruleset-main.json`):
   ```bash
   gh api --method POST repos/amsterdan-dev/todolist/rulesets --input .github/ruleset-main.json
   ```
   Isso garante: proteção contra delete/force-push, histórico linear, apenas PR com **Squash merge** e checks obrigatórios (`Conventional PR Title`, `Quality, Tests & Builds`, `Production Docker Build`).
2. **Criar o Environment `production`** em *Settings → Environments → New environment → `production`*:
   - Marque **Required reviewers** e adicione o aprovador humano.
   - Assim o workflow [`promote.yml`](../.github/workflows/promote.yml) só promove `:staging` → `:production` após aprovação explícita.
3. **Tornar os pacotes GHCR públicos** (ou vincular ao repositório) em *Packages → `todolist-api` e `todolist-web` → Package settings → Change visibility → Public*, para que a Railway/Coolify baixe as imagens sem token extra.

---

## 2. Perfil 1 — Produção Oficial do Projeto (Railway Hobby: `staging` + `production`)

Crie 1 projeto na Railway com **2 ambientes**: `staging` (homologação com *App Sleeping*) e `production` (*always-on*).

Em **cada ambiente**, crie 3 serviços:

### Serviço 1: `postgres`
- Adicione o plugin nativo **PostgreSQL 17** da Railway.

### Serviço 2: `api` (rede privada — sem domínio público)
- **Source:** Docker Image
  - Em `staging`: `ghcr.io/amsterdan-dev/todolist-api:staging`
  - Em `production`: `ghcr.io/amsterdan-dev/todolist-api:production`
- **Pre-Deploy Command:** `node dist/db/migrate.js`
- **Healthcheck Path:** `/health/ready`
- **Variáveis de Ambiente:**
  - `NODE_ENV=production`
  - `APP_ENV=staging` *(ou `production`)*
  - `HOST=::`
  - `PORT=3001`
  - `DATABASE_URL=${{Postgres.DATABASE_URL}}`
  - `APP_URL=https://<dominio-do-web>`
  - `BETTER_AUTH_SECRET=<segredo-aleatorio-32+-caracteres>`
  - *(Opcional OAuth)* `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`

### Serviço 3: `web` (domínio público HTTPS)
- **Source:** Docker Image
  - Em `staging`: `ghcr.io/amsterdan-dev/todolist-web:staging`
  - Em `production`: `ghcr.io/amsterdan-dev/todolist-web:production`
- **Healthcheck Path:** `/api/health`
- **Variáveis de Ambiente:**
  - `NODE_ENV=production`
  - `APP_ENV=staging` *(ativa selo visual de Homologação + `X-Robots-Tag: noindex, nofollow` + `/robots.txt` `Disallow: /`)* ou `production`
  - `HOST=::`
  - `PORT=3000`
  - `API_INTERNAL_URL=http://${{api.RAILWAY_PRIVATE_DOMAIN}}:3001`
  - `APP_URL=https://<dominio-do-web>`

### Conectar o CD Automático no GitHub Actions
- Gere um **Project Token** para `staging` e salve em GitHub Secrets como `RAILWAY_STAGING_TOKEN`.
- Gere um **Project Token** para `production` e salve em GitHub Secrets como `RAILWAY_PRODUCTION_TOKEN`.
- Todo merge na `main` dispara `CI → CD (smoke test + GHCR + redeploy sequencial api → web em staging)`.
- Após o aprovador validar `staging`, execute **Actions → Promote to Production → Run workflow** para retaguear a mesma imagem imutável (`docker buildx imagetools create`) e atualizar `production`.

---

## 3. Perfil 2 — Curso Gratuito (\$0 na Railway Free)

Para alunos sem cartão de crédito:

1. Use apenas **1 ambiente** na Railway Free (`postgres` + `api` + `web` = limite exato de 3 serviços e 1 volume, com *App Sleeping*), apontando ambos os serviços para a tag `:staging` (ou `:latest`).
2. Para validar o build de produção antes do deploy, execute localmente sem Node no host:
   ```bash
   ./dev prod
   ```
   A aplicação sobe em `http://localhost:4000` usando exatamente as imagens `docker/api.Dockerfile` e `docker/web.Dockerfile`.

---

## 4. Perfil 3 — Exit Strategy 100% Open Source (Coolify Self-Hosted)

Em qualquer VPS (ou Oracle ARM \$0) rodando **Coolify (Apache-2.0)**, crie um recurso **Docker Compose** apontando para as mesmas imagens imutáveis do GHCR (`ghcr.io/<owner>/todolist-api:production` e `ghcr.io/<owner>/todolist-web:production`) junto de um serviço `postgres:17-alpine` e um job `migrate` (`node dist/db/migrate.js`) antes de iniciar a `api` — mantendo zero dependência de plataforma proprietária.
