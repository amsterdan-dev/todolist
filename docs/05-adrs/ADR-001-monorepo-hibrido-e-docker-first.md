# ADR-001: Monorepo Híbrido, Docker-First Absoluto, Emulator Local e Dev Container Único

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
O projeto combina um backend em **Go 1.27 (`go-chi/chi/v5` + `Huma v2`)** com um frontend em **TypeScript (`Node 26 LTS` + TanStack Start)** e autenticação via **Firebase Auth**. Uma regra inviolável do projeto é que qualquer desenvolvedor ou aluno consiga clonar e executar 100% da aplicação (desenvolvimento, autenticação offline, testes com `-race`, testes de mutação, fuzzing, lint, geração `sqlc`, migrations, geração OpenAPI e build de produção) **sem instalar Go, Node.js, pnpm, Vite+, Gremlins, Stryker, Firebase CLI ou PostgreSQL na máquina host**, mantendo suporte pleno a autocomplete/LSP no **Zed** e no **VS Code**.

## Decisão
1. **Monorepo híbrido enxuto (sem orquestrador JS multi-pacote):**
   - `go.work` na raiz (`go 1.27` + `use ./apps/api`) para que o **`gopls`** no Zed e no VS Code reconheça o módulo Go imediatamente ao abrir `/workspace` (em builds de produção, testes e `gremlins`, usar **`GOWORK=off`**).
   - `apps/api/` — módulo Go 1.27 (`go.mod`, `sqlc.yaml`, `.golangci.yaml`, `.gremlins.yaml`, `.air.toml`, `scripts/`).
   - `apps/web/` — aplicação TanStack Start (`Node 26 LTS` + `pnpm` v10+ com `onlyBuiltDependencies` explícito + `Vite+` pinado no `package.json`, executado via `pnpm exec vp`, mais `stryker.config.mjs`, `vitest.stryker.config.ts` e `scripts/`).
   - `firebase.json` na raiz — configura o **Firebase Auth Emulator** com `"host": "0.0.0.0"`, `"port": 9099` e `"ui": { "enabled": false }` (evita bind apenas em `127.0.0.1` com `ECONNREFUSED` entre containers e evita colisão da Emulator UI na porta `4000` de `web-prod`).
   - `contracts/openapi.json` — contrato OpenAPI 3.1 exportado sob demanda pela API Go e consumido pelo frontend.
2. **Docker-First absoluto (Dev, Test e Prod):**
   - **`docker/dev.Dockerfile` multi-target único** (`node-base`, `go-base`, `web-dev`, `api-dev`, `firebase-emulator`, `workspace`):
     - Base Go de dev/build/CI em **`golang:1.27-trixie`** (ou `golang:1.27-bookworm`, Debian glibc + `gcc`), pois `alpine`/musl quebra **`go test -race ./...`** (ThreadSanitizer exige glibc) e garante compatibilidade de libc com `node:26-slim`.
     - No `go-base`/`workspace`, instalar **`go-gremlins/gremlins`** com versão pinada (**`ARG GREMLINS_VERSION=v0.10.0`**, Apache-2.0, jamais `@latest`) em `/usr/local/bin/gremlins` (acessível por `USER dev`, **nunca** presente em `docker/api.Dockerfile`).
     - No `node-base` (`node:26-slim`, sem Chromium para manter a imagem enxuta sob `jsdom`), **renomear** o usuário `node` (que já ocupa UID/GID `1000`) para `dev` (`usermod -l dev -d /home/dev -m node && groupmod -n dev node`) — evitando falha de `useradd -u 1000` — e pré-criar com `mkdir -p` + `chown -R 1000:1000` todos os pontos de montagem de volume (`/go/pkg/mod`, `/home/dev/.cache/go-build`, `/pnpm-store`, `/workspace/apps/web/node_modules`) antes de `USER dev`.
     - Target **`firebase-emulator`** herda direto de `node-base` (`node:26-slim`, **sem Java/JRE**, pois `--only auth` roda em Node.js puro!) com `firebase-tools` pinado (`>=13`/`14`) e healthcheck HTTP em `http://127.0.0.1:9099/`.
   - `compose.yaml` com **`name: todolist` fixo no topo** (unificando `COMPOSE_PROJECT_NAME` entre `./dev`, Zed e VS Code), reunindo:
     - `postgres`: **`postgres:18-alpine`** com volume persistente montado em **`/var/lib/postgresql`** (respeitando o `PGDATA` do Postgres 18).
     - `firebase-auth`: **Firebase Auth Emulator** (porta `9099`, projeto `demo-todolist`, lendo `firebase.json`), 100% offline.
     - `api`: target `api-dev` (**Go 1.27** + **`air`** com `tmp_dir = "/tmp/air"`, binário em `/tmp/air/api`, `poll = true`, `poll_interval = 500`, `send_interrupt = true`, `kill_delay = "500ms"` para funcionar em bind mounts Linux/macOS/WSL2 sem sujar o repositório), conectado a `postgres` e `FIREBASE_AUTH_EMULATOR_HOST=firebase-auth:9099`.
     - `web`: target `web-dev` (`node:26-slim` + `pnpm`) rodando `pnpm exec vp dev` (`API_INTERNAL_URL=http://api:3001`, `nitro({ devServer: { accessControl: false } })`, `server.host: true` e `server.allowedHosts: ['localhost', '127.0.0.1', 'web']`).
     - `cli` (`profiles: ["tools"]`): target `workspace` (**Go 1.27 + `gopls` + `sqlc` + `golangci-lint` v2 + `gremlins@v0.10.0` + Node 26 LTS + pnpm**) com `NODE_OPTIONS=--max-old-space-size=2048` para testes e mutação (mantendo `384` em `docker/web.Dockerfile` de produção).
     - Perfil `prod` (`./dev prod`): valida localmente **exatamente as imagens de produção** (`migrate` → `api-prod` em `4001:8080` + `web-prod` em `4000:8080` mantendo `PORT=8080` interno e `API_INTERNAL_URL=http://api-prod:8080`, mais `postgres` e `firebase-auth`).
   - `compose.test.yaml` isola `postgres-test` (`postgres:18-alpine` em `tmpfs` montado em `/var/lib/postgresql` rodando entrypoint oficial como `root` para ajustar permissão do usuário `postgres` UID `70`) fora do `compose.yaml` principal para compatibilidade total com o parser de Dev Containers do **Zed**.
   - `.gitignore` e `.dockerignore` ignoram `.stryker-tmp/`, `stryker.log`, `reports/`, `coverage/`, `.firebase/` e `.output/`.
