# ADR-016: Estrutura do Monorepo, Topologia Docker em Dev/Prod e Dev Containers (VS Code & Zed)

- **Status:** Aceito
- **Data:** 2026-12-29

## Contexto
Como o projeto segue a regra inviolável **Docker-first** ([ADR-005](./ADR-005-docker-first-dev-e-prod.md)) — sem Node.js, pnpm ou Vite+ instalados na máquina host —, precisamos definir:
1. Quais pacotes existirão no monorepo sem fragmentação artificial.
2. Como os containers se organizam em desenvolvimento e produção.
3. Como executar comandos do dia a dia apenas com Docker e Git (sem exigir `make` ou scripts extras no SO).
4. Como garantir **autocomplete, TypeScript LSP e lint/formatação (Vite+/Oxc)** em editores como **VS Code** e **Zed** quando não há Node nem `node_modules` na máquina host.

## Decisão

### 1. Pacotes Finais do Monorepo
- `apps/web` — Frontend (TanStack Start, TanStack Redact, TanStack Query, shadcn/ui, Motion).
- `apps/api` — Backend (Fastify, Better Auth, oRPC, Drizzle ORM, Clean Architecture).
- `packages/contracts` — Contratos compartilhados oRPC (`@orpc/contract` + Zod).
- `packages/tsconfig` — Presets compartilhados de configuração TypeScript (`base`, `node`, `react`).

*(Drizzle permanece em `apps/api` e shadcn/ui em `apps/web`, pois possuem consumidor único na v1.)*

### 2. Topologia Docker em Desenvolvimento (`compose.yaml` + `compose.test.yaml`)
- **Serviço init `deps`:** compara o hash do `pnpm-lock.yaml` e executa `pnpm install --frozen-lockfile` uma única vez antes de `api` (`tsx watch`) e `web` subirem (`condition: service_completed_successfully`).
- **Serviços separados espelhando a produção:** `postgres`, `api` e `web`, com *healthchecks* e logs independentes (`API_INTERNAL_URL=http://api:3001`).
- **Banco de testes separado (`compose.test.yaml`):** `postgres-test` em `tmpfs` isolado fora do `compose.yaml` principal para não quebrar o parser de `dockerComposeFile` do **Zed**.
- **Serviço `cli` sob demanda (`profiles: ["tools"]`):** compartilha os mesmos volumes do monorepo para comandos utilitários (`pnpm add`, `vp check`, `vp test`, `arch`, `drizzle-kit`, `db:seed`, `turbo`).
- **Volumes `pnpm` sem `EXDEV`/`EACCES`:** unificar `PNPM_STORE_DIR` no volume de `node_modules` e pré-criar mount points com `chown` para usuário não-root (UID/GID mapeado) no `docker/dev.Dockerfile`.
- **Interface de linha de comando (sem `make`):**
  - **Base canônica:** `docker compose` puro (compatível com Docker Engine, Colima e Rancher/Podman Desktop).
  - **Scripts raiz unificados (`package.json`):** atalhos intuitivos que eliminam `--filter` no dia a dia dentro do Dev Container (`pnpm check`, `pnpm check:fix`, `pnpm arch`, `pnpm test`, `pnpm test:int`, `pnpm verify` pré-PR, `pnpm db:generate`, `pnpm db:migrate`, `pnpm db:seed`, `pnpm ui:add <comp>`).
  - **Wrapper opcional zero-dependência (`./dev` POSIX `sh` + `dev.ps1` PowerShell):** ~40 linhas usando apenas o shell nativo do SO (Linux/macOS/Git Bash e PowerShell no Windows). Expõe o mesmo vocabulário (`./dev up`, `./dev check`, `./dev test:int`, `./dev verify`, `./dev db:migrate`, `./dev ui:add button`, `./dev prod`, `./dev help`), autodetecta se está no host (encaminhando para `docker compose`) ou dentro do container (`/.dockerenv`, executando `pnpm` direto) e imprime o comando real executado para preservar o valor didático no curso.

### 3. Autocomplete e LSP Sem Node no Host: Dev Containers (`.devcontainer/`)
- Incluir `.devcontainer/devcontainer.json` + `.devcontainer/compose.devcontainer.yaml` (serviço `workspace` com `sleep infinity` conectado à mesma rede e volumes, sem `tmpfs`).
- **Zed** (open source, suporte nativo a Dev Containers) como IDE OSS recomendada e **VS Code** como fallback gratuito (`customizations.vscode` + `customizations.zed`).

### 4. Fronteira Turborepo × Vite+
- **Turborepo (`turbo.json`):** orquestra `//#check` (na raiz, pois `vp lint` em monorepo ignora configs aninhados; sem instalar `oxlint-tsgolint` separado), `build`, `test` e `arch`.
- **`apps/web/vite.config.ts` autocontido:** não importa `vite.config.ts` da raiz para não quebrar `turbo prune --docker`.

### 5. Docker de Produção (Railway — Node 24 LTS `>= 24.16`)
- Todas as imagens (dev e prod) pinam **`node:24-slim` (`>= 24.16` LTS)**, trazendo `crypto.randomUUIDv7()` nativo.
- Dois arquivos multi-stage: `docker/api.Dockerfile` (compilação via **`tsdown`** ou `vp pack` emitindo entrypoints explícitos `dist/main/server.js` e `dist/db/migrate.js`, `pino` externo, `@todolist/contracts` empacotado, `./migrations` ancorado em `WORKDIR /app`, sem `drizzle-kit` nem `pnpm` no runtime) e `docker/web.Dockerfile` (TanStack Start + **`nitro/vite` v3**, copiando apenas `.output/` standalone sem `node_modules`, sem variáveis `VITE_*` dependentes de ambiente). Ambos rodam como usuário não-root (`node`) e PID 1 em `host: '::'`.

## Consequências

### Positivas
- Fidelidade máxima entre desenvolvimento local e produção na Railway (rede interna, proxy same-origin e healthchecks validados desde o dia 1).
- Desenvolvedores sem Node/npm instalados no host obtêm experiência completa de IDE (autocomplete, Go to Definition, tipos do `packages/contracts`, lint e formatação) tanto no VS Code quanto no Zed.
- Zero dependências ocultas no SO (nem `make` é exigido).

### Trade-offs e Pontos de Atenção
- Em `compose.yaml`, cada novo pacote com dependências próprias exige mapear seu volume nomeado de `node_modules` (usaremos YAML anchors para evitar repetição).
- No **Zed**, alterações feitas em `devcontainer.json` ou `compose.yaml` exigem derrubar os containers manualmente (`docker compose down`) antes de reabrir o projeto no container.

## Valor Didático (Curso)
Ensina como construir um ambiente Docker-first realmente confortável para o dia a dia (sem sacrificar LSP/autocomplete da IDE), além de boas práticas de monorepo com `turbo prune --docker` e Dev Containers multi-editor.
