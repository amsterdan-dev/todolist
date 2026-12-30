# 08 — UI da v1, Estratégia de Testes e CI/CD

Este documento consolida as definições finais de interface da v1, direção visual, qualidade/testes com **Vite+** e automação de **CI/CD** no GitHub Actions, registradas nos [ADR-017](./05-adrs/ADR-017-ui-v1-tailwind-tema-motion-reorder-e-openapi-dev.md), [ADR-018](./05-adrs/ADR-018-estrategia-testes-ci-cd-e-deploy-railway.md), [ADR-023](./05-adrs/ADR-023-value-objects-seletivos-stryker-e-cd-ghcr-railway.md), [ADR-024](./05-adrs/ADR-024-ambiente-homologacao-staging-e-promocao-producao.md), [ADR-027](./05-adrs/ADR-027-design-e-padroes-codigo-frontend.md) e [ADR-028](./05-adrs/ADR-028-direcao-visual-home-demo-ilustracoes-svg.md).

---

## 1. Interface, Direção Visual e Experiência do Usuário (v1)

### 1.1 Direção Visual ("CSS Awards" Sem Cara de IA), Base UI, Shadcn-First e Componentização
- **Identidade visual vibrante e autoral ([ADR-028](./05-adrs/ADR-028-direcao-visual-home-demo-ilustracoes-svg.md)):** estética colorida, expressiva e animada inspirada em sites premiados (*CSS Design Awards / Awwwards*), com tipografia open source expressiva, alto contraste (AA) e **zero cara de IA** (proibidas fotos de banco ou ilustrações fotorrealistas/AI-generated). Todas as ilustrações são **SVGs 2D autorais, coloridos e estilizados (não realistas)**, presentes na Home, na tela de autenticação e nos cards de listas.
- **Base CSS e Primitivos:** **Tailwind CSS v4** + **shadcn/ui sobre Base UI (`@base-ui/react`, `shadcn init --base base`)** integrado ao TanStack Start (`nitro/vite` v3) e Vite+.
- **Shadcn-first:** sempre usar componentes prontos do shadcn/ui (`shared/components/ui/`) antes de criar componente próprio. Notificações usam **`@base-ui/react/toast` nativo** (MIT, sem dependência extra).
- **Links com aparência de botão:** usar sempre `<Link className={buttonVariants(...)}>` — **nunca** `<Button render={<Link />} nativeButton={false}>` (que força `role="button"` no `<a>` e prejudica acessibilidade).
- **Componentização máxima (garantida no `vp lint`):** ≤ **150 linhas/arquivo**, ≤ **80 linhas/função `.tsx`**, ≤ **40 linhas/função `.ts`**, `max-depth: 2`, `max-params: 4` — **incluindo `shared/components/ui/`**. **Não** instalar o megacomponente `sidebar.tsx` (~700 linhas); montar a sidebar com `<aside>` enxuto + `Sheet` no mobile, e modularizar primitivos compostos (`dialog`, `select`, `dropdown-menu`, `sheet`) em `ui/<comp>/index.ts`.
- **Padrões de código do frontend ([ADR-027](./05-adrs/ADR-027-design-e-padroes-codigo-frontend.md)):** 100% funcional (`export function` com named exports, sem `React.FC`, sem classes), composição por `children`/slots, sem `useEffect` para derivar estado, sem Redux/Zustand (TanStack Query + URL Search Params + `useState` local), tokens semânticos Tailwind v4 + `cn()` + `cva` (sem cores hardcoded), arquivos em `kebab-case` inglês e `index.ts` restrito à API pública das features e primitivos compostos `ui/<comp>/`.
- **Temas sem flash (anti-FOUC em SSR):** suporte a **Claro**, **Escuro** e **Sistema** já na v1 usando estratégia híbrida: **cookie de tema lido no SSR** + `<ScriptOnce>` inline mínimo + `suppressHydrationWarning` no `<html>` + `@custom-variant dark` no Tailwind v4.

