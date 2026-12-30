# 06 — Plano Didático do Curso

Além de ser uma aplicação real em produção, este repositório será a **base de um curso didático** voltado a **desenvolvedores de nível Pleno → Sênior** (ou juniores avançados com base prévia em TypeScript e desenvolvimento web).

---

## 1. Diretrizes Pedagógicas

1. **Aprender construindo um sistema real (*Vertical Slice First*):** o domínio (TodoList) é simples de propósito para que o foco fique nos fundamentos de engenharia de produção. Em vez de adiar a interface até o final, entregamos um **núcleo funcional de ponta a ponta cedo** no Ciclo 1 e evoluímos UX, segurança, testes e operação nos Ciclos 2 e 3.
2. **Explicar sempre o *porquê*, não apenas o *como*:** cada escolha relevante tem um [ADR correspondente](./05-adrs/README.md) com contexto, decisão e trade-offs.
3. **Barreira financeira zero e ambiente 100% reproduzível:** Docker-first ([ADR-005](./05-adrs/ADR-005-docker-first-dev-e-prod.md)) + política Open-Source-First ([ADR-025](./05-adrs/ADR-025-politica-open-source-first.md)) garantem que qualquer aluno rode tudo sem Node no host e publique no **Perfil Curso (\$0 sem cartão)**.
4. **Evolução incremental e verificável:** cada aula nasce em branch tipada (`feat/...`, `docs/...`), entra na `main` por **Pull Request com Squash merge** e CI verde (`.github/ruleset-main.json`), recebe título em **Conventional Commits (inglês)** e marcação por **tag Git** (`aula-01-01`).
5. **Documentação viva:** glossário PT ↔ EN ([docs/glossary.md](./glossary.md)) e catálogo de erros validado por teste ([docs/error-codes.md](./error-codes.md)).

---

## 2. Trilha de Módulos em 3 Ciclos (Alinhada 1:1 ao Roadmap de `docs/07`)

A trilha abaixo espelha exatamente as **5 Etapas de Implementação** de [07 — Status, Roadmap e DoD](./07-decisoes-pendentes-e-proximos-passos.md), agrupadas em **3 Ciclos Progressivos**:

### Ciclo 1 — Fundação e Núcleo Funcional End-to-End (Primeira Tela Cedo)

| Etapa / Módulo | Tema Central | Entregáveis Principais |
| --- | --- | --- |
| **Etapa 1 — Fundação Docker-First, Dev Containers, Monorepo e Gate de PoC** | Docker dev em **Node 24 LTS (`>= 24.16`)** sem Node no host (`deps`, `postgres`, `api`, `web`, `cli`), `compose.test.yaml` isolado para Zed, `.devcontainer/` (Zed OSS + VS Code), scripts raiz unificados (`pnpm verify`, `db:*`, `ui:add`) + wrapper `./dev`/`dev.ps1`, pnpm workspaces, Turborepo (`//#check`), `packages/tsconfig`, Vite+ (`vp lint`/`vp fmt`/`vp test`), **scaffolds mínimos (`hello-world` + 1 função pura + 1 teste em `apps/{api,web}` e `packages/contracts`)** e **Gate de PoC de 30 min** (validando `vp lint` + coverage, `Stryker + vite-plus`, `nitro/vite` v3, `tsdown`, Zed e `turbo prune --docker`) | `compose.yaml`, `compose.test.yaml`, `dev`, `dev.ps1`, `docker/dev.Dockerfile`, `.devcontainer/`, `turbo.json`, `vite.config.ts`, `packages/tsconfig`, scaffolds mínimos |
| **Etapa 2 — Contratos oRPC, Banco (Drizzle) e 1ª Fatia Vertical E2E** | `packages/contracts` (`@orpc/contract` + Zod v4 + `VALIDATION_FAILED` + `lists.illustration`), Drizzle ORM + PostgreSQL (`user.id` `text` vs `UniqueId` UUIDv7, `illustration`, `dueDate` `date`, `ON DELETE CASCADE`, `node dist/db/migrate.js`), Better Auth e-mail/senha + Proxy Same-Origin endurecido, `apps/api/src/main/` + primeira fatia vertical (`auth` + `lists` + `tasks` básicos) funcionando na tela (`/`, `/sign-in`, `/sign-up`, `/lists`) | `packages/contracts`, `apps/api/src/shared/infra/db/`, `apps/api/src/main/`, núcleo funcional de `apps/api` e `apps/web` |

### Ciclo 2 — UX Rica, Hardening de Produção e Qualidade Sênior

