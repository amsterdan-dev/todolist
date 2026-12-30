# ADR-024: Ambiente de Homologação (`staging`) e Promoção Controlada para Produção

- **Status:** Aceito
- **Data:** 2026-12-30

## Contexto
Antes de uma nova versão chegar aos usuários finais em produção, stakeholders não técnicos (como gestores/clientes ou revisores de produto) precisam validar a aplicação funcionando em um endereço real na web — sem instalar Docker localmente e sem risco de alterar ou corromper os dados reais de produção. Precisamos definir como esse ambiente de **homologação (`staging`)** convive com nosso **GitHub Flow** (`main` única), **GHCR** e **Railway**.

## Decisão

### 1. Dois Ambientes Isolados na Railway (`staging` e `production`) e Perfis de Custo
Na infraestrutura oficial do mantenedor (que já possui **Railway Hobby Plan**, ~US\$ 5–12/mês), mantemos dois ambientes totalmente independentes no mesmo projeto (`web` público via Nitro, `api` privada em IPv6 e PostgreSQL dedicado):
- **`staging` (Homologação):** ambiente fiel à produção com *App Sleeping*, voltado para validação funcional e aprovação de negócio.
- **`production` (Produção):** ambiente oficial *always-on* dos usuários finais.

> **Alinhamento ao `ADR-025` (Perfil Curso \$0 para alunos):** Como o Railway Free Plan limita a 1 projeto, 3 serviços e 1 volume, documentamos no [04 — Ambiente Docker e Deploy](../04-ambiente-docker-e-deploy.md) que alunos podem rodar o curso com custo **\$0 (sem cartão)** usando 1 ambiente único na Railway Free (`web` + `api` + `postgres`) + `docker compose --profile prod up` local para homologação — além de **Coolify (Apache-2.0)** como exit strategy 100% open source para 2 ambientes em VPS própria.

### 2. GitHub Flow Puro + Promoção da Mesma Imagem (Sem Duas Branches Longas)
Mantemos a **`main` como única branch principal** em **repositório público no GitHub** (onde Actions, GHCR, Rulesets e GitHub Environments com *Required Reviewers* são 100% gratuitos; em repositórios privados, Rulesets exige Pro e Environments com Required Reviewers exige Enterprise, restando `workflow_dispatch` manual como fallback gratuito):
1. **Merge na `main` → Deploy automático em `staging`:**
   - Após `ci.yml` passar na `main`, `cd.yml` faz build (`linux/amd64`), roda o **smoke test completo** (`node dist/db/migrate.js` + `api` `/health/ready` + `web` `/api/health` e SSR `/sign-in` + `SIGTERM`), publica no **GHCR** (`:<sha>` e `:staging`) e faz redeploy **sequencial com polling** em **`staging`** com `RAILWAY_STAGING_TOKEN` (salva ID anterior, dispara `api` com `node dist/db/migrate.js` no pre-deploy, aguarda `SUCCESS` em `railway deployment list --service api --limit 1 --json` + `jq`, e só então dispara `web`).
2. **Validação humana → Promoção manual para `production`:**
   - Após aprovação em `staging`, `promote.yml` usa **`docker buildx imagetools create`** (zero rebuild) para aplicar `:production` e `:latest` na **exata imagem `:<sha>` aprovada** no GHCR e repete o redeploy **sequencial com polling** (`api` aguardando `SUCCESS` → `web`) em **`production`** com `RAILWAY_PRODUCTION_TOKEN`.
   - **Proibição de `VITE_*` dependentes de ambiente:** nenhuma variável de build pode congelar `APP_ENV` no bundle do `web`, garantindo que `web:<sha>` funcione de forma idêntica em `staging` e `production`.

### 3. Cuidados Operacionais do Ambiente de Homologação (`staging`)
- **App Sleeping na Railway:** habilitado em `staging` para reduzir custos quando ocioso.
- **Bloqueio contra indexação (SEO):** `APP_ENV=staging` (lido em runtime no SSR do `__root.tsx`, mantendo `NODE_ENV=production`) retorna `X-Robots-Tag: noindex, nofollow` e `/robots.txt` com `Disallow: /`.
- **Indicador visual discreto:** selo *"Ambiente de Homologação"* na UI quando `APP_ENV=staging`.
- **Isolamento de OAuth e Seed:** callbacks Google/GitHub próprios para `staging` e `db:seed` bloqueado quando `APP_ENV === 'production'`.

## Consequências

### Positivas
- Stakeholders não técnicos testam e aprovam cada entrega em um ambiente real na web antes de chegar a produção, sem depender de Docker local.
- **Paridade absoluta (Artifact Promotion):** o binário/container exato aprovado em homologação é o que vai para produção — eliminando surpresas de rebuild.
- Mantém o GitHub Flow simples e limpo (`main` única, sem conflitos entre branches de ambiente).
- Custo controlado graças ao *App Sleeping* na Railway e builds no GitHub Actions + GHCR gratuito.

### Trade-offs e Pontos de Atenção
- Exige configurar dois tokens de ambiente distintos nos secrets do GitHub (`RAILWAY_STAGING_TOKEN` e `RAILWAY_PRODUCTION_TOKEN`) e manter as variáveis de ambiente sincronizadas entre os dois ambientes na Railway.
- Como `staging` usa *App Sleeping*, a primeira requisição após um período ocioso terá alguns segundos extras de *cold start* (comportamento aceitável e esperado em homologação; desativado em `production`).

## Valor Didático (Curso)
Ensina um fluxo real de empresas maduras: separação de ambientes (`dev` → `staging` → `production`), **promoção imutável de imagens Docker** sem rebuild, aprovação humana antes de produção, proteção contra indexação (`noindex`) e otimização de custo em nuvem (*App Sleeping*).
