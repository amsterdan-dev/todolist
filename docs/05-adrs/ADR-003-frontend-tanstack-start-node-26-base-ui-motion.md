# ADR-003: Frontend em Node 26 LTS com TanStack Start, Query, Base UI e Motion

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Queremos uma interface moderna, vibrante, acessível e com SSR de produção leve, rodando em container Node enxuto no **Google Cloud Run** sem `node_modules` na imagem final e respeitando a política Open-Source-First ([ADR-009](./ADR-009-politica-open-source-first-e-finops.md)), sem adotar runtimes experimentais que comprometam componentes acessíveis ou animações.

## Decisão
Adotar em `apps/web` sobre **Node 26 LTS ("Lithium" — `node:26-slim`, Active LTS até abr/2029) + pnpm + TypeScript**:
- **React 19 padrão:** estável, 100% compatível com `@base-ui/react` e Motion (sem runtimes experimentais pré-1.0).
- **TanStack Start (React) + plugin `nitro/vite` v3:** roteamento file-based fortemente tipado, SSR e build standalone `.output/server/index.mjs` (copiado sozinho na imagem de produção, `NODE_OPTIONS=--max-old-space-size=384`, `HOST=0.0.0.0`, `PORT` lido do Cloud Run/Docker, `GET /api/health` leve, healthcheck via `node -e "fetch(...)"` e `SIGTERM` limpo). Em dev Docker, `nitro({ devServer: { accessControl: false } })` + `server.host: true` liberam `http://localhost:3000`.
- **Regra anti-`VITE_*` (imagem imutável entre `staging` e `production`):** proibido usar variáveis `VITE_*` dependentes de ambiente (como `APP_ENV`, URLs ou chaves públicas do Firebase). Tanto `APP_ENV` quanto a configuração pública do Firebase Web SDK (`apiKey`, `authDomain`, `projectId` e eventual `emulatorUrl` em dev) são lidos em runtime no **loader SSR de `__root.tsx`**, garantindo que a exata imagem `web:<sha>` seja promovida de `staging` para `production` sem rebuild.
- **TanStack Query + `@tanstack/react-router-ssr-query`:** `QueryClient` instanciado por requisição no SSR com **`setupRouterSsrQueryIntegration`** em `src/router.tsx` (dehydration/hydration e streaming sem *double fetch*), desabilitando retry automático para erros `4xx`.
- **Cliente HTTP isomórfico (`createIsomorphicFn`):** resolve `API_INTERNAL_URL` no servidor SSR vs. origem relativa no browser, injeta token IAM do Cloud Run quando `CLOUD_RUN_IAM_AUTH=true`, encaminha `Cookie` e `X-Request-Id` e repassa eventuais headers `Set-Cookie` da API na resposta SSR.
- **Tailwind CSS v4 + shadcn/ui sobre Base UI (`@base-ui/react`, `--base base`):** sem Radix UI (regra `no-radix-ui`), toast nativo `@base-ui/react/toast`, triggers compostos com prop `render={<Button ... />}`, links-botão via `<Link className={buttonVariants(...)}>`, tema híbrido anti-FOUC (cookie + `<ScriptOnce>` + `suppressHydrationWarning` + `@custom-variant dark`) e cálculo timezone-safe para `dueDate` no SSR.
- **Motion (`motion.dev` core MIT) com `<LazyMotion features={domMax} strict>`:** imports via `motion/react-m` para redução segura de bundle em animações da Home, Auth, hover das 15 SVGs 2D, transição expansiva ao abrir listas e `<Reorder.Group>`/`<Reorder.Item>` sob `<MotionConfig reducedMotion="user">`. Overlays Base UI usam transições CSS nativas.

## Consequências

### Positivas
- Imagem Docker de produção ultraleve (apenas `.output/`, zero `node_modules`) com ótimo tempo de boot no Google Cloud Run.
- Configuração de ambiente e Firebase resolvida em runtime no SSR preserva 100% da imutabilidade de `web:<sha>`.
- Zero conflito de runtime com Base UI e Motion; redução real de bundle via `LazyMotion`.

### Trade-offs e Pontos de Atenção
- Exige atenção no SSR para nunca compartilhar instância de `QueryClient` entre requisições.
- `domMax` é obrigatório no `LazyMotion` (e não `domAnimation`) por causa de drag/layout no `Reorder`.

## Valor Didático (Curso)
Ensina arquitetura frontend moderna de produção: SSR com TanStack Start + Nitro standalone + `setupRouterSsrQueryIntegration`, configuração runtime sem `VITE_*`, prevenção de FOUC e Hydration Mismatch, acessibilidade com Base UI e otimização de bundle com `LazyMotion`.
