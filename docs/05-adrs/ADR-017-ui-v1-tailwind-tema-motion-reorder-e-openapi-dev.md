# ADR-017: Interface da v1 (Tailwind v4, Tema, Motion Reorder) e OpenAPI em Dev

- **Status:** Aceito
- **Data:** 2026-12-29

## Contexto
Precisamos definir as escolhas concretas de interface da v1 — estilização base do shadcn/ui, suporte a temas, escopo de telas, implementação do drag-and-drop aprovado na v1 ([ADR-011](./ADR-011-modelo-dominio-list-task-e-reordenacao.md)) — além de decidir se aproveitamos a geração de documentação OpenAPI do **oRPC** em ambiente de desenvolvimento.

## Decisão

### 1. Estilização, Base UI, Shadcn-First e Componentização Máxima (`apps/web`)
- Utilizar **Tailwind CSS v4** e **shadcn/ui configurado com Base UI (`@base-ui/react` via `--base base`)** — sem Radix UI — com toast nativo **`@base-ui/react/toast`** e `<Link className={buttonVariants(...)}>` para links estilizados como botão.
- **Regra shadcn-first:** priorizar sempre os componentes prontos do shadcn/ui (`shared/components/ui/`); formulários enxutos com `<Field>` + Zod v4 (sem nova lib de formulários).
- **Regra de componentização máxima (validada pelo `vp lint`):** `max-lines: 150`, `max-lines-per-function: 80` (`.tsx`) e `40` (`.ts`), `max-depth: 2`, `max-params: 4` — **inclusive nos componentes do `shadcn/ui`** (não instalar o megacomponente `sidebar.tsx`, usando `<aside>` enxuto + `Sheet` no mobile, e modularizando primitivos compostos maiores em `shared/components/ui/<componente>/index.ts`; isenção apenas para testes e `routeTree.gen.ts`).
- **Tema híbrido anti-FOUC:** Claro, Escuro e Sistema via cookie lido no SSR + `<ScriptOnce>` + `suppressHydrationWarning` + `@custom-variant dark`.

### 2. Escopo Visual das Telas e Fluxos da v1 (Complementado por [ADR-028](./ADR-028-direcao-visual-home-demo-ilustracoes-svg.md))
- **Home Pública (`/`):** 3 seções — Header (logo + botão **"Entrar"** indo para `/lists` → redireciona para `/sign-in` se deslogado) + Hero colorido/animado, **Mini-App Demo interativo completo** (salvo apenas no `localStorage` com TTL de 7 dias e limites de 5 listas / 20 tarefas por lista, reutilizando os componentes via `WorkspaceDataSource`) e Footer.
- **Autenticação (`/sign-in` e `/sign-up`):** tela colorida, ilustrada e animada com **`Tabs` (Entrar / Criar conta)**, e-mail/senha + botões **Google** e **GitHub** via `auth.getEnabledProviders`.
- **Aplicação Principal (`/lists` e `/lists/$listId`):** direção visual vibrante inspirada em *CSS Awards* (zero cara de IA, sem imagens fotorrealistas), cards de listas com **15 ilustrações 2D SVG autorais** animadas no hover + **transição expansiva em tela cheia** ao abrir `/lists/$listId`, tarefas sem cor/imagem de card mas com **cores semânticas distintas por propriedade** (status, prioridade, vencimento civil `YYYY-MM-DD`, notas), `AlertDialog` com contagem no cascade delete, `queryClient.clear()` no logout, dicionário tipado pt-BR (`shared/lib/error-messages.ts`) e *empty states* ilustrados.

### 3. Drag-and-Drop com Motion Reorder + Acessibilidade
- Implementar o drag-and-drop vertical de listas e tarefas com **`Reorder` nativo do Motion (`motion.dev` core MIT)** e `<MotionConfig reducedMotion="user">`; overlays do Base UI usam transições CSS nativas.
- **Regras obrigatórias de UX:** drag handle dedicado (`useDragControls`, `dragListener={false}`, `touch-action: none` só no handle), **bloqueio de drag e botões de reordenação quando houver filtros ativos** (com aviso + "Limpar filtros"), mutation disparada **apenas no `onDragEnd`** se a ordem mudou, ações por teclado + `aria-live="polite"` e *optimistic updates* via TanStack Query.

### 4. Documentação OpenAPI do oRPC em Desenvolvimento
- Montar o **`OpenAPIHandler`** do oRPC com **Scalar** (core MIT) em `/docs` **exclusivamente quando `APP_ENV === 'development'`** (desabilitado em `staging` e `production`, mesmo com `NODE_ENV=production`).

## Consequências

### Positivas
- Zero biblioteca extra para drag-and-drop 1D na v1, explorando ao máximo o **Motion** já escolhido na stack.
- Acessibilidade preservada mesmo para usuários de teclado ou leitores de tela.
- Produto com acabamento real desde a v1 (responsivo, tema claro/escuro, *empty states*).
- Em desenvolvimento, `/docs` serve como laboratório visual no curso para provar que contratos `@orpc/contract` + Zod geram documentação OpenAPI interativa automaticamente.

### Trade-offs e Pontos de Atenção
- O `Reorder` do Motion atende perfeitamente listas verticais 1D; se no futuro o produto ganhar movimentação de tarefas entre listas diferentes ou modo Kanban 2D, avaliaremos adotar uma biblioteca dedicada (como `@dnd-kit`).
- A rota `/docs` deve permanecer estritamente desativada em produção para não expor documentação interna da API privada.

## Valor Didático (Curso)
Ensina design responsivo acessível com shadcn/ui + Tailwind v4, animações funcionais e drag-and-drop com Motion + optimistic updates, e o ganho real de documentação automática com oRPC Contract-First.
