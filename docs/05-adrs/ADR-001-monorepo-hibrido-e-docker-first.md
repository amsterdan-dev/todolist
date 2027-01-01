# ADR-001: Monorepo Híbrido, Docker-First Absoluto, Emulator Local e Dev Container Único

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
O projeto combina um backend em **Go 1.27 (`go-chi/chi/v5` + `Huma v2`)** com um frontend em **TypeScript (`Node 26 LTS` + TanStack Start)** e autenticação via **Firebase Auth**. Uma regra inviolável do projeto é que qualquer desenvolvedor ou aluno consiga clonar e executar 100% da aplicação (desenvolvimento, autenticação offline, testes, lint, geração `sqlc`, migrations, geração OpenAPI e build de produção) **sem instalar Go, Node.js, pnpm, Vite+, Firebase CLI ou PostgreSQL na máquina host**, mantendo suporte pleno a autocomplete/LSP no **Zed** e no **VS Code**.

## Decisão
1. **Monorepo híbrido enxuto (sem orquestrador JS multi-pacote):**
   - `apps/api/` — módulo Go 1.27 (`go.mod`, `sqlc.yaml`, `.golangci.yaml`, `.air.toml`).
   - `apps/web/` — aplicação TanStack Start (`Node 26 LTS` + `pnpm` + `Vite+` pinado no `package.json`, executado via `pnpm exec vp`).
   - `contracts/openapi.json` — contrato OpenAPI 3.1 exportado sob demanda pela API Go e consumido pelo frontend.
2. **Docker-First absoluto (Dev, Test e Prod):**
   - **`docker/dev.Dockerfile` multi-target único** (`node-base`, `go-base`, `web-dev`, `api-dev`, `firebase-emulator`, `workspace`) com `ARG USER_UID=1000` e `ARG USER_GID=1000`, garantindo permissões limpas no bind mount Linux e versões alinhadas.
   - `compose.yaml` com **`name: todolist` fixo no topo** (unificando `COMPOSE_PROJECT_NAME` entre `./dev`, Zed e VS Code), reunindo:
     - `postgres`: **`postgres:18-alpine`** com volume persistente montado em **`/var/lib/postgresql`** (respeitando o `PGDATA` do Postgres 18).
     - `firebase-auth`: **Firebase Auth Emulator** (porta `9099`, `firebase emulators:start --only auth --project demo-todolist`), garantindo fluxo de autenticação e testes 100% offline em dev sem exigir projeto Firebase real nem internet.
     - `api`: target `api-dev` (**Go 1.27** + **`air`** para hot reload + `sqlc` + `golangci-lint` v2), conectado a `postgres` e `FIREBASE_AUTH_EMULATOR_HOST=firebase-auth:9099`.
     - `web`: target `web-dev` (`node:26-slim` + `pnpm`) rodando `pnpm exec vp dev` (`API_INTERNAL_URL=http://api:3001`, `nitro({ devServer: { accessControl: false } })`).
     - `cli` (`profiles: ["tools"]`): target `workspace` (**Go 1.27 + `gopls` + `sqlc` + `golangci-lint` + Node 26 LTS + pnpm**) para rodar qualquer comando do monorepo.
     - Perfil `prod` (`./dev prod`): valida localmente **exatamente as imagens de produção** (`migrate` → `api-prod` + `web-prod` + `postgres` + `firebase-auth`).
   - Volumes dedicados para cache Go (`go_pkg_mod`, `go_build_cache`), `node_modules` e `.pnpm-store` em `/pnpm-store` (fora de `node_modules`, evitando perda acidental em `rm -rf node_modules`).
   - `compose.test.yaml` isola `postgres-test` (`postgres:18-alpine` em `tmpfs` montado em `/var/lib/postgresql`) fora do `compose.yaml` principal para compatibilidade total com o parser de Dev Containers do **Zed**.
3. **Dev Container único (`.devcontainer/`):**
   - Usa o target `workspace` de `docker/dev.Dockerfile` (**Go 1.27 + `gopls` + `golangci-lint` + `sqlc` + Node 26 LTS + pnpm**), entregando autocomplete/LSP nativo e ultraleve de **Go (`gopls`)** e **TypeScript/Oxlint** na mesma janela no **Zed** (OSS principal) e **VS Code** (fallback gratuito com extensão oficial MIT `golang.go`).
   - Validar o path relativo de `dockerComposeFile` no Zed já na Subetapa 1.1 (usando Dockerfile fino em `.devcontainer/` caso o bug conhecido de prefixo do parser do Zed ocorra).
4. **Wrapper zero-dependência `./dev` e `dev.ps1`:**
   - Orquestra tanto Go quanto pnpm com vocabulário único (`./dev up`, `./dev verify`, `./dev test`, `./dev test:int`, `./dev sqlc`, `./dev openapi:gen`, `./dev db:migrate`, `./dev db:seed`, `./dev ui:add`, `./dev prod`) e **autodetecta `/.dockerenv`** dentro do Dev Container (inclusive no `./dev up`, exibindo as URLs já ativas sem depender do binário `docker`).

## Consequências

### Positivas
- Zero configuração local de runtimes ("na minha máquina funciona" eliminado).
- Um único `dev.Dockerfile` multi-target e um único Dev Container cobrem Go + TypeScript + Firebase Auth Emulator offline.
- `gopls` no Dev Container é muito mais rápido e consome fração da RAM de toolchains pesadas.

### Trade-offs e Pontos de Atenção
- O `postgres:18-alpine` mudou o ponto de montagem padrão para `/var/lib/postgresql` (`PGDATA=/var/lib/postgresql/18/docker`); nunca montar em `/var/lib/postgresql/data`.
- O container `firebase-auth` precisa de JRE ou Node + Firebase CLI (apenas em dev/test — nunca em produção).

## Valor Didático (Curso)
Ensina engenharia de ambiente reproduzível: Docker-first real para projetos poliglotas (Go + TS), emulação offline de serviços de autenticação, Dockerfiles multi-target, Dev Containers no Zed e VS Code e automação simples sem `make`.