3. **Dev Container único (`.devcontainer/`):**
   - Usa o target `workspace` de `docker/dev.Dockerfile` (**Go 1.27 + `gopls` + `golangci-lint` v2 + `sqlc` + `gremlins` + Node 26 LTS + pnpm**), entregando autocomplete/LSP nativo e ultraleve de **Go (`gopls` via `go.work`)** e **TypeScript/Oxlint** na mesma janela no **Zed** (OSS principal) e **VS Code** (fallback gratuito com extensão oficial MIT `golang.go`).
   - Validar o path relativo de `dockerComposeFile` no Zed já na Subetapa 1.1 (usando Dockerfile fino em `.devcontainer/` caso o bug conhecido de prefixo do parser do Zed ocorra).
4. **Wrapper zero-dependência `./dev` e `dev.ps1`:**
   - Orquestra tanto Go quanto pnpm com vocabulário único (`./dev up`, `./dev verify`, `./dev test`, `./dev test:cov`, `./dev test:api`, `./dev test:web`, `./dev test:web:watch`, `./dev test:int`, `./dev test:ssr`, `./dev test:fuzz`, `./dev test:mutate`, `./dev test:mutate:full`, `./dev test:mutate:api`, `./dev test:mutate:web`, `./dev sqlc`, `./dev openapi:gen`, `./dev db:migrate`, `./dev db:seed`, `./dev ui:add`, `./dev prod`) e **autodetecta `/.dockerenv`** dentro do Dev Container (inclusive no `./dev up`, exibindo as URLs já ativas sem depender do binário `docker`).

## Consequências

### Positivas
- Zero configuração local de runtimes ("na minha máquina funciona" eliminado), com `go test -race`, `gremlins@v0.10.0` e `StrykerJS v10.x` 100% funcionais dentro do Docker.
- Target `firebase-emulator` em Node puro economiza >200 MB sem precisar de Java/JRE, e `jsdom` evita ~400 MB de Chromium no `dev.Dockerfile`.
- `go.work` faz `gopls` funcionar de primeira na raiz do monorepo no Zed e VS Code, enquanto `GOWORK=off` blinda builds, testes e Gremlins.

### Trade-offs e Pontos de Atenção
- O `postgres:18-alpine` mudou o ponto de montagem padrão para `/var/lib/postgresql` (`PGDATA=/var/lib/postgresql/18/docker`); nunca montar em `/var/lib/postgresql/data`.
- Manter a mesma versão patch `golang:1.27.x-trixie` (ou `bookworm`) entre `dev.Dockerfile` e o estágio `builder` de `api.Dockerfile` maximiza o compartilhamento de cache de camadas; ferramentas de teste/mutação (`gremlins`, `stryker`, `vitest`, `jsdom`) jamais entram nas imagens de produção.

## Valor Didático (Curso)
Ensina engenharia de ambiente reproduzível: Docker-first real para projetos poliglotas (Go + TS), compatibilidade glibc para `-race`, ferramentas de mutação pinadas no container de desenvolvimento, emulação offline de Firebase Auth, `go.work` vs `GOWORK=off` e Dev Containers no Zed/VS Code.
