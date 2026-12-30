# ADR-014: TanStack Query Integrado ao oRPC no Frontend

- **Status:** Aceito
- **Data:** 2026-12-29

## Contexto
O frontend (`apps/web`) usa **TanStack Start**, consome a API via **oRPC** e possui interações que precisam de resposta imediata na interface (como marcar tarefas como concluídas e reordenar listas/tarefas por **drag-and-drop** na v1), além de cache consistente entre rotas e SSR.

## Decisão
Adotar **TanStack Query** (`@tanstack/react-query`) integrado ao **oRPC** via `@orpc/tanstack-query` como camada de gestão de estado assíncrono (server state) no frontend.

## Consequências

### Positivas
- Integração nativa com oRPC (`orpc.<feature>.<procedure>.queryOptions(...)` e `mutationOptions(...)`), eliminando query keys manuais e mantendo tipagem ponta a ponta.
- Suporte direto a **SSR + hidratação** nos loaders do TanStack Start (`queryClient.ensureQueryData`).
- Facilita **optimistic updates** (atualizações otimistas com rollback automático em caso de erro), essencial para que o toggle de tarefas e o drag-and-drop pareçam instantâneos ao usuário.

### Trade-offs e Pontos de Atenção
- Exige cuidado na criação do `QueryClient` por requisição no SSR (para evitar vazamento de cache entre usuários diferentes no servidor) e desenho limpo de invalidação/rollback em mutations otimistas.

## Valor Didático (Curso)
Ensina separação entre estado de servidor (*server state*) e estado local de UI, pré-carregamento em SSR com hidratação e *optimistic updates* reais aplicados a drag-and-drop e checklists.