| Etapa / Módulo | Tema Central | Entregáveis Principais |
| --- | --- | --- |
| **Etapa 3 — Clean Arch Completa, Object Calisthenics, Segurança e Confiabilidade (`apps/api`)** | Value Objects seletivos (`UniqueId` via `crypto.randomUUIDv7()`, `UserId`, `Position`, `ListTitle`, `TaskTitle`, `TaskDescription`), `ListIllustration` (enum de 15 SVGs + `InvalidListIllustrationError`), `DrizzleListOwnershipChecker`, advisory lock `pg_advisory_xact_lock` no `Reorder`, ownership anti-enumeração (`404`), OAuth Google/GitHub (`disableImplicitLinking: true`, `auth.getEnabledProviders`), `@fastify/rate-limit`, Pino com redação + serializer OAuth + `x-request-id`, `/health` vs `/health/ready` (2s), Graceful Shutdown (10s), Scalar (`/docs` quando `APP_ENV=development`), `main/seed.ts` seguro (`auth.api.signUpEmail`), Object Calisthenics calibrado, `dependency-cruiser`, Contract Tests (`seedTask`), cobertura `95%/90%` e catálogo vivo `docs/error-codes.md` (15 erros de domínio) | `apps/api` completo + testes unitários, contrato, integração, Pino e seed |
| **Etapa 4 — Frontend Completo, Direção Visual *CSS Awards*, Demo, SVGs 2D e Redact (`apps/web`)** | Feature-based estrito (`features/{home,demo,auth,lists,tasks}` + `WorkspaceDataSource`, `dependency-cruiser` + `no-radix-ui`), direção visual vibrante *CSS Awards* sem cara de IA ([ADR-028](./05-adrs/ADR-028-direcao-visual-home-demo-ilustracoes-svg.md)), Home `/` em 3 partes (Header com **"Entrar"** → `/lists` + Hero, Demo interativa completa em `localStorage` com TTL 7d e limites, Footer), `/sign-in` + `/sign-up` com `Tabs` ilustrados e animados, tela principal `/lists` com **15 ilustrações 2D SVG autorais** (`shared/illustrations/`, `≤ 150` linhas/arquivo) com animação no hover + expansão cobrindo a tela ao entrar em `/lists/$listId`, tarefas sem cor/imagem de card mas com propriedades altamente escaneáveis por cor semântica, Tailwind v4 + shadcn/ui Base UI (`≤ 150` linhas sem `sidebar.tsx`), `@base-ui/react/toast`, tema híbrido anti-FOUC, filtros client-side por URL, `Motion Reorder` (drag handle dedicado, bloqueio com filtros ativos, `onDragEnd`, teclado + `aria-live`), `<Field>` + Zod, `error-messages.ts` (`Record<ApiErrorCode, string>` + `?error=account_not_linked`), `AlertDialog` cascade delete, `queryClient.clear()` no logout, seletor de 6 cores AA, `nitro/vite` v3 + `GET /api/health`, `APP_ENV=staging` (`noindex` + selo), flag `ENABLE_REDACT` e **validação manual guiada (5 min) em browser real no build prod Nitro do container dev** | `apps/web` completo + testes de componentes, Demo (`localStorage`) e `SameOriginProxy` |

### Ciclo 3 — Governança Git, Mutation Testing, GHCR e Deploy na Railway

| Etapa / Módulo | Tema Central | Entregáveis Principais |
| --- | --- | --- |
| **Etapa 5 — Governança Git, CI/CD, GHCR, Homologação (`staging`) e Promoção para Produção** | `.github/ruleset-main.json` (Squash merge), `.github/pull_request_template.md`, `.github/dependabot.yml`, workflows `pr-title.yml`, `ci.yml`, `mutation.yml` (Stryker se aprovado na PoC), `cd.yml` (build `linux/amd64` + smoke test completo `migrate` + `api` + `web` + `SIGTERM` → GHCR `:staging` → redeploy sequencial com polling `api → web`), `promote.yml` (`docker buildx imagetools create` sem rebuild → `production`), `docker/api.Dockerfile` (`tsdown`) e `docker/web.Dockerfile` (`nitro/vite` standalone), perfil `prod` local (revalidação ponta a ponta no `--profile prod`), Railway Hobby (`staging` + `production`), **Perfil Curso \$0** e exit strategy **Coolify** | `docker/*.Dockerfile`, `.github/**`, `stryker.config.mjs`, `.env.example` |
| **Módulos Bônus (Pós-v1)** | Testes E2E com Playwright em Docker, mover tarefas entre listas, envio de e-mails transacionais (verificação/reset), eventos de domínio / histórico de atividades e trava otimista | Evolução contínua pós-lançamento |

---

## 3. Como Manter o Alinhamento com o Curso Durante o Projeto

Ao finalizar cada subetapa (`1.1` a `5.2`)/PR, atualizar [`10 — Progresso das Etapas`](./10-progresso-das-etapas.md) registrando:
- **O que foi construído** e quais conceitos de engenharia foram ensinados.
- **Pegadinhas reais evitadas** (ex.: IPv6 na Railway, `getSetCookie()`, `VITE_*` em promoção imutável, `Motion Reorder` com filtros, `dueDate` sem fuso).
- **Critério de conclusão (DoD)** verificado em [07 — Status, Roadmap e DoD](./07-decisoes-pendentes-e-proximos-passos.md) e o **ponto exato de retomada** da próxima subetapa.
