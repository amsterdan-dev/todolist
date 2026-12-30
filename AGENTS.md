# AGENTS.md — Guia para Agentes de IA

Este arquivo define as regras invioláveis e os pontos de entrada para qualquer agente de IA (ou desenvolvedor) que trabalhe neste repositório.

---

## 1. Contexto Rápido

- **Projeto:** TodoList fullstack simples em TypeScript end-to-end (Usuários → Listas → Tarefas).
- **Fase atual:** **v1 100% concluída!** Todas as **13 subetapas (`1.1` a `5.2`)** implementadas, validadas e tagueadas (`aula-01-01` a `aula-05-02`) — veja [`docs/10-progresso-das-etapas.md`](./docs/10-progresso-das-etapas.md) e [`docs/11-guia-de-deploy-railway-e-coolify.md`](./docs/11-guia-de-deploy-railway-e-coolify.md). Planejamento da v1 aprovado com **28 ADRs**.
- **Dois objetivos permanentes:**
  1. Aplicação real em produção, fácil de manter por humanos e agentes.
  2. Base para um curso didático (nível Pleno → Sênior) em 3 ciclos (*Vertical Slice First*).

---

## 2. Regras Invioláveis do Projeto

1. **Docker-First Absoluto (Dev e Prod):**
   - Nunca assuma que `node`, `pnpm`, `vp`, `turbo`, `make` ou `psql` estão instalados na máquina host.
   - Todo fluxo de desenvolvimento, instalação de dependências, testes, lint, formatação, migrations e build deve funcionar **exclusivamente via Docker** (`docker compose` puro, com atalho zero-dependência `./dev` / `dev.ps1` + scripts raiz `pnpm verify`/`check`/`arch`/`test`/`db:*`/`ui:add`; `compose.test.yaml` separado para `tmpfs` compatível com Zed).
   - Os únicos pré-requisitos aceitáveis no host são um **runtime Docker/OCI compatível com Compose** (Docker Engine, Colima, Rancher/Podman Desktop), **Git** e ferramentas nativas obrigatórias do SO.
