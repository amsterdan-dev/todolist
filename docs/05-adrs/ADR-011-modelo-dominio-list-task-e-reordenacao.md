# ADR-011: Modelo de Domínio de List/Task e Reordenação (Drag-and-Drop na v1)

- **Status:** Aceito
- **Data:** 2026-12-29

## Contexto
Precisávamos fechar a modelagem conceitual e lógica das entidades centrais (`List` e `Task`), definindo estratégia de identificadores, atributos, regras de negócio, exclusão e o conjunto exato de casos de uso da v1 — equilibrando simplicidade, utilidade real em produção e valor didático para o curso.

## Decisão
Adotar o modelo de domínio detalhado em [`02-dominio-e-dados.md`](../02-dominio-e-dados.md), destacando as seguintes escolhas:

1. **Separação `UniqueId` (`UUIDv7`) vs. `UserId` (`text`):** `UUIDv7` (coluna `uuid`) aplica-se a `List.id`, `Task.id` e `Task.listId`. Como o Better Auth gera `user.id` como string alfanumérica (`text`), `user.id` e `lists.user_id` permanecem como `text` validados no domínio por `UserId` (string opaca não-vazia).
2. **Entidade `List` enxuta com cor e ilustração SVG fechadas:** `id`, `userId`, `title` (1–80 chars), `color` (enum fechado com 6 cores, padrão `slate`), **`illustration`** (enum fechado de **15 ilustrações 2D SVG autorais**, padrão `sunburst` — [ADR-028](./ADR-028-direcao-visual-home-demo-ilustracoes-svg.md)), `position` (`CHECK (position >= 0)`), `createdAt`, `updatedAt`, com `List.create()` + `List.reconstitute()` e projeção `ListSummary`.
3. **Entidade `Task` rica em comportamento, mas simples:** `id`, `listId`, `title` (1–160 chars), `description` (opcional até 1.000 chars), `status` (`pending | completed`) pareado com `completedAt` (com `complete()`/`reopen()` idempotentes), `priority` (`low | medium | high`), **`dueDate` como data civil pura (`YYYY-MM-DD`, coluna `date`)** para evitar bug de fuso UTC-3, `position`, `createdAt`, `updatedAt`, com `Task.create()` + `Task.reconstitute()`.
4. **Ownership anti-enumeração (`404` único) e exclusão em cascata (`ON DELETE CASCADE`):** consultas sempre escopadas por `userId` retornam sempre `404` (`LIST_NOT_FOUND` / `TASK_NOT_FOUND`) sem oráculo IDOR `403`; violação de FK (`23503`) na criação de tarefa mapeia para `ListNotFoundError`.
5. **Onboarding sem lista automática:** novos usuários iniciam sem listas e interagem com um *empty state* claro na interface.
6. **Drag-and-Drop incluído na v1 com advisory lock transacional:** reordenação de listas (`ReorderListsUseCase`, máx. 200) e tarefas (`ReorderTasksUseCase`, máx. 500) dentro de transação usando **`pg_advisory_xact_lock`** (`hashtextextended('lists:' || <userId>, 0)` e `'tasks:' || <listId>`), evitando conflito com o `FOR KEY SHARE` do Better Auth na tabela `"user"`, validando bijeção exata dos IDs e atualizando em lote único (`UPDATE ... FROM (VALUES ...)`). Na UI, drag fica bloqueado quando há filtros ativos.

## Consequências

### Positivas
- Entidades têm comportamentos e invariantes reais (`task.complete()`, `task.reopen()`, validações de título/cor/reordenação), tornando a camada `domain/` da Clean Architecture genuinamente útil e didática.
- O campo `position` + `ReorderListsUseCase` e `ReorderTasksUseCase` aproveitam o potencial de **Motion (`motion.dev`)** no frontend já na v1 e ensinam transações atômicas no PostgreSQL.
- `ON DELETE CASCADE` e ausência de lista automática no signup mantêm o banco e a integração com Better Auth simples e previsíveis.

### Trade-offs e Pontos de Atenção
- Reordenação via lista completa de IDs (`orderedIds`) funciona muito bem para volumes típicos de um TodoList pessoal (dezenas a centenas de itens por lista), mas exige validação estrita (sem duplicatas e com verificação de propriedade) e atualização em transação para evitar condições de corrida.
- No frontend, o drag-and-drop precisará incluir controles acessíveis por teclado (além do ponteiro/touch) para manter a qualidade de acessibilidade do projeto.
- Mover tarefas entre listas diferentes fica fora da v1 para evitar complexidade extra nos casos de uso e na UI inicial.

## Valor Didático (Curso)
Ensina modelagem de entidades com invariantes (não apenas "sacos de getters/setters"), uso de UUIDv7, enums fechados, exclusão em cascata no PostgreSQL, transações atômicas para reordenação e integração de drag-and-drop fluido com Motion.