### 1.2 Mapa de Telas e Fluxos Críticos da v1
1. **Home Pública (`/`) — 3 Seções ([ADR-028](./05-adrs/ADR-028-direcao-visual-home-demo-ilustracoes-svg.md)):**
   - **1. Header + Hero:** logo autoral + botão **"Entrar"** (nunca "Login") que navega para `/lists` (se não logado, redireciona automaticamente para `/sign-in`; se já autenticado, entra direto nas listas) + apresentação/descrição colorida e animada do produto com ilustrações 2D SVG.
   - **2. Demonstração Interativa Completa (Mini-App):** logo abaixo do Hero, em moldura de largura reduzida (*app window*), expondo **todas as funcionalidades e telas internas do app** (listas com 15 SVGs, transição expansiva, tarefas, filtros, drag-and-drop) via `WorkspaceDataSource` apoiado em **`localStorage`** com validação Zod v4, **TTL de 7 dias** e **limites de armazenamento** (5 listas / 20 tarefas por lista, convidando a criar conta gratuita para uso ilimitado).
   - **3. Footer:** rodapé colorido, ilustrado e alinhado à identidade visual do app.
2. **Autenticação (`/sign-in` e `/sign-up`):**
   - Tela rica com cores, ilustrações 2D SVG e animações, contendo **`Tabs` (shadcn/Base UI) alternando entre "Entrar" e "Criar conta"** (`/sign-up` abre diretamente na aba de cadastro).
   - Formulários enxutos construídos com **`<Field>` do shadcn/ui + Zod v4** (sem dependência extra de lib de formulários).
   - Botões de **Continuar com Google** e **Continuar com GitHub** exibidos dinamicamente conforme resposta de `auth.getEnabledProviders`, enviando `errorCallbackURL: '/sign-in'` em `signIn.social`.
   - Erros de retorno OAuth na querystring (como `?error=account_not_linked` causado por `disableImplicitLinking: true` quando já existe conta por e-mail/senha, ou `?error=access_denied`) são traduzidos em `/sign-in` via `error-messages.ts` com orientação clara (entrar com e-mail/senha), sem criar tela de vinculação na v1.
   - Redirecionamento automático para `/lists` se já houver sessão ativa.
3. **Tela Principal de Listas (`/lists`) e Página da Lista (`/lists/$listId`):**
   - **Proteção no `beforeLoad` SSR:** diferencia explicitamente **`401`** (redirect para `/sign-in`) de **`5xx`/timeout** (exibe *ErrorBoundary* amigável com botão de tentar novamente — evitando loop de redirect durante *cold start* do *App Sleeping*).
   - **Logout limpo:** chama `queryClient.clear()` antes de redirecionar para `/sign-in`, impedindo vazamento visual de cache entre contas.
   - **Tela de Listas (`/lists` — página principal do app):** exibe os cards coloridos de listas com suas **15 ilustrações 2D SVG autorais** (com **animação viva no hover**), contadores (`totalTasks`/`pendingTasks`/`completedTasks`, sincronizados via `orpc.lists.list.queryKey()`), seletor visual das 15 ilustrações + seletor de 6 cores acessível (`role="radiogroup"`, nomes pt-BR, contraste AA) e reordenação por drag-and-drop/teclado.
   - **Transição Expansiva de Tela Cheia (`/lists` → `/lists/$listId`):** ao clicar em uma lista, sua ilustração SVG **expande cobrindo a tela inteira** (ou todo o viewport do mini-app na Home) em uma transição cinematográfica rápida (~350–500 ms via Motion) que revela a página da lista (`/lists/$listId`).
   - **Exclusão de Lista em Cascata:** exige confirmação em **`AlertDialog`** mostrando a quantidade exata de tarefas que serão apagadas junto; se a lista excluída for a ativa, redireciona automaticamente para `/lists`.
   - **Área de Tarefas (`/lists/$listId`):** busca todas as tarefas da lista numa **única query key** e aplica filtros (`status`, `priority`) no cliente sincronizados via **search params do TanStack Router**. **Tarefas não possuem cor de card nem imagem associada**, mas cada propriedade é **imediatamente escaneável por cor semântica distinta** (contraste AA + ícones/labels): status (`pending`/`completed`), prioridade (`low`/`medium`/`high`), vencimento (`dueDate` civil `YYYY-MM-DD`: vencida / hoje / futura) e indicador de descrição/notas.
   - **Tradução de erros em pt-BR (travada em compilação):** dicionário em `apps/web/src/shared/lib/error-messages.ts` tipado como **`Record<ApiErrorCode, string>`** (usando `ApiErrorCode` exportado de `packages/contracts`, mais mapa dos erros OAuth/Better Auth), garantindo no `//#check` que 100% dos códigos têm tradução amigável em português (exibida nos campos ou via `@base-ui/react/toast`).
   - **Empty States:** estados ilustrados e coloridos convidando a criar a primeira lista ou a primeira tarefa.