2. **Stack e Arquitetura Definidas (não substituir sem aprovação):**
   - Monorepo: **Turborepo** (`//#check` na raiz, `build`, `test`, `arch`) + **pnpm** (`apps/{web,api}`, `packages/{contracts,tsconfig}`).
   - Linguagem e Validação: **TypeScript** end-to-end + **Zod v4** em todo o monorepo.
   - Runtime base: **Node 24 LTS (`node:24-slim >= 24.16`)** em todos os containers Docker (com `crypto.randomUUIDv7()` nativo para `UniqueId` sem libs externas).
   - Comunicação Front ↔ Back: **oRPC v1 (`^1.x`)** (`@orpc/contract` com `VALIDATION_FAILED: { status: 400 }` + `.errors(...)` + `ApiErrorCode` + Zod v4 em `packages/contracts`; `@orpc/server/fastify` em plugin Fastify encapsulado separado de `/api/auth/*`; `@orpc/client` + `@orpc/tanstack-query` com `QueryClient` por requisição SSR) — fallback registrado: **tRPC** apenas se houver bloqueio técnico comprovado.
   - Arquitetura Backend (`apps/api`): **Clean Architecture + Feature-Based** estrita com **Composition Root em `apps/api/src/main/`** (`app.ts`, `router.ts`, `server.ts`, `seed.ts` — fora de `shared/`):
     - `features/<feature>/domain/(entities/, value-objects/, errors/)` e `shared/domain/` — 100% puros, sem dependências externas; **Value Objects seletivos** (`UniqueId` via `crypto.randomUUIDv7()` para `List`/`Task`, `UserId` `text` opaco do Better Auth, `Position`, `ListTitle`, `TaskTitle`, `TaskDescription`) e `ListIllustration` (enum de 15 ilustrações 2D SVG + `INVALID_LIST_ILLUSTRATION`). Ownership anti-enumeração **`404` único** (sem `FORBIDDEN_LIST_ACCESS`). `dueDate` é data civil pura (`YYYY-MM-DD`). Sem trava otimista, Event Dispatcher ou camada `integration/` na v1.
     - `features/<feature>/app/(dtos/, interfaces/, usecases/)` e `shared/app/` — dependem apenas de `domain/` (colaboração `tasks ↔ lists` via `ListOwnershipChecker`, implementado por `DrizzleListOwnershipChecker` em `features/tasks/infra/repositories/`).
     - `features/<feature>/infra/(repositories/, http/, factories/)` — Drizzle nos repositórios (**advisory lock `pg_advisory_xact_lock`** no `Create`/`Reorder`, sem `FOR UPDATE` em `"user"`), procedures oRPC em `infra/http/` (sem 4ª camada `presentation/`) e composição explícita em `infra/factories/`.
     - Design de Código Backend ([ADR-026](./docs/05-adrs/ADR-026-design-e-padroes-codigo-backend.md)): **classes** em entidades/VOs (`constructor` privado, `create`/`reconstitute`, `toSnapshot()`), `UseCases` (`execute(input)`) e repositórios; **funções puras** em `mappers`, `factories` e `procedures oRPC`; **zero decorators** e **zero singletons globais** (injetar `db` a partir de `src/main/`); erros de domínio como **exceções `DomainError`** (sem `Result/Either`); parâmetro objeto acima de 2 campos; `kebab-case` com sufixo (`*.entity.ts`, `*.vo.ts`, `*.error.ts`, `*.dto.ts`, `*.interface.ts`, `*.usecase.ts`, `*.repository.ts`, `*.mapper.ts`, `*.factory.ts`, `*.procedures.ts`); **sem barrel files (`index.ts`) internos** em `apps/api`; Test Data Builders (`*.builder.ts`) em `__tests__/`.
     - Build/Runtime API: `tsx watch` (dev), **`tsdown`** com entrypoints explícitos (`main/server` e `db/migrate`, `pino` externo, `@todolist/contracts` empacotado), migrations de produção via **`node dist/db/migrate.js`** (`drizzle-orm/node-postgres/migrator`, sem `drizzle-kit` na imagem final).
   - Arquitetura Frontend (`apps/web`): **Feature-Based estrita** (`routes/` finos + `features/{home,demo,auth,lists,tasks}/(components/, hooks/, index.ts)` + `shared/` incluindo `shared/illustrations/` e `WorkspaceDataSource`), verificada pelo `dependency-cruiser` (`no-cross-feature-imports`, `routes-only-import-feature-public-api`, `shared-is-feature-agnostic`, `no-radix-ui` bloqueando `@radix-ui/*` e `radix-ui`).
     - Rotas oficiais: **`/`** (Home pública em 3 partes: Header com botão **"Entrar"** → `/lists` + Hero, Demo interativa completa em largura reduzida salva em `localStorage` com TTL de 7 dias e limites via `WorkspaceDataSource`, e Footer), **`/sign-in`** e **`/sign-up`** (com `Tabs` Entrar/Criar conta, traduzindo `?error=account_not_linked` via `error-messages.ts` tipado como `Record<ApiErrorCode, string>`), **`/lists`** (tela principal autenticada do app) e **`/lists/$listId`**.
     - **Direção Visual *CSS Awards* e Ilustrações 2D SVG ([ADR-028](./docs/05-adrs/ADR-028-direcao-visual-home-demo-ilustracoes-svg.md)):** estética vibrante, muito colorida e rica em animações (`Motion` core MIT), **proibido visual "cara de IA" e imagens fotorrealistas** (inclusive na Home e Auth); **15 ilustrações 2D SVG autorais** para listas em `shared/illustrations/` que animam no hover e **expandem cobrindo a tela na transição** ao abrir uma lista; tarefas **sem** cor de card ou imagem própria, mas com todas as propriedades (`status`, `priority`, `dueDate`, descrição) rapidamente escaneáveis por cor semântica.
     - Runtime Web: **TanStack Start (`nitro/vite` v3 standalone → `.output/server/index.mjs` sem `node_modules`, `HOST='::'`, `GET /api/health`)** + **TanStack Redact** (com flag de fallback `ENABLE_REDACT`) + **TanStack Query** + **Tailwind CSS v4** + **shadcn/ui (Base UI)** + **Motion core MIT (`Reorder`)**. Proibido usar variáveis `VITE_*` dependentes de ambiente (`APP_ENV` lido no loader SSR de `__root.tsx`).
     - **Componentização máxima (`vp lint`):** ≤ **150 linhas/arquivo**, ≤ **80 linhas/função (`.tsx`)**, ≤ **40 linhas/função (`.ts`)**, `max-depth: 2`, `max-params: 4` — **válido inclusive para `shared/components/ui/` e `shared/illustrations/`** (não instalar `sidebar.tsx` gigante; modularizar primitivos compostos maiores em `ui/<comp>/index.ts`; isenção apenas para testes e `routeTree.gen.ts`).
     - **Shadcn-first + Base UI (`@base-ui/react`, `--base base`):** nunca Radix UI; toast nativo **`@base-ui/react/toast`**; links-botão sempre via `<Link className={buttonVariants(...)}>` (nunca `<Button render={<Link />} nativeButton={false}>`); formulários com `<Field>` + Zod v4.
     - **Design de Código Frontend ([ADR-027](./docs/05-adrs/ADR-027-design-e-padroes-codigo-frontend.md)):** 100% funcional (`export function` com named exports, sem classes, sem `React.FC`); composição por `children`/slots; `WorkspaceDataSource` em `shared/lib/` para compartilhar a mesma UI de `lists`/`tasks` entre oRPC e Demo `localStorage`; sem `useEffect` para derivar estado; zero Redux/Zustand (TanStack Query + URL Search Params + `useState` local); tokens semânticos Tailwind v4 + `cn()` + `cva` (sem cores hardcoded); arquivos `kebab-case` em inglês (`task-item.tsx`, `use-lists.ts`); `index.ts` permitido apenas em `features/<feature>/index.ts`, `shared/components/ui/<comp>/index.ts` e `shared/illustrations/index.ts`.
   - Segurança e Hardening (obrigatórios): Better Auth `>= 1.6.11` (`baseURL`/`trustedOrigins`, `disableImplicitLinking: true`, `useSecureCookies: APP_URL.startsWith('https://')`, `trustedProxyHeaders: true`, `ipAddressHeaders`, sessão 7d/1d), Fastify `>= 5.12.1` (`host: '::'`, `trustProxy: ['loopback', 'linklocal', 'uniquelocal']`, plugins separados `/rpc/*` e `/api/auth/*`, `getSetCookie()` na ponte Better Auth, `@fastify/rate-limit`), Proxy Same-Origin (allowlist, anti-traversal, `redirect: 'manual'`, `getSetCookie()`, CSRF compatível com `RPCLink`, sobrescrita anti-spoofing de IP via `x-real-ip`), headers HTTP seguros no `web`, Pino com `redact` + serializer mascarando query OAuth (`code`, `state`, `token`), `/docs` e `pino-pretty` apenas quando `APP_ENV === 'development'`, `main/seed.ts` via `auth.api.signUpEmail` com trava recusando `APP_ENV === 'production'`.
   - Qualidade e Governança: **Vite+ (`vp` MIT)** em `//#check` na raiz (`apps/web/vite.config.ts` autocontido) — Object Calisthenics estrito em `domain/`+`app/` (`15`/`100`) e calibrado em `infra/`+`main/` (`30`/`150`, `max-depth: 1`, `id-length` liberando `z`/`<T>`) + limites de componentização no front; **`dependency-cruiser`** por workspace; cobertura travada **`95%` / `90%` branches** (meta 100%) em `domain/` e `app/usecases/`; Stryker leve condicionado à PoC de 15 min na Etapa 1; *Repository Contract Tests* (`seedTask`); **GitHub Flow em repo público** (`.github/ruleset-main.json`, só PR com **Squash merge**, Conventional Commits, `.github/pull_request_template.md`, `.github/dependabot.yml`).
   - IDE sem Node no host: **Dev Containers** (`.devcontainer/devcontainer.json`) — **Zed** (OSS principal) e **VS Code** (fallback gratuito).
   - Deploy (aplicação + banco): **GHCR + Railway (`staging` + `production` no Hobby do mantenedor; Perfil Curso \$0 na Railway Free com 1 ambiente; exit strategy Coolify)** — `cd.yml` (smoke test completo `migrate` + `api` + `web` + `SIGTERM` → GHCR `:<sha>`/`:staging` → redeploy sequencial com polling `api → web` em `staging` com *App Sleeping*, `X-Robots-Tag: noindex`, `robots.txt` e selo visual); após aprovação humana, `promote.yml` promove via `docker buildx imagetools create` (sem rebuild) → redeploy sequencial com polling `api → web` em `production` (pre-deploy `node dist/db/migrate.js`).
