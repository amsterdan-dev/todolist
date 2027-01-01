# ADR-012: Design e Padrões de Código do Frontend (DDD Funcional, Portas Segregadas e Composition Root `src/app/`)

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Para respeitar **Clean Architecture, Feature-Based e DDD irrestritamente** no frontend (`apps/web`) sem introduzir classes artificiais que quebram serialização SSR (`Seroval`) ou ergonomia do React 19, precisamos definir camadas claras dentro de cada feature, segregar portas por Bounded Context (substituindo o antigo `WorkspaceRepository` monolítico), isolar `@hey-api/openapi-ts` e Firebase SDK em ACLs e centralizar a composição em `src/app/`.

## Decisão
1. **DDD Funcional 100% React 19 & SSR/Seroval-Safe:**
   - **Zero classes** em `src/features/**` (travado por `eslint-js/no-restricted-syntax` via `oxlint-plugin-eslint`, que também proíbe `dangerouslySetInnerHTML`) e zero `React.FC`; usar sempre `export function Component({ ... }: ComponentProps)` com **named exports** e `ref` nativo do React 19 (preservando `render={<Button ... />}` do Base UI em `shared/components/ui/`).
   - **Shared Kernel Puro (`src/shared/kernel/`):** zero React, TanStack, Zod, API ou DOM — Branded Value Objects (`UserId`, `ListId`, `TaskId`, `CivilDate`, `PaletteColor` 6 cores AA, `IllustrationKey` 15 chaves), `DomainError<TCode>` + `DomainErrorKind`, `countCodePoints` (`[...s].length`, 100% alinhado ao `utf8.RuneCountInString` do Go), `getTodayCivilDateInTimeZone`, e portas `Clock` / `IdGenerator` (com `new Date()` e `crypto.randomUUID()` proibidos em `kernel/` e `domain/`).
   - Proibido usar `useEffect` para derivar estado; calcular valores derivados no render; preferir composição por `children` e slots.
2. **Portas Segregadas por Bounded Context (Substituindo `WorkspaceRepository` Monolítico):**
   - Cada feature declara sua própria porta no seu `domain/` falando **exclusivamente modelos de domínio `readonly`** (nunca DTOs `@hey-api` nem códigos `auth/*` do Firebase):
     - `features/lists/domain/`: `TodoList`, `ListSummary`, políticas (`validateListTitle`, `buildListReorderPlan`, `MAX_LISTS_PER_USER = 200`) e porta **`ListRepository`** (`listSummaries`, `getSummaryById`, `create`, `update`, `reorder`, `remove`).
     - `features/tasks/domain/`: `TodoTask`, `TaskFilters`, `classifyTaskDueDate` (determinístico via cookie `tz`), `filterTasks`, `buildTaskReorderPlan` (`MAX_TASKS_PER_LIST = 500`) e porta **`TaskRepository`** (`listByList`, `create`, `update`, `toggleStatus`, `reorder`, `remove`).
     - `features/auth/domain/`: `AuthUser`, `OAuthProvider`, `validatePassword` (8–128), `parseSafeRedirectPath` (validação estrita WHATWG URL: `raw.startsWith('/')`, `!raw.startsWith('//')`, `!raw.includes('\\')`, sem controles, origem sintética válida e destino restrito a `/lists` ou `/lists/...`, fallback `/lists` — bloqueando `/\evil.com` e Open Redirect), `AuthErrorCode` (sem prefixo `auth/`) e porta **`AuthGateway`**.
     - `features/demo/domain/`: `DemoPolicy` (`DEMO_TTL_MS = 7d`, `5` listas / `20` tarefas, `DemoLimitErrorCode`, `isDemoExpired`) e porta **`DemoStoragePort`**.
3. **Camada `application/` — Query Keys e Query Options Próprias (Zero SSR Cache Miss + Zero Vazamento OpenAPI):**
   - `features/{lists,tasks,auth}/application/` definem seus próprios `*QueryKeys` (`listQueryKeys`, `taskQueryKeys`, `authQueryKeys`), `*QueryOptions(repo)` e Providers de porta (`ListRepositoryProvider`, `TaskRepositoryProvider`, `AuthGatewayProvider`).
   - Os loaders SSR (`routes/_authenticated/lists.tsx`, `lists.$listId.tsx`), os hooks no cliente e a Demo na Home chamam **exatamente as mesmas `*QueryOptions(repo)`** — zero cache miss, zero *double fetch* e zero acoplamento da camada `application/` ao `@hey-api/openapi-ts`!
   - Estado de navegação e filtros vive em **URL Search Params** nas rotas (ou estado local injetado na Demo); **zero TanStack Router dentro de `src/features/**`** (travado por `no-router-in-features`). Estado efêmero de UI (modais, drag local) fica em `useState`; zero Redux/Zustand na v1.
