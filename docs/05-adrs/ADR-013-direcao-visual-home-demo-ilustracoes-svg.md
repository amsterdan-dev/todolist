# ADR-013: Direção Visual (*CSS Awards*), Home em 3 Partes com Demo (`localStorage`) e 15 Ilustrações 2D SVG

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Queremos que a aplicação fuja completamente do visual genérico de "site feito por IA" (estética padronizada com fotos/PNGs realistas ou gradientes clichês) e entregue uma experiência vibrante, colorida e autoral inspirada em sites premiados (*CSS Design Awards / Awwwards*), permitindo ainda que qualquer visitante teste todas as funções do app diretamente na Home antes de criar conta — tudo respeitando **Clean Architecture e zero cross-feature imports**.

## Decisão
1. **Home Pública (`/`) em 3 Seções (Composição por Slots):**
   - `features/home/ui/home-page.tsx` é puramente apresentacional e recebe `enterLinkSlot` e `demoSlot` injetados pela rota `routes/index.tsx`:
     - **Header + Hero:** logo autoral + botão estritamente rotulado **"Entrar"** (nunca "Login") apontando para `/lists` (se não autenticado, redireciona para `/sign-in`) + apresentação colorida e animada com ilustrações 2D SVG.
     - **Demonstração Interativa Completa já na v1 (Mini-App):** logo abaixo do Hero, composta em **`src/app/demo/`** (zero cross-feature imports em `src/features/**` e zero TanStack Router em features!). **`ComposedDemoApp`** envolve `<ClientOnly>`, um `QueryClient` isolado, `ListRepositoryProvider` (`demoListRepository`) e `TaskRepositoryProvider` (`demoTaskRepository`) apoiados em **`DemoWorkspaceStore`** (engine funcional sobre `DemoStoragePort` + `Clock` + `IdGenerator` com `BrowserStorageAdapter` usando `localStorage` em `try/catch` + fallback em memória para Safari privado/`QuotaExceededError`, validação Zod v4 com `z.uuid()`, **TTL de 7 dias**, limites **5 listas / 20 tarefas** via `DemoPolicy`/`DemoLimitErrorCode` com CTA para criar conta gratuita, cascade delete e contadores `ListSummary`), injetando `ListsWorkspace`, `TasksWorkspace` (com `headerSlot={<ListDetailHeader />}`) e `CoverTransitionOverlay` nos slots de `DemoAppFrame`.
     - **Footer:** rodapé editorial alinhado à identidade visual do produto.
2. **Rotas da Aplicação e Autenticação com `Tabs`:**
   - `/` (Home + Demo), `/sign-in` e `/sign-up` (página ilustrada e animada `AuthPage` com **`Tabs`** Base UI recebendo `activeTab`, `onTabChange` e `onAuthSuccess` das rotas, integrando `AuthGateway` para e-mail/senha + Google/GitHub e trocando `idToken` por Session Cookie `HttpOnly` em `POST /api/auth/session`), `/lists` (tela principal autenticada) e `/lists/$listId` (tarefas da lista com `headerSlot={<ListDetailHeader />}`).
3. **Direção de Arte *CSS Awards* — Zero Cara de IA:**
   - Paleta vibrante com alto contraste AA (claro e escuro), tipografia expressiva open source (Fontsource) e animações fluidas com **Motion core MIT** (`<LazyMotion features={domMax}>` **sem `strict`**, garantindo compatibilidade com `<Reorder.Group>`/`<Reorder.Item>`, + `no-restricted-imports` para `motion/react-m`) sob `<MotionConfig reducedMotion="user">`.
   - Proibidas fotos de banco ou ilustrações fotorrealistas/AI-generated; todas as artes são **SVGs 2D autorais, coloridos e estilizados**.
