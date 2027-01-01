# ADR-017: Fluxo Git (Ruleset + Squash Merge), Idioma do Código, Glossário e Seed Seguro

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Como o repositório serve simultaneamente a produção e a um curso didático em aulas sequenciais, precisamos de um histórico Git limpo, padronização rigorosa de idioma entre código e documentação e um mecanismo seguro de seed local que nunca possa comprometer dados de produção.

## Decisão
1. **Idioma e Glossário Ubíquo ([docs/glossary.md](../glossary.md)):**
   - **Código-fonte 100% em inglês** (pastas, arquivos, structs, funções, endpoints, tabelas, erros, commits e títulos de PR).
   - **Documentação, ADRs e interface do usuário em português (`pt-BR`)**.
2. **Fluxo Git (GitHub Flow em Repositório Público):**
   - Branch `main` única protegida por **GitHub Ruleset** (`.github/ruleset-main.json`): proíbe delete/force-push, exige histórico linear, exige PR com todos os checks de CI verdes e aceita **apenas `Squash merge`**.
   - Branches tipadas (`feat/...`, `fix/...`, `chore/...`, `docs/...`), títulos de PR validados em **Conventional Commits** (`pr-title.yml`), `.github/pull_request_template.md`, `.github/dependabot.yml` (cobrindo `gomod`, `npm`, `docker` e `github-actions` com actions pinadas por SHA) e **tags Git por aula/subetapa** (`aula-01-01` a `aula-05-02`).
3. **Seed Idempotente e Bloqueado em Produção (`./api --seed`):**
   - Cria o usuário demo no **Firebase Auth Emulator** (via `firebase-admin-go` `CreateUser`) e na tabela `users`, além de 3 listas coloridas com ilustrações SVG e tarefas de exemplo no PostgreSQL.
   - É 100% idempotente (executar 2x seguidas não duplica registros) e **recusa execução imediatamente se `APP_ENV == "production"` ou `ALLOW_DB_SEED != "true"` ou se `FIREBASE_AUTH_EMULATOR_HOST` estiver ausente**.

## Consequências

### Positivas
- Histórico linear cristalino na `main` (1 commit por PR/subetapa + tag `aula-XX-YY`), perfeito para alunos acompanharem a evolução passo a passo.
- Glossário elimina mistura de inglês e português nos identificadores de código.
- Trava tripla impede execução acidental de seed contra produção ou Firebase real.

### Trade-offs e Pontos de Atenção
- O Ruleset exige manter os nomes dos jobs em `ci.yml` e `pr-title.yml` exatamente sincronizados com `.github/ruleset-main.json`.

## Valor Didático (Curso)
Ensina governança profissional de repositório: proteção de branch via Rulesets, Squash merge + Conventional Commits, segurança supply-chain no Dependabot, linguagem ubíqua e scripts operacionais seguros e idempotentes.
