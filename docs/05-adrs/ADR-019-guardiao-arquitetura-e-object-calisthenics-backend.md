# ADR-019: Guardião Automático da Clean Architecture e Object Calisthenics no Backend

- **Status:** Aceito
- **Data:** 2026-12-29

## Contexto
Documentar a Clean Architecture em markdown não impede que, com o tempo, um desenvolvedor apressado ou um agente de IA importe Drizzle, Zod ou Fastify dentro de `domain/` ou `app/`, crie dependências circulares ou acumule funções longas com condicionais aninhadas. Ao mesmo tempo, aplicar regras rígidas de tamanho de função no frontend React/JSX atrapalha a legibilidade de componentes UI.

## Decisão

### 1. Guardião Arquitetural Automatizado (`dependency-cruiser`)
Configurar `dependency-cruiser` **por workspace** (cada app com seu próprio `tsconfig.json`, executado no dev via Docker e obrigatório no CI):
- **Backend (`apps/api` — Composition Root em `src/main/`):**
  - `domain-is-pure`, `shared-domain-is-pure` e `domain-no-external-deps`: `features/<feature>/domain/` e `shared/domain/` só importam do próprio `domain/`, `shared/domain/` e módulos core do Node (ex.: `node:crypto` com `crypto.randomUUIDv7()` nativo do **Node 24.16+ LTS**).
  - `app-depends-on-domain-only`, `shared-app-depends-on-domain-only` e `app-no-external-deps`: `features/<feature>/app/` e `shared/app/` só importam de `domain/`, `app/` e `shared/(domain|app)/`.
  - `no-http-to-repositories`: `infra/http/` nunca importa `infra/repositories/` diretamente.
  - `no-cross-feature-imports`: features não importam arquivos de outras features; composição global (e `apps/api/src/main/seed.ts`) vive em `apps/api/src/main/`, e `DrizzleListOwnershipChecker` fica em `features/tasks/infra/repositories/` lendo `lists` via `shared/infra/db/schema`.
  - `shared-is-feature-agnostic`: `shared/` nunca importa nada de `features/` nem de `main/`.
  - `no-test-code-in-production` e `no-circular`.
- **Frontend (`apps/web`):**
  - `no-cross-feature-imports`: features não importam código interno de outra feature (composição via slots/props em `routes/`; contadores invalidados via `orpc.lists.list.queryKey()` em `shared/lib/orpc.ts`).
  - `routes-only-import-feature-public-api`: `routes/` importa apenas via `features/<feature>/index.ts`.
  - `shared-is-feature-agnostic`, `no-radix-ui` (bloqueia `@radix-ui/*` **e** o pacote unificado `radix-ui`), `no-test-code-in-production` e `no-circular`.

### 2. Regras Firmes no `vp lint` (Executadas na Raiz via `//#check`)
Habilitar na raiz via Vite+/Oxlint (`--type-aware --deny-warnings`, sem instalar `oxlint-tsgolint` separado):
- `typescript/no-explicit-any: error`, `typescript/no-floating-promises: error`, `typescript/consistent-type-imports: error`, `eslint/no-console: error`, `eslint/eqeqeq: error` e `eslint/curly: error`.

### 3. Object Calisthenics Calibrado no Backend (`apps/api`) e Limites de Componentização no Frontend (`apps/web`)
- **No backend (`apps/api`):**
  - **Núcleo (`domain/` e `app/`):** rigor total das 9 regras (`max-depth: 1`, `no-else-return` sem `else if`, `id-length >= 2` com `checkGeneric: false` e `exceptions: ['_', 'z']`, `max-lines-per-function: 15`, `max-lines: 100`, `max-params: 3`, `max-classes-per-file: 1`).
  - **Borda (`infra/` e `main/`):** override pragmático mantendo `max-depth: 1`, `no-else-return`, `max-params: 3` e `max-classes-per-file: 1`, com teto de **`max-lines-per-function: 30`** e **`max-lines: 150`** para acomodar Drizzle, Better Auth, mappers da `Task` e handlers oRPC com legibilidade.
  - *Exceções de tamanho:* `*.spec.ts`, `*.int-spec.ts`, `*.contract.ts`, `*.fake.ts`, `*.builder.ts`, `seed.ts`, schemas Drizzle e migrations.
- **No frontend (`apps/web`):** `max-lines: 150`, `max-lines-per-function: 80` (`.tsx`) e `40` (`.ts`), `max-depth: 2`, `max-params: 4` — **válido inclusive para `shared/components/ui/**`** (sem instalar `sidebar.tsx`, modularizando primitivos compostos maiores em `ui/<comp>/index.ts`; exceções apenas para testes e `routeTree.gen.ts`).

## Consequências

### Positivas
- A Clean Architecture passa a ser garantida matematicamente no CI — zero erosão silenciosa por humanos ou agentes.
- O backend ganha métodos curtos, coesos, sem `else` desnecessário e fáceis de ler e testar.
- O frontend não sofre fricção artificial com limites pensados para orientação a objetos.

### Trade-offs e Pontos de Atenção
- Em alguns adapters HTTP ou queries Drizzle mais verbosas no backend, extrair helpers nomeados será necessário para respeitar os limites (o que geralmente melhora a clareza, mas exige atenção em reviews).

## Valor Didático (Curso)
Ensina duas práticas de nível sênior raramente vistas em cursos comuns: **testes automatizados de arquitetura (`dependency-cruiser`)** e **Object Calisthenics aplicado de forma inteligente onde traz valor (backend), sem dogmatismo no frontend**.