4. **15 Ilustrações 2D SVG por Lista já na v1 + Hover + Transição Expansiva (`CoverTransitionOverlay`):**
   - Toda `TodoList` possui `Illustration` tipada em `src/shared/kernel/appearance.ts` (`IllustrationKey` + `PaletteColor`: **15 opções já na v1** — `sunburst`, `botanical`, `wave`, `mountain`, `rocket`, `books`, `coffee`, `music`, `palette`, `compass`, `lightning`, `garden`, `city`, `paper-plane`, `stars`).
   - Cada ilustração vive em arquivo próprio em `apps/web/src/shared/illustrations/<name>.tsx` (**isento de `max-lines` e `max-lines-per-function`** para preservar riqueza artística de vetores `<path>` sem minificação ilegível), anima seus elementos internos no `hover` e **expande cobrindo a tela inteira** durante a transição ao abrir uma lista via **`src/shared/components/layout/cover-transition-overlay.tsx`** (tipado exclusivamente por `IllustrationKey` e `PaletteColor` de `shared/kernel/`):
     - Em tela cheia (`/lists` → `/lists/$listId`), renderiza via **`createPortal(..., document.body)`** para evitar quebra de `position: fixed` sob ancestrais com `transform` do Motion, disparando `preload`/`navigate` em paralelo e respeitando `reducedMotion`.
     - No `DemoAppFrame`, separa o container externo **`relative overflow-hidden`** (onde o overlay `absolute inset-0` expande) do container interno rolável (`overflow-y-auto h-full`), impedindo que a transição invada a Home ou se desloque com o scroll.
5. **Tarefas Escaneáveis Sem Cor/Imagem de Card + `dueDate` Timezone-Safe Determinístico + `Motion Reorder` Acessível:**
   - Tarefas não têm cor de card nem imagem própria, mas exibem pílulas semânticas AA com ícones para `status`, `priority` (`low`/`medium`/`high`), indicador de descrição e `dueDate` civil com **protocolo SSR determinístico (zero Hydration Mismatch)**:
     - `__root.tsx` lê os cookies `tz` (validado contra `Intl.supportedValuesOf('timeZone')`) e `theme` (validado contra allowlist fechada `'light' | 'dark' | 'system'`) via `getRuntimeConfigServerFn` (`src/shared/server/runtime-config.ts`), mantendo `<ScriptOnce>` 100% estático (sem interpolar strings de cookie no JS) sob nonce CSP e `dangerouslySetInnerHTML` proibido no lint.
     - Na 1ª visita sem cookie `tz`, `classifyTaskDueDate(dueDate, null)` retorna `'neutral'` tanto no SSR quanto na primeira passagem de hidratação (renderizando apenas `dd/MM` sem badge relativo), enquanto um `useEffect` grava o cookie `tz` habilitando o badge pós-mount e em todas as visitas seguintes já no SSR.
   - Drag-and-drop com `Motion Reorder` usa cards de **altura fixa**, drag handle dedicado (`useDragControls`, `dragListener={false}`, `touch-action: none`), bloqueio com aviso + *"Limpar filtros"* quando filtros estiverem ativos, persistência apenas em `onDragEnd` quando a ordem muda (com rollback + `invalidateQueries` em caso de `400 INVALID_*_REORDER` por edição concorrente em duas abas), e controles de teclado (*Mover para cima/baixo*) + anúncios `aria-live="polite"`.

## Consequências

### Positivas
- Identidade visual memorável de nível portfólio, vetorial leve e 100% open source.
- Composição da Demo em `src/app/demo/` sobre `ListRepository`/`TaskRepository` garante zero cross-feature imports e prova Clean Architecture funcionando na prática.
- `<LazyMotion features={domMax}>` sem `strict` + `createPortal` em `CoverTransitionOverlay` + protocolo determinístico de cookie `tz` eliminam bugs sutis de runtime e hidratação.

### Trade-offs e Pontos de Atenção
- Criar 15 ilustrações SVG 2D autorais animadas na v1 exige dedicação artesanal na Subetapa 4.2 — por isso `shared/illustrations/**` fica isento de `max-lines` e `max-lines-per-function` (e excluído do StrykerJS, mantendo `CoverTransitionOverlay` dentro do Tier 3 de mutação).

## Valor Didático (Curso)
Ensina design engineering de alto nível aliado à Clean Architecture: composição por slots sem cross-feature imports, `createPortal` contra armadilhas de `transform`/`fixed`, protocolo SSR timezone-safe determinístico, animações SVG com Motion `LazyMotion` e acessibilidade de drag-and-drop (validada com `vitest-axe`).
