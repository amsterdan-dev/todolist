# 09 — Padrões de Produção, Qualidade e Engenharia

Este documento consolida as práticas de engenharia de produção adotadas no projeto (formalizadas nos [ADR-019](./05-adrs/ADR-019-guardiao-arquitetura-e-object-calisthenics-backend.md) a [ADR-025](./05-adrs/ADR-025-politica-open-source-first.md)), calibradas após a auditoria técnica para unir rigor profissional com sustentabilidade real.

---

## 1. Guardião Automático da Arquitetura (`dependency-cruiser`)

Executado **por workspace** (cada app usando seu próprio `tsconfig.json`) no desenvolvimento e no CI (script `arch`):

### Backend (`apps/api` — Clean Architecture + Feature-Based)
- **`domain-is-pure`, `shared-domain-is-pure` e `domain-no-external-deps`:** `features/<feature>/domain/` e `shared/domain/` só importam do próprio `domain/`, `shared/domain/` e módulos core do Node (como `node:crypto` para `crypto.randomUUIDv7()` nativo do **Node 24.16+ LTS** — nunca `app/`, `infra/`, `main/`, nem pacotes externos).
- **`app-depends-on-domain-only`, `shared-app-depends-on-domain-only` e `app-no-external-deps`:** `features/<feature>/app/` e `shared/app/` só importam de `domain/`, `app/` e `shared/(domain|app)/` (sem dependências externas).
- **`no-http-to-repositories`:** `infra/http/` nunca importa `infra/repositories/` diretamente — acessa casos de uso via `infra/factories/`.
- **`no-cross-feature-imports`:** features não importam arquivos de outras features; a ligação global (e `apps/api/src/main/seed.ts`) vive no **Composition Root (`apps/api/src/main/`)**, e `DrizzleListOwnershipChecker` vive em `features/tasks/infra/repositories/` lendo `lists` via `shared/infra/db/schema`.
- **`shared-is-feature-agnostic`:** `shared/` nunca importa nada de `features/` nem de `main/`.
- **`no-test-code-in-production`** e **`no-circular`:** zero imports de testes/fakes em produção e zero ciclos.

### Frontend (`apps/web` — Feature-Based)
- **`no-cross-feature-imports`:** uma feature não importa arquivos de outra feature; a composição visual ocorre em `routes/` e a sincronização de cache de listas usa `orpc.lists.list.queryKey()` em `shared/lib/orpc.ts`.
- **`routes-only-import-feature-public-api`:** `routes/` só pode importar de `features/<feature>/index.ts` (nunca caminhos internos como `features/tasks/components/...`).
- **`shared-is-feature-agnostic`:** `shared/` nunca importa nada de `features/` nem de `routes/`.
- **`no-radix-ui`:** proíbe qualquer import de `@radix-ui/*` **e** do pacote unificado `radix-ui` (shadcn v4), garantindo uso exclusivo de `@base-ui/react`.
- **`no-test-code-in-production`** e **`no-circular`**.

---

## 2. Qualidade de Código (`vp lint`), Object Calisthenics e Limites de Componentização

### Regras Firmes em Todo o Monorepo (Executadas na Raiz via `//#check`)
Configuradas no `vite.config.ts` raiz (`vp lint --type-aware --deny-warnings`, aproveitando o type-aware já embutido no `vite-plus` sem instalar `oxlint-tsgolint` separado):
- `typescript/no-explicit-any: error`
- `typescript/no-floating-promises: error`
- `typescript/consistent-type-imports: error`
- `eslint/no-console: error`
- `eslint/eqeqeq: error` e `eslint/curly: error`

### Object Calisthenics Calibrado no Backend (`apps/api`)
Aplicamos as **9 regras do Object Calisthenics** com rigor total no núcleo (`domain/` e `app/`) e override pragmático na borda (`infra/` e `main/`), evitando quebrar legibilidade em queries Drizzle, schemas Zod e handlers oRPC ([ADR-019](./05-adrs/ADR-019-guardiao-arquitetura-e-object-calisthenics-backend.md)):