3. **Idioma, Glossário e Documentação Contínua:**
   - **Código 100% em inglês**, seguindo [`docs/glossary.md`](./docs/glossary.md).
   - **Documentação e ADRs em português (`pt-BR`)**, claros e didáticos.
   - Toda decisão técnica nova exige atualização de ADR em `docs/05-adrs/`.
   - Todo erro de domínio novo exige `readonly code` estável, declaração `.errors(...)` em `packages/contracts`, mapeamento em `infra/http/`, entrada em [`docs/error-codes.md`](./docs/error-codes.md) e tradução pt-BR em `error-messages.ts` no mesmo PR.
   - **Execução por subetapas (`1.1` a `5.2`) e diário obrigatório:** antes de começar uma sessão, leia [`docs/10-progresso-das-etapas.md`](./docs/10-progresso-das-etapas.md) para retomar do ponto exato sem reler tudo; ao concluir cada subetapa, atualize esse arquivo com entregas, validações, decisões e próximo passo.
4. **Simplicidade Intencional:**
   - Evite overengineering. Cada abstração precisa ter razão concreta e fácil de explicar no curso.
5. **Política Open-Source-First (Fallback Gratuito):**
   - Todas as bibliotecas e ferramentas de código devem ser **open source** ([ADR-025](./docs/05-adrs/ADR-025-politica-open-source-first.md)). **Proibidos add-ons pagos** (`Motion+`, `Scalar Cloud/Enterprise`).
   - Para serviços onde não houver boa opção open source prática, usar alternativas com plano gratuito funcional e documentar *exit strategy* open source (ex.: Coolify).
