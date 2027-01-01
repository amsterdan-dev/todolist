# ADR-017: Fluxo Git (Ruleset + Squash Merge), Idioma do Código, Glossário e Seed Seguro

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Como o repositório serve simultaneamente a produção e a um curso didático em aulas sequenciais, precisamos de um histórico Git limpo, padronização rigorosa de idioma entre código e documentação e um mecanismo seguro e 100% determinístico de seed local que nunca possa comprometer dados de produção.

## Decisão
1. **Idioma e Glossário Ubíquo ([docs/glossary.md](../glossary.md)):**
   - **Código-fonte 100% em inglês** (pastas, arquivos, structs, funções, endpoints, tabelas, erros, commits e títulos de PR).
   - **Documentação, ADRs e interface do usuário em português (`pt-BR`)**.
2. **Fluxo Git (GitHub Flow em Repositório Público):**
   - Branch `main` única protegida por **GitHub Ruleset** (`.github/ruleset-main.json`): proíbe delete/force-push, exige histórico linear, exige PR com todos os checks de CI verdes e aceita **apenas `Squash merge`**.
   - Branches tipadas (`feat/...`, `fix/...`, `chore/...`, `docs/...`), títulos de PR validados em **Conventional Commits** (`pr-title.yml`), `.github/pull_request_template.md`, `.github/dependabot.yml` (cobrindo `gomod`, `npm`, `docker` e `github-actions` com actions pinadas por SHA) e **tags Git por aula/subetapa** (`aula-01-01` a `aula-05-02`).
3. **Seed Determinístico, Idempotente e Bloqueado em Produção (`./api --seed`):**
   - **Algoritmo idempotente garantido:**
     1. Usa UID fixo (`demo-user-0001`) verificando `GetUser` / `GetUserByEmail` no **Firebase Auth Emulator** antes de chamar `CreateUser` com `EmailVerified(true)` (evita duplicação ou erro em reexecução);
     2. Executa `UPSERT` na tabela `users`;
     3. Insere 3 listas coloridas (com ilustrações SVG e tarefas de exemplo) usando **UUIDs v7 constantes** com **`ON CONFLICT (id) DO NOTHING`** — executar `./dev db:seed` 2x seguidas não duplica registros nem altera estado.
   - **Trava tripla de segurança:** recusa execução imediatamente se `APP_ENV == "production"`, ou `ALLOW_DB_SEED != "true"`, ou `FIREBASE_AUTH_EMULATOR_HOST == ""`.

## Consequências

### Positivas
- Histórico linear cristalino na `main` (1 commit por PR/subetapa + tag `aula-XX-YY`), perfeito para alunos acompanharem a evolução passo a passo.
- Seed determinístico permite testar o mesmo usuário e listas de exemplo em qualquer máquina e em testes de integração (`--seed` 2x).
- Trava tripla impede execução acidental contra produção ou Firebase real.

### Trade-offs e Pontos de Atenção
- O Ruleset exige manter os nomes dos jobs em `ci.yml` e `pr-title.yml` exatamente sincronizados com `.github/ruleset-main.json`.

## Valor Didático (Curso)
Ensina governança profissional de repositório: proteção de branch via Rulesets, Squash merge + Conventional Commits, segurança supply-chain no Dependabot, linguagem ubíqua e seeds determinísticos e idempotentes.