| Regra | Núcleo (`domain/` e `app/`) | Borda (`infra/` e `main/`) |
| --- | --- | --- |
| 1. Um nível de indentação | `max-depth: 1` | `max-depth: 1` |
| 2. Não usar `else` | `no-else-return` (`allowElseIf: false`) | `no-else-return` (`allowElseIf: false`) |
| 3. Encapsular primitivos com regras | Value Objects seletivos (`UniqueId`, `UserId`, `Position`, `ListTitle`, `TaskTitle`, `TaskDescription`) | Revisão de código |
| 4. Coleções de primeira classe | Revisão de código (quando houver regra) | — |
| 5. Um ponto por linha | Revisão em objetos de domínio | Não aplicado a pipelines fluidas (Drizzle/Zod) |
| 6. Não abreviar nomes | `id-length` mín. 2 (`checkGeneric: false`, exceções `['_', 'z']`) | Mesma regra |
| 7. Entidades e funções pequenas | `max-lines-per-function: 15`, `max-lines: 100`, `max-params: 3`, `max-classes-per-file: 1` | **`max-lines-per-function: 30`**, **`max-lines: 150`**, `max-params: 3`, `max-classes-per-file: 1` |
| 8. Até 2 variáveis de instância | Diretriz de revisão no domínio | Não aplicado a adapters/factories/configs |
| 9. Sem getters/setters (*Tell, Don't Ask*) | Revisão no domínio | Snapshots/mappers permitidos na borda |

> **Overrides de tamanho no backend:** arquivos de teste (`*.spec.ts`, `*.int-spec.ts`, `*.contract.ts`), utilitários de teste (`*.fake.ts`, `*.builder.ts`), `main/seed.ts`, schemas Drizzle (`shared/infra/db/schema/**`) e migrations ficam isentos dos limites da Regra 7.

### Limites de Componentização no Frontend (`apps/web`) via `vp lint`

| Escopo em `apps/web/src/` | Regra `vp lint` (Oxlint) | Limite |
| --- | --- | --- |
| Todos os arquivos (`.ts` e `.tsx`) | `eslint/max-lines` (`skipBlankLines`, `skipComments`) | **150 linhas** |
| Componentes e JSX (`.tsx`) | `eslint/max-lines-per-function` (`skipBlankLines`, `skipComments`) | **80 linhas** |
| Hooks, helpers e lógica pura (`.ts`) | `eslint/max-lines-per-function` (`skipBlankLines`, `skipComments`) | **40 linhas** |
| Todos os arquivos (`.ts` e `.tsx`) | `eslint/max-depth` e `eslint/max-params` | **profundidade 2** / **4 params** |

> **Regra para `shadcn/ui`, ilustrações SVG e overrides:**
> - Os componentes em `shared/components/ui/` **e cada uma das 15 ilustrações 2D SVG em `shared/illustrations/`** obedecem integralmente a esses limites (≤ 150 linhas/arquivo, ≤ 80 linhas/função `.tsx`).
> - Para manter isso limpo e sustentável, **não** instalamos o megacomponente `sidebar.tsx` (~700 linhas) — construímos a navegação de listas de forma enxuta + `Sheet` no mobile — e modularizamos em `ui/<componente>/index.ts` apenas os poucos primitivos compostos (`dialog`, `select`, `dropdown-menu`, `sheet`) que superarem 150 linhas. Apenas testes (`*.spec.ts`, `*.spec.tsx`) e `routeTree.gen.ts` ficam fora desses limites.

---

## 3. Segurança, Observabilidade, Saúde e Graceful Shutdown

### 3.1 Hardening de Autenticação, Proxy Same-Origin e HTTP (`ADR-015`)
- **Better Auth (`>= 1.6.11`):**
  - `baseURL: env.APP_URL`, `trustedOrigins: [env.APP_URL]` e `advanced.ipAddress: { ipAddressHeaders: ['x-real-ip', 'x-forwarded-for'] }`.
  - `account.accountLinking: { enabled: true, disableImplicitLinking: true }` (mitiga *Pre-Account Hijacking* `CVE-2026-53516` com `requireEmailVerification: false`).
  - `advanced.useSecureCookies: env.APP_URL.startsWith('https://')` (funciona em `--profile prod` local HTTP e ativa `Secure` automaticamente em HTTPS).
  - `advanced.trustedProxyHeaders: true`.
  - `session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 }` (`cookieCache` desativado na v1 para revogação imediata).
  - `BETTER_AUTH_SECRET` validado com mínimo **32 caracteres**; OAuth Google/GitHub exigem par `CLIENT_ID` + `CLIENT_SECRET` juntos.
- **Fastify (`>= 5.12.1`):**
  - Escuta em `host: '::'` (obrigatório na rede privada IPv6 `*.railway.internal`).
  - `trustProxy: ['loopback', 'linklocal', 'uniquelocal']` (nunca valor numérico, evitando `CVE-2026-3635`).
  - Plugins encapsulados separados (`fastify.register`) para `/rpc/*` (`addContentTypeParser('*')` + limite de payload) e `/api/auth/*`.
  - **Ponte Fastify → Better Auth (`/api/auth/*`):** copiar múltiplos cookies usando **`response.headers.getSetCookie()`** (`reply.header('set-cookie', cookies)`, pulando `set-cookie` no loop de headers) para nunca sobrescrever cookies OAuth/sessão antes do proxy.
  - `@fastify/rate-limit` simples em memória nas rotas `/rpc/*` (retornando `429 TOO_MANY_REQUESTS`), recebendo o IP confiável sobrescrito pelo proxy.
- **Proxy Same-Origin (`apps/web`):**
  - Allowlist estrita de prefixos (`/api/auth/` e `/rpc/`), rejeitando `..`, `%2e`, `%2f` e `\`, e confirmando `targetUrl.origin === internalOrigin` (anti-SSRF).
  - `redirect: 'manual'` (não seguir redirects OAuth no servidor).
  - Encaminhamento de múltiplos cookies via `upstream.headers.getSetCookie()` (nunca `headers.get('set-cookie')`).
  - **Anti-spoofing de IP real:** nunca encaminhar `x-forwarded-for` bruto enviado pelo cliente; ler um único IP confiável de `x-real-ip` (fallback: endereço do socket em dev) e **sobrescrever** `x-real-ip` e `x-forwarded-for` no salto interno (além de derivar `X-Forwarded-Host` e `X-Forwarded-Proto` de `APP_URL`), impedindo spoofing no `getIp()` do Better Auth.
  - **Proteção CSRF compatível com `RPCLink` em `/rpc/*`:** em todo método não-seguro (`POST`, etc.), validar `Origin === new URL(APP_URL).origin` e aceitar MIME base `application/json` (ignorando parâmetros como `; charset=utf-8`) ou ausência de `Content-Type` somente com body vazio — bloqueando sempre `application/x-www-form-urlencoded`, `multipart/form-data` e `text/plain` (`403 FORBIDDEN`).
- **Headers de Segurança HTTP (`apps/web`):** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin` e `Strict-Transport-Security` quando `APP_URL` for `https://`.

### 3.2 Logs Estruturados com Pino + Redação + `x-request-id` (`ADR-020`)
- **Formato:** JSON em `stdout` em `staging`/`production`; `pino-pretty` **apenas quando `APP_ENV === 'development'`**; silencioso nos testes (`LOG_LEVEL=silent`).
- **Níveis:** `5xx` → `error`, `4xx` → `warn`, demais → `info`. Sondas `/health*` ficam fora dos logs rotineiros.
- **Redação completa:**
  - `redact` (`[Redacted]`): `req.headers.authorization`, `req.headers.cookie`, `res.headers["set-cookie"]`, `*.password`, `*.currentPassword`, `*.newPassword`, `*.token`, `*.secret`.
  - **Serializer customizado de `req`:** mascara parâmetros sensíveis (`code`, `state`, `token`) em `req.url` para nunca vazar códigos OAuth nos logs.
- **Correlação (`x-request-id`):** gerado ou validado (`/^[\w-]{1,64}$/`) na borda do proxy (`apps/web`), enviado ao Fastify e devolvido na resposta.

### 3.3 Sondas de Saúde, Pool e Graceful Shutdown
- **Pool PostgreSQL (`pg`):** `max: 10`, `connectionTimeoutMillis: 3000`, `idleTimeoutMillis: 30000`.
- **`GET /health` (API) e `GET /api/health` (Web Nitro):** liveness leve (`200`), sem depender de outros serviços.
- **`GET /health/ready` (API):** `SELECT 1` com **timeout de 2s**; retorna `200` ou `503 NOT_READY`.
- **Graceful Shutdown (`SIGTERM`/`SIGINT` com Node PID 1):** drena conexões abertas (`fastify.close()` / servidor Nitro) e fecha pool PostgreSQL com **timeout de segurança de 10s**, saindo com código `0`.

---

## 4. Confiabilidade de Testes, Seed Seguro e Fluxo Git

- **Cobertura seletiva (`vp test`):** thresholds travados em **95%** (lines/functions/statements) e **90%** (branches) em `domain/` e `app/usecases/` (meta de excelência: 100%).
- **Testes de Contrato de Repositório (`*.contract.ts`):** rodam no fake *in-memory* e no Drizzle/PostgreSQL (incluindo `seedTask` para `ListSummary`).
- **Catálogo Vivo (`docs/error-codes.md`):** sincronia validada automaticamente no CI.
- **Mutation Testing leve (Stryker):** condicionado à PoC de 15 min na Etapa 1 (`domain/` e `app/usecases/`, sob demanda + semanal, `high: 95, low: 85, break: 85`).
- **Seed Idempotente e Seguro (`apps/api/src/main/seed.ts`):** vive no Composition Root (fora de `shared/`), cria usuário demo via **`auth.api.signUpEmail(...)`** (garantindo hash `scrypt` válido na tabela `account` do Better Auth) com checagem prévia para idempotência, e **trava de segurança obrigatória** recusando execução se `APP_ENV === 'production'` ou `ALLOW_DB_SEED !== 'true'`.
- **Fluxo Git (GitHub Flow + Ruleset + Squash Merge):** repositório **público**, `.github/ruleset-main.json` (só PR com CI verde e **Squash merge**), branches tipadas, `.github/workflows/pr-title.yml` (Conventional Commits em inglês), `.github/pull_request_template.md`, `.github/dependabot.yml` e tags Git por etapa/aula (`aula-MM-NN`).
- **Idioma e Convenções de Código (Backend `ADR-026` e Frontend `ADR-027`):**
  - Código 100% em inglês (seguindo [docs/glossary.md](./glossary.md)) e documentação em português (`pt-BR`).
  - **Backend (`apps/api`):** paradigma híbrido sem decorators (classes em `domain/` com `constructor` privado/`create`/`reconstitute`/`toSnapshot()`, `usecases/` com `execute(input)` e `repositories/`; funções puras em `mappers`, `factories` e `procedures oRPC`; zero singletons globais de `db`), exceções tipadas `DomainError`, parâmetro objeto acima de 2 campos, `kebab-case` com sufixo de papel (`*.entity.ts`, `*.vo.ts`, `*.error.ts`, `*.dto.ts`, `*.interface.ts`, `*.usecase.ts`, `*.repository.ts`, `*.mapper.ts`, `*.factory.ts`, `*.procedures.ts`, `*.spec.ts`, `*.contract.ts`, `*.int-spec.ts`, `*.fake.ts`, `*.builder.ts`) e **sem barrel files (`index.ts`) internos**.
  - **Frontend (`apps/web`):** 100% funcional (`export function` com named exports, sem `React.FC`, sem classes), composição por `children`/slots, sem `useEffect` para derivar estado, sem lib de estado global (TanStack Query + URL Search Params + `useState` local), tokens semânticos Tailwind v4 + `cn()` + `cva` (sem cores hardcoded), arquivos em `kebab-case` inglês (`task-item.tsx`, `use-reorder-tasks.ts`) e `index.ts` permitido apenas em `features/<feature>/index.ts` e `shared/components/ui/<comp>/index.ts`.
