# ADR-003: Frontend em Node 26 LTS com TanStack Start, Query, Base UI e Motion

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Queremos uma interface moderna, vibrante, acessível e com SSR de produção leve, rodando em container Node enxuto no **Google Cloud Run** sem `node_modules` na imagem final, com fronteiras limpas entre cliente/servidor e compatível com testes unitários, de UI (`jsdom`), SSR standalone e **mutation testing (`StrykerJS`)**, respeitando a política Open-Source-First ([ADR-009](./ADR-009-politica-open-source-first-e-finops.md)).

## Decisão
Adotar em `apps/web` sobre **Node 26 LTS ("Lithium" — `node:26-slim`, Active LTS até abr/2029) + `pnpm@10.x` (instalado explicitamente via `npm install -g`, pois Corepack foi removido no Node 25/26) + TypeScript**:
- **React 19 padrão:** estável, 100% compatível com `@base-ui/react` e Motion.
- **TanStack Start (React) + plugin `nitro/vite` v3:**
  - Roteamento file-based fortemente tipado, middleware global em `src/start.ts` (`createStart` + **`createCsrfMiddleware({ filter: (ctx) => ctx.handlerType === 'serverFn', origin: new URL(APP_URL).origin })`** obrigatório — pois criar `src/start.ts` desliga o CSRF automático de `/_serverFn/*`! — + `requestMiddleware` consumindo `src/shared/server/security-headers.ts` para nonce CSP, **`Cache-Control: private, no-store` + `Vary: Cookie` em TODAS as respostas HTML SSR e `/_serverFn/*`**, e redirect `308` via `Host`), SSR e build standalone `.output/server/index.mjs` (copiado sozinho na imagem de produção, `NODE_OPTIONS=--max-old-space-size=384`, `HOST=0.0.0.0`, `PORT` padrão `8080` em prod / `3000` em dev, `GET /api/health` leve, healthcheck validando `r.ok` e `SIGTERM` limpo).
  - Em dev Docker, `nitro({ devServer: { accessControl: false } })`, `server.host: true` e `server.allowedHosts: ['localhost', '127.0.0.1', 'web']` liberam `http://localhost:3000` e chamadas internas.
  - **Isolamento de plugins em testes (`!process.env.VITEST`):** em `apps/web/vite.config.ts`, os plugins full-stack `tanstackStart()` e `nitro()` são condicionados a **`!process.env.VITEST`** (e o StrykerJS usa o arquivo dedicado `apps/web/vitest.stryker.config.ts` sem Nitro/TanStack Start), evitando regeneração de `routeTree.gen.ts`, conflitos de `optimizeDeps` e timeouts de shutdown em testes e mutação.
- **Regra anti-`VITE_*` (imagem imutável entre `staging` e `production`):** proibido usar variáveis `VITE_*` dependentes de ambiente. Em `__root.tsx`, `APP_ENV`, o fuso horário `tz` (cookie), `theme` (validado contra allowlist fechada `'light' | 'dark' | 'system'`) e a configuração pública do Firebase Web SDK (`apiKey`, `authDomain`, `projectId`, `emulatorUrl`) são carregados **exclusivamente via `createServerFn({ method: 'GET' })` (`getRuntimeConfigServerFn` em `src/shared/server/runtime-config.ts`)** validado por Zod (retornando apenas objeto literal seguro, com `staleTime: Infinity` e `shouldReload: false`), nunca lendo `process.env` diretamente no `loader` isomórfico.
- **TanStack Query + `@tanstack/react-router-ssr-query`:** `QueryClient` instanciado por requisição no SSR com **`setupRouterSsrQueryIntegration`** em `src/router.tsx` (incluindo `ssr: { nonce }` lido via `getGlobalStartContext()`), conectando a política central de expiração `401` (`src/app/session-expiration.ts`) em `QueryCache.onError`/`MutationCache.onError`, **`queries.retry = 0` no SSR** (`typeof window === 'undefined'`) e retry máx. `2` no browser apenas em `502`/`503`/`504`/rede (nunca `4xx`, `500` ou mutations). Rotas `_authenticated` definem **`errorComponent` explícito** tratando `503 UPSTREAM_UNAVAILABLE` com mensagem amigável + *"Tentar novamente"* (`router.invalidate()`) sem deslogar o usuário.
- **Cliente HTTP isomórfico 100% stateless (`src/shared/api/client.ts`):** configurado uma única vez via `client.setConfig({ fetch: isomorphicFetch })` (jamais mutando headers no singleton global por requisição SSR e sem redirecionamento ou toast embutidos); no SSR autenticado (`routes/_authenticated.tsx`), redireciona localmente para `/sign-in` quando o cookie `todolist_session` está ausente (sem acordar a API); no ramo `.server()`, delega para helpers puros (`buildServerForwardHeaders`, `forwardSetCookies`, `normalizeApiProblemResponse`), aplica **`AbortSignal.timeout(25_000)`**, encaminha `Cookie`, **`X-Client-IP`**, `X-Request-Id` e OIDC token (`src/shared/server/cloud-run-iam.ts`), propaga cada item de `res.headers.getSetCookie()` via **`appendResponseHeader('set-cookie', ...)`**, e normaliza `!res.ok` com `res.clone()` lançando `ApiProblemError`.
- **Tailwind CSS v4 + shadcn/ui sobre Base UI (`@base-ui/react`, `--base base`):** sem Radix UI (regra `no-radix-ui`), toast nativo `@base-ui/react/toast`, triggers compostos com prop `render={<Button ... />}`, links-botão via `<Link className={buttonVariants(...)}>`, tema híbrido anti-FOUC (cookie + `<ScriptOnce>` sob nonce CSP + `suppressHydrationWarning` + `@custom-variant dark`) e `dueDate` timezone-safe determinístico no SSR.
- **Motion (`motion.dev` core MIT) com `<LazyMotion features={domMax}>` (sem `strict`):** usar `domMax` sem a flag `strict` — pois `strict` entra em conflito com `<Reorder.Group>`/`<Reorder.Item>` — travando via regra `no-restricted-imports` no `vp check` que o código de aplicação importe `m` de `motion/react-m` (liberando `Reorder` apenas nos módulos de reordenação), sob `<MotionConfig reducedMotion="user">`. Overlays Base UI usam transições CSS nativas.

## Consequências

### Positivas
- Imagem Docker de produção ultraleve (apenas `.output/`, zero `node_modules`) e 100% imutável entre `staging` e `production`.
- `src/shared/api/client.ts` stateless elimina vazamento de sessão SSR e separa transporte HTTP da política de navegação `401` (`src/app/session-expiration.ts`).
- Guard `!process.env.VITEST` mantém `vp test` e `StrykerJS` rápidos e determinísticos sem interferência de plugins full-stack.

### Trade-offs e Pontos de Atenção
- `createServerFn` em `__root.tsx` exige validar com Zod a lista fechada de campos públicos devolvidos ao cliente para nunca vazar variáveis privadas do servidor.

## Valor Didático (Curso)
Ensina arquitetura frontend moderna de produção: SSR seguro com TanStack Start + `src/shared/server/` + `createServerFn` + nonce CSP em `src/start.ts`, cliente isomórfico stateless (`appendResponseHeader`), isolamento de plugins Vite para testes/mutação, acessibilidade com Base UI e otimização de bundle com `LazyMotion`.