4. **Camada `infra/` (ACLs) + Composition Root `src/app/`:**
   - `features/{lists,tasks}/infra/` (exposto apenas via `infra/index.ts` para `src/app/`): adaptadores HTTP consumindo `src/shared/api/index.ts`, traduzindo DTOs ↔ modelos de domínio (garantindo `PUT` explícito com `null` para `description`/`dueDate` conforme `additionalProperties: false` do Huma v2) e `ApiProblemError` → `DomainError`.
   - `features/auth/infra/`: único local com `firebase/*` — `firebase-auth-client.ts` (thin singleton `initializeAuth` + `inMemoryPersistence` + `browserPopupRedirectResolver` + guard HMR), `firebase-error-mapper.ts` (ACL `auth/*` → `AuthErrorCode`) e `createFirebaseAuthGateway({ sdk, sessionApi })`.
   - `features/demo/infra/`: `createBrowserStorageAdapter()` encapsulando `window.localStorage` em `try/catch` com fallback automático em memória (`Map`) para Safari privado/`QuotaExceededError`.
   - **Composition Root `src/app/`:**
     - `container.ts`: instancia `HttpListRepository`, `HttpTaskRepository` e `FirebaseAuthGateway` para `RouterContext` + SSR;
     - `session-expiration.ts`: política central de `401 UNAUTHORIZED` plugada em `QueryCache.onError`/`MutationCache.onError` no `src/router.tsx` (`queryClient.clear()` + toast + redirect via `parseSafeRedirectPath`), deixando `src/shared/api/client.ts` **100% stateless**;
     - `error-catalog.ts`: mescla `shared/i18n/common-error-messages.ts` + `features/{auth,lists,tasks}/ui/*-error-messages.ts` com **`satisfies Record<ApiErrorCode, string>`** + lookup puro;
     - `providers/app-providers.tsx` e `layout/authenticated-shell.tsx` (compõe `AppShellHeader` + `useSignOut`);
     - `app/demo/`: `demo-workspace-store.ts` (Zod v4 `z.uuid()`, TTL 7d, 5/20, cascade, `ListSummary` sobre `DemoStoragePort` + `Clock` + `IdGenerator`), `demo-list-repository.ts`, `demo-task-repository.ts` e `composed-demo-app.tsx` (`<ClientOnly>` + `QueryClient` isolado + slots no `DemoAppFrame`).
5. **Shadcn-First (Base UI), Formulários, Nomenclatura e Barrels:**
   - Tokens semânticos Tailwind v4 + `cn()` + `cva`; formulários `<Field>` + Zod v4 (`@tanstack/react-form` ou helper único mapeando `fieldErrors` do Huma `422` para `aria-invalid`/`aria-describedby`); toast `@base-ui/react/toast`; links-botão `<Link className={buttonVariants(...)}>`.
   - Arquivos `kebab-case` em inglês. Barrels permitidos apenas em `features/<f>/index.ts` (API pública **sem `infra/`**), `features/<f>/infra/index.ts` (exclusivo para `src/app/`), `shared/kernel/index.ts`, `shared/api/index.ts`, `shared/components/ui/<comp>/index.ts` e `shared/illustrations/index.ts`.

## Consequências

### Positivas
- Zero cross-feature imports, zero TanStack Router em features, zero `@hey-api`/Firebase/`localStorage` vazando para `domain/`, `application/` ou `ui/`.
- Cada camada (`kernel`, `domain`, `application`, `infra`, `shared/server`, `app/demo`) torna-se 100% testável isoladamente sob Vitest e **StrykerJS v10.x**.
- Mantém features pequenas dentro de `≤ 150` linhas/arquivo e `≤ 40/80` linhas/função de forma natural.

### Trade-offs e Pontos de Atenção
- A composição cross-feature (Home + Demo, header de `/lists/$listId` via `headerSlot`, shell autenticado) exige passar slots/callbacks nas rotas ou em `src/app/`, o que torna as dependências explícitas e fáceis de auditar.

## Valor Didático (Curso)
Mostra como aplicar Clean Architecture e DDD em React 19 moderno **sem OOP forçada**: Branded VOs, portas segregadas, Query Options desacopladas do SDK OpenAPI, ACLs, Composition Root em `src/app/` e composição da Demo por slots.
