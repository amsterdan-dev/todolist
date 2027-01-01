# ADR-003: Frontend em Node 26 LTS com TanStack Start, Query, Base UI e Motion

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Queremos uma interface moderna, vibrante, acessível e com SSR de produção leve, rodando em container Node enxuto no **Google Cloud Run** sem `node_modules` na imagem final e respeitando a política Open-Source-First ([ADR-009](./ADR-009-politica-open-source-first-e-finops.md)), sem adotar runtimes experimentais que comprometam componentes acessíveis ou animações.

## Decisão
Adotar em `apps/web` sobre **Node 26 LTS ("Lithium" — `node:26-slim`, Active LTS até abr/2029) + pnpm v10+ + TypeScript**:
- **React 19 padrão:** estável, 100% compatível com `@base-ui/react` e Motion.
- **TanStack Start (React) + plugin `nitro/vite` v3:** roteamento file-based fortemente tipado, middleware global em `src/start.ts` (`createStart` + `requestMiddleware` para nonce CSP e headers de segurança), SSR e build standalone `.output/server/index.mjs` (copiado sozinho na imagem de produção, `NODE_OPTIONS=--max-old-space-size=384`, `HOST=0.0.0.0`, `PORT` padrão `8080` em prod / `3000` em dev, `GET /api/health` leve, healthcheck validando `r.ok` via `node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/api/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"` e `SIGTERM` limpo). Em dev Docker, `nitro({ devServer: { accessControl: false } })`, `server.host: true` e `server.allowedHosts: ['localhost', '127.0.0.1', 'web']` liberam `http://localhost:3000` e chamadas internas.
- **Regra anti-`VITE_*` (imagem imutável entre `staging` e `production`):** proibido usar variáveis `VITE_*` dependentes de ambiente. Em `__root.tsx`, `APP_ENV`, o fuso horário `tz` (cookie) e a configuração pública do Firebase Web SDK (`apiKey`, `authDomain`, `projectId`, `emulatorUrl`) são carregados **exclusivamente via `createServerFn({ method: 'GET' })` (`getRuntimeConfigServerFn`)** validado por Zod (retornando apenas objeto literal seguro, com `staleTime: Infinity` e `shouldReload: false`), nunca lendo `process.env` diretamente no `loader` isomórfico.
- **TanStack Query + `@tanstack/react-router-ssr-query`:** `QueryClient` instanciado por requisição no SSR com **`setupRouterSsrQueryIntegration`** em `src/router.tsx` (incluindo `ssr: { nonce }` lido via `getGlobalStartContext()`), desabilitando retry automático para erros `4xx`.
- **Cliente HTTP isomórfico sem race condition (`createIsomorphicFn`):** configurado uma única vez via `client.setConfig({ fetch: isomorphicFetch })` (jamais mutando headers no singleton global por requisição SSR); no ramo `.server()`, lê `getRequestHeaders()`, encaminha `Cookie`, `X-Request-Id` e OIDC token (`CLOUD_RUN_IAM_AUTH`), propaga cada item de `res.headers.getSetCookie()` via **`appendResponseHeader('set-cookie', ...)`** de `@tanstack/react-start/server`, e normaliza `!res.ok` com `res.clone()` lançando `ApiProblemError`.
- **Tailwind CSS v4 + shadcn/ui sobre Base UI (`@base-ui/react`, `--base base`):** sem Radix UI (regra `no-radix-ui`), toast nativo `@base-ui/react/toast`, triggers compostos com prop `render={<Button ... />}`, links-botão via `<Link className={buttonVariants(...)}>`, tema híbrido anti-FOUC (cookie + `<ScriptOnce>` sob nonce CSP + `suppressHydrationWarning` + `@custom-variant dark`) e `dueDate` timezone-safe determinístico no SSR.
- **Motion (`motion.dev` core MIT) com `<LazyMotion features={domMax}>` (sem `strict`):** usar `domMax` sem a flag `strict` — pois `strict` entra em conflito com `<Reorder.Group>`/`<Reorder.Item>` — travando via regra `no-restricted-imports` no `vp check` que o código de aplicação importe `m` de `motion/react-m` (liberando `Reorder` apenas nos módulos de reordenação), sob `<MotionConfig reducedMotion="user">`. Overlays Base UI usam transições CSS nativas.

## Consequências

### Positivas
- Imagem Docker de produção ultraleve (apenas `.output/`, zero `node_modules`) e 100% imutável entre `staging` e `production`.
- Elimina vazamento de sessão SSR entre usuários (zero mutação de singleton global) e garante `Reorder` + `LazyMotion` sem erro em runtime.
- Nonce CSP por requisição protege nativamente os scripts de hidratação/streaming do TanStack Start.

### Trade-offs e Pontos de Atenção
- `createServerFn` em `__root.tsx` exige validar com Zod a lista fechada de campos públicos devolvidos ao cliente para nunca vazar variáveis privadas do servidor.

## Valor Didático (Curso)
Ensina arquitetura frontend moderna de produção: SSR seguro com TanStack Start + `createServerFn` + nonce CSP em `src/start.ts`, cliente isomórfico sem race condition (`appendResponseHeader`), prevenção de Hydration Mismatch, acessibilidade com Base UI e otimização de bundle com `LazyMotion`.
