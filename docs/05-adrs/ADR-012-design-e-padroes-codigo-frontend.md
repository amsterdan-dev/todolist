# ADR-012: Design e Padrões de Código do Frontend (100% Funcional, Composição e `WorkspaceRepository`)

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Para manter o frontend (`apps/web`) coeso, livre de Hydration Mismatches, sem race conditions no SSR, fácil de testar e dentro dos limites do `vp check`, precisamos padronizar o estilo de código React 19 / TypeScript, a hierarquia de estado e o compartilhamento de UI entre o app autenticado e a Demo completa em `localStorage`.

## Decisão
1. **Componentes 100% Funcionais e Composição:**
   - Zero class components e zero `React.FC`; usar sempre `export function Component({ ... }: ComponentProps)` com **named exports**.
   - Em `shared/components/ui/`, preservar compatibilidade com a prop `render={<Button ... />}` do Base UI e `ref` nativo do React 19 (sem `forwardRef` legado).
   - Preferir composição por `children` e slots (ex.: `<HomePage demoSlot={...} />`) para compor features em `routes/` sem violar `no-cross-feature-imports`.
   - Proibido usar `useEffect` para derivar estado; calcular valores derivados no render.
2. **Hierarquia Clara de Estado (Zero Redux / Zustand na v1) e `WorkspaceRepository`:**
   - **Mesmo TanStack Query e Mesmas `*QueryKey()` em Produção e na Demo:** `features/lists` e `features/tasks` usam uma interface async mínima **`WorkspaceRepository`** em `shared/lib/` sob **os mesmos hooks TanStack Query**, reutilizando exatamente as **`*QueryKey()` geradas pelo `@hey-api/openapi-ts`** (expostas via `shared/api/index.ts`) para garantir zero cache miss e zero *double fetch* após `ensureQueryData` no SSR:
     - No app autenticado (`/lists`, `/lists/$listId`), `apiWorkspaceRepository` delega para a fachada `shared/api/index.ts` (respeitando `additionalProperties: false` do Huma ao montar payloads `PUT` apenas com campos explícitos do DTO).
     - Na Home (`/`), `DemoWorkspaceProvider` envolve `<ClientOnly>` + um `QueryClient` isolado + `localStorageWorkspaceRepository` (validado com Zod v4 aceitando `z.uuid()`, operações `getItem`/`setItem` envolvidas em `try/catch` com fallback em memória para Safari privado/`QuotaExceededError`, TTL 7 dias, 5 listas / 20 tarefas) + injeção de navegação (`selectedListId`, `onSelectList`) e filtros (`filters`, `onFiltersChange`) por props/adapter.
   - **Expiração limpa da sessão de 7 dias (`401 UNAUTHORIZED`):** interceptador em `shared/api/client.ts` (fora de `/api/auth/session` e bootstrap público) executa `queryClient.clear()`, exibe toast amigável e redireciona para `/sign-in?redirect=<path>` validando estritamente caminho relativo seguro (`^\/[^/]`, prevenindo Open Redirect).
   - **Estado de navegação e filtros (`status`, `priority`, aba `sign-in`/`sign-up` derivada de `pathname`):** **URL Search Params** do TanStack Router (ou estado local injetado na Demo).
   - **Estado efêmero de UI (diálogos, inputs, hover, ordem temporária de drag):** `useState` local no menor escopo possível.
3. **Shadcn-First (Base UI), Formulários, Tailwind v4 e Erros pt-BR Tipados:**
   - Tokens semânticos Tailwind v4 + `cn()` + `cva` (nunca cores soltas quebrando dark mode ou contraste AA).
   - Formulários com **`<Field>` + Zod v4** padronizados com **`@tanstack/react-form`** (ou helper único mapeando `ApiProblemError.fieldErrors` — normalizados a partir do array `errors` do Huma `422` — para `aria-invalid`, `aria-describedby` e foco no primeiro erro); notificações com **`@base-ui/react/toast`**; links-botão com **`<Link className={buttonVariants(...)}>`**.
   - Tradução de erros em `shared/lib/error-messages.ts` mantendo 3 mapas distintos e tipados:
     - `API_ERROR_MESSAGES: Record<ApiErrorCode, string>` (sincronizado 1:1 com `contracts/openapi.json`);
     - `FIREBASE_AUTH_ERROR_MESSAGES: Record<FirebaseAuthUiError, string>` (erros `auth/*` do Firebase Web SDK);
     - `DEMO_LIMIT_MESSAGES: Record<DemoLimitError, string>` (limites 5/20 da Demo com CTA para criar conta).
4. **Nomenclatura e Barrels:**
   - Arquivos `kebab-case` 100% em inglês (`task-item.tsx`, `use-lists-workspace.ts`); `index.ts` permitido apenas em `features/<feature>/index.ts`, `shared/api/index.ts`, `shared/components/ui/<comp>/index.ts` e `shared/illustrations/index.ts`.

## Consequências

### Positivas
- Zero cache miss entre `ensureQueryData` no SSR e hooks das features; zero *crash* em Safari privado na Demo (`try/catch` + fallback em memória).
- Elimina duplicação de hooks entre produção e Demo e mantém `ApiErrorCode` 100% limpo de regras exclusivas de UI ou Firebase client.
- Mantém features pequenas dentro de `≤ 150` linhas/arquivo sem artifícios.

### Trade-offs e Pontos de Atenção
- `ListsWorkspace` e `TasksWorkspace` recebem callbacks de navegação e filtros por props/adapter em vez de acoplar diretamente a `useNavigate()`, o que aumenta ainda mais a testabilidade dos componentes.

## Valor Didático (Curso)
Ensina engenharia frontend moderna: Inversão de Dependência real na UI (`WorkspaceRepository` compartilhando query keys do OpenAPI), tratamento seguro de `401` sem Open Redirect, resiliência a `localStorage` indisponível e mapeamento tipado de erros `422` do Huma v2.