### 1.3 Drag-and-Drop, Ilustrações SVG e Animações (Motion + Base UI + TanStack Query)
- **Divisão de animações:** overlays do Base UI (`Dialog`, `Sheet`, `Select`, `DropdownMenu`) usam **transições CSS nativas** (`data-[starting-style]`/`data-[ending-style]`); **Motion (`motion.dev` core MIT)** anima a Home, a tela de Auth, os **elementos internos das 15 ilustrações SVG no hover**, a **transição expansiva ao abrir uma lista** e `<Reorder.Group>`/`<Reorder.Item>`, tudo sob `<MotionConfig reducedMotion="user">`.
- **Drag-and-drop seguro e acessível:**
  - **Drag handle dedicado** (`useDragControls`, `dragListener={false}`, `touch-action: none` apenas no handle) para não atrapalhar scroll mobile nem cliques em checkboxes/botões.
  - **Bloqueio com filtros ativos:** quando qualquer filtro (`status` ou `priority`) estiver ativo, o drag e os botões de reordenação ficam desabilitados com um aviso curto + ação *"Limpar filtros"*, impedindo envio de subconjunto parcial para `ReorderTasks`.
  - **Sem flood na API:** estado local acompanha o arraste no `onReorder`, mas a mutation oRPC (`ReorderLists`/`ReorderTasks`) dispara **somente no `onDragEnd`** e apenas se a ordem efetivamente mudou, com *optimistic update* e rollback automático em caso de erro.
  - **Acessibilidade por teclado:** botões *"Mover para cima"* / *"Mover para baixo"* + região `aria-live="polite"` anunciando a nova posição.

### 1.4 Indicador de Homologação e Proteção contra Indexação (`APP_ENV=staging`)
- Quando `APP_ENV=staging` (lido em runtime no SSR do `__root.tsx`, **nunca** via `VITE_*`), o `apps/web` exibe um selo discreto (*"Ambiente de Homologação"*), devolve `X-Robots-Tag: noindex, nofollow` e serve `/robots.txt` com `Disallow: /` ([ADR-024](./05-adrs/ADR-024-ambiente-homologacao-staging-e-promocao-producao.md)).

### 1.5 Documentação Interativa em Dev (oRPC OpenAPI)
- Montado com `OpenAPIHandler` + **Scalar** (core MIT) em `/docs` **exclusivamente quando `APP_ENV === 'development'`** (desabilitado em `staging` e `production`).

---

## 2. Estratégia de Testes (100% Docker + Vite+ `vp test`)

Todos os testes do monorepo usam **`vp test`** dentro do Docker ([ADR-018](./05-adrs/ADR-018-estrategia-testes-ci-cd-e-deploy-railway.md), [ADR-021](./05-adrs/ADR-021-contratos-repositorio-catalogo-erros-e-cobertura-seletiva.md) e [ADR-023](./05-adrs/ADR-023-value-objects-seletivos-stryker-e-cd-ghcr-railway.md)):

| Camada | O que Testa | Ambiente | Cobertura / Garantia |
| --- | --- | --- | --- |
| **Unitários (Backend)** | `domain/` (entidades, VOs, erros) e `app/usecases/` com repositórios *in-memory* | Node (sem banco, sem HTTP) | Threshold travado no `vite.config.ts`: **95%** lines/functions/statements e **90%** branches (meta de excelência: **100%**) |
| **Contrato de Repositório** | Mesma suíte (`*.contract.ts`) no fake *in-memory* e no Drizzle/PostgreSQL (com callback `seedTask` para `ListSummary`) | Node + `postgres-test` (`tmpfs`) | Garante paridade total entre fake e PostgreSQL |
| **Catálogo de Erros & Arquitetura** | Sincronia 1:1 das **Seções 1–3** (15 erros de domínio em `*.error.ts`) com `.errors(...)` oRPC, mapa em `infra/http/` e `docs/error-codes.md`; cobertura pt-BR travada via `Record<ApiErrorCode, string>` no `//#check` + `dependency-cruiser` por workspace | Node / CI | 100% dos códigos sincronizados e fronteiras arquiteturais protegidas |
| **Integração & Borda (Backend)** | Fastify + oRPC + Better Auth + Drizzle + `ON DELETE CASCADE`, concorrência no `Reorder` (advisory locks), isolamento `404`, `/health/ready`, **logger Pino em stream (`[Redacted]` + query OAuth)** e **`db:seed` executado 2x (idempotência)** | `postgres-test` em `tmpfs` (`compose.test.yaml`) | Fluxos críticos reais de produção |
| **Frontend, Demo & Proxy (`apps/web`)** | Fluxos críticos de UI, testes do **`SameOriginProxy`** (`getSetCookie()`, path traversal, anti-spoofing IP, sanitização `x-request-id`, CSRF `Origin`/MIME), testes do **`localStorage` da Demo** (TTL 7 dias, limites 5 listas/20 tarefas, fallback de JSON corrompido) + **validação manual guiada (5 min) em browser real** (hover/transição das ilustrações SVG + Base UI + Redact + Motion) | DOM (`vp test`) + browser real | Evita falso verde do jsdom com `@tanstack/redact` |
| **Mutation Testing (Stryker)** | Força real dos testes unitários em `domain/` e `app/usecases/` (**condicionado à PoC de 15 min na Etapa 1** com `vite-plus`; se conflitar, move para Módulo Bônus) | Docker (`test:mutation`) + CI semanal | `high: 95, low: 85, break: 85` (sem travar PRs) |
| **E2E (Playwright)** | Fluxos completos automatizados no navegador | **Módulo bônus pós-v1** | — |

