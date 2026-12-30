# ADR-022: Idioma do Código, Glossário Ubíquo, Seed Idempotente e Fluxo Git (GitHub Flow + Ruleset + Squash Merge)

- **Status:** Aceito
- **Data:** 2026-12-29

## Contexto
Como o projeto tem propósito duplo (aplicação em produção mantida por humanos/agentes e base de um curso didático em português), precisamos padronizar:
1. O idioma do código vs. documentação.
2. Dados de demonstração reproduzíveis em desenvolvimento.
3. Um fluxo Git disciplinado que garanta a branch `main` sempre verde, protegida contra pushes diretos e com histórico linear e legível para alunos e mantenedores.

## Decisão

1. **Código em inglês, documentação em português (`pt-BR`):**
   - Todo identificador de código (pastas, arquivos, entidades, casos de uso, tabelas SQL, contratos oRPC, erros e testes) é escrito em **inglês**.
   - Toda documentação, ADRs, comentários explicativos de negócio e material do curso são escritos em **português (`pt-BR`)**.
   - O mapeamento oficial entre termos de negócio e código vive em [`docs/glossary.md`](../glossary.md).

2. **Seed idempotente e seguro (`db:seed`):**
   - Executável via Docker (`docker compose run --rm cli pnpm --filter @todolist/api db:seed`), criando o usuário demo por meio de **`auth.api.signUpEmail(...)`** (para gerar hash `scrypt` válido na tabela `account` do Better Auth) com verificação prévia de existência para idempotência (validada rodando 2x em teste de integração).
   - **Trava anti-produção obrigatória:** o script recusa imediatamente executar se `APP_ENV === 'production'` ou se `ALLOW_DB_SEED !== 'true'`.

3. **GitHub Flow em Repositório Público com Proteção da `main`, Squash Merge e Conventional Commits:**
   - **Branches tipadas:** toda mudança nasce em uma branch nomeada pelo tipo de alteração (`feat/...`, `fix/...`, `refactor/...`, `test/...`, `docs/...`, `ci/...`, `build/...`, `chore/...`, `perf/...`).
   - **Proteção da `main` via GitHub Ruleset (`.github/ruleset-main.json`):**
     - Proíbe push direto, force-push (`non_fast_forward`) e deleção da `main`.
     - Exige Pull Request com todos os status checks obrigatórios do CI verdes e branch atualizada (`strict_required_status_checks_policy`), além de threads de revisão resolvidas.
     - Permite **exclusivamente `Squash merge` (`allowed_merge_methods: ["squash"]`)**.
   - **Título do PR em Conventional Commits (em inglês):** validado pelo workflow `.github/workflows/pr-title.yml`. Como o merge é sempre por *squash*, o título validado do PR se torna a mensagem do único commit que entra na `main`.
   - **Template de PR (`.github/pull_request_template.md`):** checklist padronizado cobrindo o quê/por quê, testes, `vp check` + `arch`, atualização de documentação/ADRs/`docs/error-codes.md` e revisão das regras de **Object Calisthenics no backend**.
   - **Tags do curso:** cada etapa/aula concluída recebe um PR dedicado e uma tag Git padronizada (ex.: `aula-01-01`, `aula-02-01`) para permitir checkout direto de qualquer aula.
   - **Dependabot (`.github/dependabot.yml`):** abre PRs periódicos e agrupados para manter dependências pnpm/npm (semanal, prefixo `build`) e GitHub Actions (mensal, prefixo `ci`) atualizados.

## Consequências

### Positivas
- Elimina mistura de português e inglês no código, seguindo o padrão real do mercado.
- A branch `main` permanece **sempre verde** e com histórico linear limpo (1 PR = 1 commit = 1 mudança ou aula do curso).
- Qualquer aluno ou desenvolvedor sobe o app com dados prontos via `db:seed` e acompanha a evolução passo a passo pelas tags e PRs.
- Dependências e GitHub Actions se mantêm atualizados com validação automática do CI.

### Trade-offs e Pontos de Atenção
- **GitHub Rulesets** são gratuitos em repositórios **públicos**; em repositórios **privados**, exigem GitHub Pro (o arquivo `.github/ruleset-main.json` permanece versionado no repositório para importação imediata no GitHub).
- O `db:seed` só deve rodar em ambientes de desenvolvimento/demonstração (nunca automaticamente em produção).

## Valor Didático (Curso)
Ensina o fluxo profissional completo de engenharia colaborativa no GitHub: linguagem ubíqua em glossário, GitHub Flow, proteção de branch com Ruleset, Squash Merge + Conventional Commits, checklist de Code Review (Object Calisthenics) e automação com Dependabot.
