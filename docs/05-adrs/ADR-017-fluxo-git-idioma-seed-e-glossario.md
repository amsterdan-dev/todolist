# ADR-017: Fluxo Git (Ruleset + Squash Merge), Idioma do Código, Glossário e Seed Seguro

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Como o repositório serve simultaneamente a produção e a um curso didático em aulas sequenciais, precisamos de um histórico Git limpo, padronização rigorosa de idioma entre código e documentação, proteção da `main` alinhada a todos os jobs do CI (incluindo mutação) e um mecanismo seguro e 100% determinístico de seed local que respeite todas as invariantes de domínio.

## Decisão
1. **Idioma e Glossário Ubíquo ([docs/glossary.md](../glossary.md)):**
   - **Código-fonte 100% em inglês** (pastas, arquivos, structs, funções, endpoints, tabelas, erros, commits e títulos de PR).
   - **Documentação, ADRs e interface do usuário em português (`pt-BR`)**.
2. **Fluxo Git (GitHub Flow em Repositório Público):**
   - Branch `main` única protegida por **GitHub Ruleset** (`.github/ruleset-main.json`): proíbe delete/force-push, exige histórico linear, aceita **apenas `Squash merge`** e exige todos os checks obrigatórios verdes (`pr-title`, `api-lint-and-unit`, `api-integration`, `api-mutation`, `web-quality-and-tests`, `web-mutation`, `docker-build-api`, `docker-build-web`).
   - Branches tipadas (`feat/...`, `fix/...`, `chore/...`, `docs/...`), títulos de PR validados em **Conventional Commits** (`pr-title.yml`), `.github/pull_request_template.md`, `.github/dependabot.yml` (cobrindo `gomod`, `npm`, `docker` e `github-actions` com actions pinadas por SHA) e **tags Git por aula/subetapa** (`aula-01-01` a `aula-05-02`).
3. **Seed Determinístico, Idempotente e Bloqueado em Produção (`internal/app/seed.go` via `./api --seed`):**
   - Vive no Composition Root (`internal/app/seed.go`) orquestrando **`authfirebase` + `listsuc` + `tasksuc`** (preservando 100% das invariantes de domínio e fronteiras Clean Arch, sem SQL ad-hoc cruzando tabelas).
   - **Algoritmo idempotente garantido:**
     1. Usa UID fixo (`demo-user-0001`) verificando `GetUser` / `GetUserByEmail` no **Firebase Auth Emulator** antes de chamar `CreateUser` com `EmailVerified(true)`;
     2. Garante `Upsert` do usuário via `authdomain.UserRepository`;
     3. Insere 3 listas coloridas (com ilustrações SVG e tarefas de exemplo) usando **UUIDs v7 constantes** de forma idempotente — executar `./dev db:seed` 2x seguidas não duplica registros nem altera estado.
   - **Trava tripla de segurança:** recusa execução imediatamente se `APP_ENV == "production"`, ou `ALLOW_DB_SEED != "true"`, ou `FIREBASE_AUTH_EMULATOR_HOST == ""`.

## Consequências

### Positivas
- Histórico linear cristalino na `main` (1 commit por PR/subetapa + tag `aula-XX-YY`) com todos os gates arquiteturais e de mutação obrigatórios no Ruleset.
- Seed determinístico orquestrando camadas oficiais garante dados de exemplo válidos em qualquer máquina e em testes de integração (`--seed` 2x).
- Trava tripla impede execução acidental contra produção ou Firebase real.

### Trade-offs e Pontos de Atenção
- O Ruleset exige manter os nomes dos 8 checks obrigatórios exatamente sincronizados com `.github/workflows/ci.yml` e `pr-title.yml`.

## Valor Didático (Curso)
Ensina governança profissional de repositório: proteção de branch via Rulesets cobrindo mutação e arquitetura, Squash merge + Conventional Commits, segurança supply-chain no Dependabot, linguagem ubíqua e seeds determinísticos que respeitam Clean Architecture.