---

## 3. Pipelines de CI/CD (GitHub Actions + GHCR + Homologação/Produção)

```mermaid
flowchart LR
    Trigger["Push / Pull Request"] --> PR["pr-title.yml\nConventional Commits"]
    Trigger --> CI["ci.yml\n//#check + arch (back/front)\n+ vp test (c/ Postgres) + docker build"]
    CI -->|"Sucesso na main"| CD["cd.yml\nBuild linux/amd64 (cache GHA)\n+ Smoke Test completo (migrate + api + web + SIGTERM)\n+ Push GHCR (:sha, :staging)"]
    CD -->|"Sequencial: api → web"| Staging["Railway Staging\n(Homologação / App Sleeping)"]
    Staging -->|"Aprovação humana"| Promote["promote.yml\ndocker buildx imagetools create\n(:production, :latest — sem rebuild)"]
    Promote -->|"Sequencial: api → web"| Prod["Railway Production\n(pre-deploy migrate + rollout)"]
```

1. **`pr-title.yml` + Proteção da `main` (`.github/ruleset-main.json`):** valida títulos de PR em Conventional Commits (inglês); ruleset na `main` (grátis em repo público) exige PR com CI verde e **somente `Squash merge`**. Inclui `.github/pull_request_template.md` e `.github/dependabot.yml`.
2. **`ci.yml` (todo PR e push na `main`):**
   - `turbo run //#check` (formatação `vp fmt --check`, lint `vp lint --type-aware --deny-warnings` na raiz, typecheck) + `turbo run arch` (`dependency-cruiser` por workspace).
   - `turbo run test` (unitários com thresholds 95%/90%, Contract Tests, verificação `docs/error-codes.md`, integração com Postgres, testes de proxy/Pino/seed e componentes).
   - `docker build` de `docker/api.Dockerfile` e `docker/web.Dockerfile` (com cache BuildKit `type=gha`).
3. **`mutation.yml` (semanal + `workflow_dispatch`):** Stryker leve sobre `domain/` e `app/usecases/` (se validado na PoC da Etapa 1), salvando relatório HTML como artefato.
4. **`cd.yml` (após `ci.yml` verde na `main` → Homologação automática):**
   - Compila imagens `linux/amd64` de `api` e `web` uma única vez.
   - **Smoke test completo** em container: sobe Postgres limpo → roda `node dist/db/migrate.js` → sobe `api` e valida `GET /health/ready` (`200`) → sobe `web` apontando para `api`, valida `GET /api/health`, `GET /` (SSR da Home), `GET /sign-in` (SSR) e chamada via proxy → envia `docker stop` (`SIGTERM`) em ambos confirmando exit code `0`.
   - Publica no GHCR (`:<sha>` e `:staging`).
   - Com `RAILWAY_STAGING_TOKEN`, faz redeploy **sequencial com polling** em `staging`: salva o ID do deployment anterior de `api`, dispara `railway redeploy --service api --yes`, aguarda `SUCCESS` em `railway deployment list --service api --limit 1 --json` + `jq` (abortando em `FAILED`/`CRASHED`), e só então dispara `web`.
5. **`promote.yml` (aprovação humana / `workflow_dispatch` → Produção):**
   - Usa `docker buildx imagetools create` para aplicar `:production` e `:latest` na **mesma imagem `:<sha>`** (zero rebuild).
   - Com `RAILWAY_PRODUCTION_TOKEN`, faz redeploy **sequencial com polling** em `production` (`api` aguardando `SUCCESS` → `web`).
