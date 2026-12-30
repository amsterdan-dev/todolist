# ADR-003: Stack de Frontend — TanStack Start, TanStack Redact, shadcn/ui e Motion

- **Status:** Aceito
- **Data:** 2026-12-29

## Contexto
Precisamos de uma stack de frontend moderna em React e TypeScript que combine roteamento fortemente tipado, renderização eficiente, componentes acessíveis e fáceis de inspecionar, além de microinterações fluidas para uma aplicação de Todo List.

## Decisão
Construir o frontend com:
- **TanStack Start (React) + plugin `nitro/vite` v3:** framework fullstack com roteamento type-safe, SSR e servidor standalone Nitro (`.output/server/index.mjs` sem `node_modules`, `HOST='::'`, `GET /api/health` próprio).
- **TanStack Redact (`@tanstack/redact`):** substituto leve do runtime React no navegador (`preset: 'full'`), protegido por **feature flag `ENABLE_REDACT`** no `apps/web/vite.config.ts` autocontido (fallback de 1 linha para React padrão em caso de regressão com `@base-ui/react`).
- **shadcn/ui (com Base UI — `@base-ui/react`, `--base base`):** biblioteca de componentes acessíveis copiados diretamente para o repositório, usada sob a regra **shadcn-first**, toast nativo `@base-ui/react/toast`, `<Link className={buttonVariants(...)}>` (nunca `<Button render={<Link />} nativeButton={false}>`) e **componentização máxima** ([ADR-017](./ADR-017-ui-v1-tailwind-tema-motion-reorder-e-openapi-dev.md)).
- **Motion (`motion.dev` core MIT — proibido Motion+ pago):** biblioteca declarativa de animações para listas/tarefas/`Reorder` com `<MotionConfig reducedMotion="user">`; overlays do Base UI usam transições CSS nativas.

## Consequências

### Positivas
- Roteamento e dados profundamente tipados com o ecossistema TanStack.
- Bundle cliente significativamente menor graças ao TanStack Redact, com rede de segurança (`ENABLE_REDACT`) caso apareça incompatibilidade.
- Componentes do shadcn/ui vivem no código do projeto, garantindo autonomia de customização e transparência total para o curso.
- Interface polida com animações de lista e feedback visual claro com Motion.

### Trade-offs e Pontos de Atenção
- `@tanstack/redact` e `@base-ui/react` têm edge cases conhecidos em overlays/menus e o Redact pode ficar inativo sob jsdom (falso verde). Na Etapa 4 faremos **validação manual guiada (5 min) em navegador real contra o build de produção Nitro no container dev** (`pnpm --filter @todolist/web build && node .output/server/index.mjs`), revalidando ponta a ponta no `--profile prod` na Etapa 5.

## Valor Didático (Curso)
Apresenta aos alunos arquitetura moderna de frontend React: SSR + hidratação, otimização real de bundle com runtimes alternativos, acessibilidade em componentes reutilizáveis e animações orientadas a UX.