6. **Não Inventar Mudanças de Escopo Sem Alinhamento:**
   - Antes de introduzir novas bibliotecas, serviços ou alterar decisões aprovadas nos 28 ADRs, consulte [`docs/07-decisoes-pendentes-e-proximos-passos.md`](./docs/07-decisoes-pendentes-e-proximos-passos.md) e valide com o mantenedor.

---

## 3. Onde Ler Primeiro

1. [`docs/10-progresso-das-etapas.md`](./docs/10-progresso-das-etapas.md) — **comece por aqui ao retomar uma sessão:** status das 13 subetapas (`1.1`–`5.2`), entregas feitas e próximo passo exato.
2. [`docs/README.md`](./docs/README.md) — índice completo e convenções.
3. [`docs/02-dominio-e-dados.md`](./docs/02-dominio-e-dados.md) — domínio, VOs seletivos, `Reorder` e Drizzle.
4. [`docs/03-arquitetura-e-stack.md`](./docs/03-arquitetura-e-stack.md) — stack, catálogo de procedures oRPC, diagramas de sequência e estrutura de pastas.
5. [`docs/04-ambiente-docker-e-deploy.md`](./docs/04-ambiente-docker-e-deploy.md) — Docker-first, perfis de custo, Railway + GHCR e matriz `.env.example`.
6. [`docs/05-adrs/README.md`](./docs/05-adrs/README.md) — histórico das decisões arquiteturais (ADR-001 a ADR-028).
7. [`docs/06-plano-didatico-curso.md`](./docs/06-plano-didatico-curso.md) e [`docs/07-decisoes-pendentes-e-proximos-passos.md`](./docs/07-decisoes-pendentes-e-proximos-passos.md) — trilha do curso, roadmap em 13 subetapas e DoD alinhados 1:1.
8. [`docs/08-ui-testes-e-ci-cd.md`](./docs/08-ui-testes-e-ci-cd.md) e [`docs/09-padroes-de-producao-e-engenharia.md`](./docs/09-padroes-de-producao-e-engenharia.md) — UI v1, testes, CI/CD, `dependency-cruiser`, Object Calisthenics e hardening.
9. [`docs/glossary.md`](./docs/glossary.md) e [`docs/error-codes.md`](./docs/error-codes.md) — glossário PT ↔ EN e catálogo vivo de erros.
