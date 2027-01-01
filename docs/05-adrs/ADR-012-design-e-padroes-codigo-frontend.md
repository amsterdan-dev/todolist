# ADR-012: Design e Padrões de Código do Frontend (100% Funcional, Composição e `WorkspaceRepository`)

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Para manter o frontend (`apps/web`) coeso, livre de Hydration Mismatches, fácil de testar e dentro dos limites do `vp check`, precisamos padronizar o estilo de código React 19 / TypeScript, a hierarquia de estado e o compartilhamento de UI entre o app autenticado e a Demo completa em `localStorage`.

## Decisão
1. **Componentes 100% Funcionais e Composição:**
   - Zero class components e zero `React.FC`; usar sempre `export function Component({ ... }: ComponentProps)` com **named exports**.
   - Em `shared/components/ui/`, preservar compatibilidade com a prop `render={<Button ... />}` do Base UI e `ref` nativo do React 19 (sem `forwardRef` legado).
   - Preferir composição por `children` e slots (ex.: `<HomePage demoSlot={...} />`) para compor features em `routes/` sem violar `no-cross-feature-imports`.
   - Proibido usar `useEffect` para derivar estado; calcular valores derivados no render.
2. **Hierarquia Clara de Estado (Zero Redux / Zustand na v1) e `WorkspaceRepository`:**
   - **Mesmo TanStack Query em Produção e na Demo:** `features/lists` e `features/tasks` usam uma interface async mínima **`WorkspaceRepository`** em `shared/lib/` sob **os mesmos hooks TanStack Query**:
     - No app autenticado (`/lists`, `/lists/$listId`), `apiWorkspaceRepository` delega para o SDK `@hey-api/openapi-ts` (com prefetch SSR via `ensureQueryData`).
     - Na Home (`/`), `DemoWorkspaceProvider` envolve `<ClientOnly>` + um `QueryClient` isolado + `localStorageWorkspaceRepository` (validado com Zod v4, TTL 7 dias, 5 listas / 20 tarefas) + injeção de navegação (`selectedListId`, `onSelectList`) e filtros (`filters`, `onFiltersChange`) por props/adapter — evitando vazar `useNavigate()`/`Route.useSearch()` dentro da Demo e exercitando a mesma lógica de cache e *optimistic updates*.
   - **Estado de navegação e filtros (`status`, `priority`, aba `sign-in`/`sign-up` derivada de `pathname`):** **URL Search Params** do TanStack Router (ou estado local injetado na Demo).
   - **Estado efêmero de UI (diálogos, inputs, hover, ordem temporária de drag):** `useState` local no menor escopo possível.
3. **Shadcn-First (Base UI), Formulários, Tailwind v4 e Erros pt-BR Tipados:**
   - Tokens semânticos Tailwind v4 + `cn()` + `cva` (nunca cores soltas quebrando dark mode ou contraste AA).
   - Formulários com **`<Field>` + Zod v4** padronizados com **`@tanstack/react-form`** (ou helper único mapeando `ApiProblemError.fieldErrors` → `aria-invalid`, `aria-describedby` e foco no primeiro erro); notificações com **`@base-ui/react/toast`**; links-botão com **`<Link className={buttonVariants(...)}>`**.
   - Tradução de erros em `shared/lib/error-messages.ts` mantendo 3 mapas distintos e tipados:
     - `API_ERROR_MESSAGES: Record<ApiErrorCode, string>` (sincronizado 1:1 com `contracts/openapi.json`);
     - `FIREBASE_AUTH_ERROR_MESSAGES: Record<FirebaseAuthUiError, string>` (erros de login/cadastro/popup OAuth do Firebase Web SDK);
     - `DEMO_LIMIT_MESSAGES: Record<DemoLimitError, string>` (limites 5/20 da Demo com CTA para criar conta).
4. **Nomenclatura e Barrels:**
   - Arquivos `kebab-case` 100% em inglês (`task-item.tsx`, `use-lists-workspace.ts`); `index.ts` permitido apenas em `features/<feature>/index.ts`, `shared/api/index.ts`, `shared/components/ui/<comp>/index.ts` e `shared/illustrations/index.ts`.

## Consequências

### Positivas
- Elimina duplicação de hooks entre produção e Demo, garante zero Hydration Mismatch na Home e mantém `ApiErrorCode` 100% limpo de regras exclusivas de UI ou Firebase client.
- Mantém features pequenas dentro de `≤ 150` linhas/arquivo sem artifícios.

### Trade-offs e Pontos de Atenção
- `ListsWorkspace` e `TasksWorkspace` recebem callbacks de navegação e filtros por props/adapter em vez de acoplar diretamente a `useNavigate()`, o que aumenta ainda mais a testabilidade dos componentes.

## Valor Didático (Curso)
Ensina engenharia frontend moderna: Inversão de Dependência real na UI (`WorkspaceRepository` sob o mesmo TanStack Query), separação entre *server state*, *URL state* e *UI state*, prevenção de Hydration Mismatch e mapeamento tipado de erros ponta a ponta.
