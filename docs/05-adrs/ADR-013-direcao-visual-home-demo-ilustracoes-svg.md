# ADR-013: Direção Visual (*CSS Awards*), Home em 3 Partes com Demo (`localStorage`) e 15 Ilustrações 2D SVG

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Queremos que a aplicação fuja completamente do visual genérico de "site feito por IA" (estética padronizada com fotos/PNGs realistas ou gradientes clichês) e entregue uma experiência vibrante, colorida e autoral inspirada em sites premiados (*CSS Design Awards / Awwwards*), permitindo ainda que qualquer visitante teste todas as funções do app diretamente na Home antes de criar conta.

## Decisão
1. **Home Pública (`/`) em 3 Seções:**
   - **Header + Hero:** logo autoral + botão estritamente rotulado **"Entrar"** (nunca "Login") apontando para `/lists` (se não autenticado, redireciona para `/sign-in`) + apresentação colorida e animada com ilustrações 2D SVG.
   - **Demonstração Interativa Completa já na v1 (Mini-App):** logo abaixo do Hero, em moldura de largura reduzida (`DemoAppFrame`), rodando exatamente os mesmos componentes de `lists` e `tasks` via **`WorkspaceRepository`** sobre o mesmo **TanStack Query** (em um `QueryClient` isolado dentro de **`<ClientOnly>`**, eliminando Hydration Mismatch no SSR), persistido em **`localStorage`** com validação Zod v4, **TTL de 7 dias** (auto-reset após expirar ou em JSON corrompido) e **limites de uso** (5 listas / 20 tarefas por lista, sinalizados via `DemoLimitError` com CTA para criar conta gratuita).
   - **Footer:** rodapé editorial alinhado à identidade visual do produto.
2. **Rotas da Aplicação e Autenticação com `Tabs`:**
   - `/` (Home + Demo), `/sign-in` e `/sign-up` (página ilustrada e animada com **`Tabs`** Base UI cuja aba ativa deriva diretamente do `pathname` e navega entre rotas via `<Link>`/`navigate`, integrando Firebase Web SDK para e-mail/senha + Google/GitHub e trocando `idToken` por Session Cookie `HttpOnly` em `POST /api/auth/session`), `/lists` (tela principal autenticada) e `/lists/$listId` (tarefas da lista).
3. **Direção de Arte *CSS Awards* — Zero Cara de IA:**
   - Paleta vibrante com alto contraste AA (claro e escuro), tipografia expressiva open source (Fontsource) e animações fluidas com **Motion core MIT** (`<LazyMotion features={domMax} strict>` + `motion/react-m`) sob `<MotionConfig reducedMotion="user">`.
   - Proibidas fotos de banco ou ilustrações fotorrealistas/AI-generated; todas as artes são **SVGs 2D autorais, coloridos e estilizados**.
4. **15 Ilustrações 2D SVG por Lista já na v1 + Hover + Transição Expansiva:**
   - Toda `TodoList` possui `Illustration` (`ListIllustration`: enum fechado de **15 opções já na v1** — `sunburst`, `botanical`, `wave`, `mountain`, `rocket`, `books`, `coffee`, `music`, `palette`, `compass`, `lightning`, `garden`, `city`, `paper-plane`, `stars`).
   - Cada ilustração vive em arquivo próprio em `apps/web/src/shared/illustrations/<name>.tsx` (**isento do teto de 150 linhas** para preservar riqueza artística de vetores `<path>` sem minificação ilegível), anima seus elementos internos no `hover` e **expande cobrindo a tela inteira** durante a transição ao abrir uma lista (disparando `preload`/`navigate` em paralelo para zero latência artificial, respeitando `reducedMotion`, e usando `position: absolute` dentro de container `relative overflow-hidden` no `DemoAppFrame` para nunca invadir a página da Home).
5. **Tarefas Escaneáveis Sem Cor/Imagem de Card + `dueDate` Timezone-Safe + `Motion Reorder` Acessível:**
   - Tarefas não têm cor de card nem imagem própria, mas exibem pílulas semânticas AA com ícones para `status`, `priority` (`low`/`medium`/`high`), `dueDate` civil (`overdue`/`today`/`upcoming` calculado de forma **timezone-safe no SSR** via cookie leve de fuso IANA ou cálculo pós-hidratação, evitando Hydration Mismatch noturno) e indicador de descrição.
   - Drag-and-drop com `Motion Reorder` usa cards de **altura fixa**, drag handle dedicado (`useDragControls`, `dragListener={false}`, `touch-action: none`), bloqueio com aviso + *"Limpar filtros"* quando filtros estiverem ativos, persistência apenas em `onDragEnd` quando a ordem muda (com rollback + `invalidateQueries` em caso de `400 INVALID_*_REORDER` por edição concorrente em duas abas), e controles de teclado (*Mover para cima/baixo*) + anúncios `aria-live="polite"`.

## Consequências

### Positivas
- Identidade visual memorável de nível portfólio, vetorial leve e 100% open source.
- Visitantes experimentam 100% do produto na Home sem sobrecarregar o PostgreSQL/Neon e sem erros de hidratação SSR.
- Drag-and-drop estável no desktop e mobile, acessível por teclado e resiliente a concorrência entre abas.

### Trade-offs e Pontos de Atenção
- Criar 15 ilustrações SVG 2D autorais animadas na v1 exige dedicação artesanal na Etapa 4 — por isso `shared/illustrations/**` fica isento do limite de 150 linhas.

## Valor Didático (Curso)
Ensina design engineering de alto nível: abstração API vs. `localStorage` com TTL sem duplicar hooks, animações SVG com Motion `LazyMotion`, transições expansivas sem bloquear roteamento, cálculo timezone-safe de datas civis em SSR e acessibilidade de drag-and-drop.
