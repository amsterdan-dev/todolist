# ADR-027: Design e Padrões de Código do Frontend (100% Funcional, Composição e Convenções `apps/web`)

- **Status:** Aceito
- **Data:** 2026-12-30

## Contexto
Com a arquitetura feature-based do frontend, a regra **shadcn-first sobre Base UI (`@base-ui/react`)** e os limites objetivos do `vp lint` (`≤ 150` linhas/arquivo, `≤ 80` linhas/função `.tsx`, `≤ 40` linhas/função `.ts` — inclusive em `shared/components/ui/`) já definidos ([ADR-009](./ADR-009-arquitetura-clean-arch-feature-based.md), [ADR-017](./ADR-017-ui-v1-tailwind-tema-motion-reorder-e-openapi-dev.md), [ADR-019](./ADR-019-guardiao-arquitetura-e-object-calisthenics-backend.md)), precisamos padronizar o estilo de código em `apps/web` em paridade com o [ADR-026](./ADR-026-design-e-padroes-codigo-backend.md) do backend.

## Decisão

### 1. Componentes 100% Funcionais e Composição Limpa
- **Zero class components e zero `React.FC`:** usar sempre declarações de função com **named exports** (`export function TaskItem({ ... }: TaskItemProps)`), mantendo `default export` apenas onde o TanStack Router exigir.
- **Props explícitas e composição:** declarar `type <ComponentName>Props` no próprio arquivo; preferir `children` e **slots/props** (`<AppShell sidebar={...} content={...} />`) em vez de múltiplas flags booleanas de layout.
- **Sem `useEffect` para derivar estado:** calcular valores derivados diretamente no render (ou `useMemo` quando realmente necessário); usar `useEffect` apenas para sincronização com APIs externas do DOM/browser.

### 2. Separação de Responsabilidades (Para Cumprir `≤ 150` / `≤ 80` / `≤ 40` Sem Atrito)
- **`routes/` (finos):** apenas `beforeLoad` (auth guard), `loader` (`queryClient.ensureQueryData`), validação de `searchParams` com Zod v4 e composição de features via `index.ts`.
- **`features/<feature>/hooks/`:** isola oRPC + TanStack Query (*optimistic updates*, rollback, invalidação e toasts de erro), mantendo os componentes `.tsx` quase puramente declarativos.
- **`features/<feature>/components/`:** 1 componente principal por arquivo; ao se aproximar de ~60–70 linhas, extrair subcomponente nomeado em arquivo próprio (nunca funções `renderX()` extensas dentro do mesmo componente).

### 3. Hierarquia Clara de Estado (Sem Biblioteca de Estado Global na v1)
- **Server state / Demo state (listas, tarefas, sessão, provedores OAuth):** `features/lists` e `features/tasks` consomem a abstração **`WorkspaceDataSource`** em `shared/lib/` — no app autenticado (`/lists`), o provider usa **TanStack Query** (`@orpc/tanstack-query` + Better Auth); na demo da Home (`/`), `features/demo` fornece o provider em **`localStorage`** (validado com Zod v4, TTL 7 dias e limites de 5 listas / 20 tarefas por lista — [ADR-028](./ADR-028-direcao-visual-home-demo-ilustracoes-svg.md)).
- **Estado de navegação e filtros (lista ativa, `status`, `priority`, aba `sign-in`/`sign-up`, `?error=`):** **URL / Search Params** do TanStack Router (ou estado contido no mini-app da Demo).
- **Estado efêmero de UI (modal aberto, input, hover/transição de capa SVG, ordem temporária no drag):** **`useState`** local no menor componente possível.
- **Zero Redux / Zustand / Jotai na v1:** evita complexidade e duplicação de estado desnecessárias.

### 4. Regras de `shadcn/ui` (Base UI), Tailwind CSS v4, Ilustrações SVG, Motion e Erros
- **Tokens semânticos e identidade colorida (*CSS Awards*, zero cara de IA):** paleta vibrante definida por tokens semânticos (`bg-background`, `text-foreground`, tokens de marca e propriedades semânticas de tarefa) + `cn()` + `cva` — **nunca** cores soltas que quebrem contraste AA ou modo escuro, e **zero** imagens fotorrealistas/AI-generated.
- **Primitivos `shared/components/ui/` e `shared/illustrations/` dentro de `≤ 150` linhas:** componentes simples ficam em `ui/<comp>.tsx`; compostos maiores (`dialog`, `sheet`, `select`, `dropdown-menu`, `toast`) viram pastas `ui/<comp>/` com `index.ts`; cada uma das **15 ilustrações 2D SVG animadas** vive em arquivo próprio `shared/illustrations/<name>.tsx` (`≤ 150` linhas). Não instalar `sidebar.tsx` gigante.
- **Base UI + Motion + TanStack Redact:** overlays usam transições CSS do Base UI (`data-[starting-style]`/`data-[ending-style]`); listas/tarefas usam Motion (`Reorder` + `<MotionConfig reducedMotion="user">`); links-botão sempre via `<Link className={buttonVariants(...)}>`; evitar ref callbacks inline que escrevam em stores síncronos (`useSyncExternalStore`) para compatibilidade limpa com `@tanstack/redact`.
- **Formulários e erros pt-BR:** `<Field>` + Zod v4 (sem lib extra de formulário), erros de campo inline e erros de ação via **`@base-ui/react/toast`**, sempre traduzidos por `shared/lib/error-messages.ts` (`Record<ApiErrorCode, string>` — nunca exibir `error.message` técnico ao usuário).

### 5. Nomenclatura de Arquivos e Barrel Files (`apps/web`)
- **Arquivos em `kebab-case` 100% em inglês** (alinhado ao backend e ao `docs/glossary.md`): `task-item.tsx`, `use-reorder-tasks.ts`, `task-item.spec.tsx`, com componentes exportados em `PascalCase`.
- **Barrel files (`index.ts`) restritos:** permitidos **apenas** na superfície pública de cada feature (`features/<feature>/index.ts`) e nos primitivos compostos (`shared/components/ui/<comp>/index.ts`) — proibidos em subpastas internas ou `shared/lib/`.

## Consequências

### Positivas
- Torna os limites `150` / `80` / `40` linhas do `vp lint` naturais de seguir sem truques artificiais.
- Garante consistência visual e estrutural entre todos os arquivos criados por humanos e agentes de IA.
- Elimina armadilhas clássicas de React (`useEffect` para derivar estado, estado duplicado no cliente, cores hardcoded quebrando dark mode).

### Trade-offs e Pontos de Atenção
- Modularizar primitivos compostos do `shadcn/ui` em `ui/<comp>/` exige um passo rápido de organização ao rodar `./dev ui:add <comp>` em componentes maiores, mas preserva 100% da legibilidade e do limite de 150 linhas.

## Valor Didático (Curso)
Ensina engenharia de frontend moderna de nível Pleno → Sênior: separação real entre *server state*, *URL state* e *local UI state*, composição declarativa em React, tokens semânticos de design system e prevenção de anti-patterns comuns.
