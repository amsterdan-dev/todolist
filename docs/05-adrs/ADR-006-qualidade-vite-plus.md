# ADR-006: Vite+ para Testes, Lint e Formatação em Todo o Projeto

- **Status:** Aceito
- **Data:** 2026-12-29

## Contexto
Projetos TypeScript fullstack frequentemente acumulam configurações fragmentadas e conflitantes entre ESLint, Prettier, Vitest/Jest e plugins diversos para frontend e backend. Queremos simplicidade, velocidade e um padrão único em todo o monorepo.

## Decisão
Adotar as ferramentas do **Vite+** (`vite-plus` / CLI `vp`) como padrão único de **testes (`vp test` / Vitest)**, **lint (`vp lint` / Oxlint)** e **formatação (`vp fmt` / Oxfmt)** em todos os aplicativos e pacotes do monorepo.

## Consequências

### Positivas
- Ferramenta unificada e configuração centralizada para qualidade de código no monorepo inteiro.
- Feedback extremamente rápido (ferramentas baseadas em Rust/Oxc para lint e formatação, além do Vitest para testes).
- Menos arquivos de configuração e menos atrito na manutenção por humanos e agentes de IA.

### Trade-offs e Pontos de Atenção
- Como o monorepo é gerenciado pelo Turborepo ([ADR-001](./ADR-001-monorepo-turborepo-pnpm.md)) e o Vite+ também inclui um runner de tarefas próprio (`vp run`), precisamos deixar bem documentada a separação: Turborepo orquestra o monorepo; Vite+ fornece o ferramental de teste, lint e formatação.
- Como o projeto é Docker-first ([ADR-005](./ADR-005-docker-first-dev-e-prod.md)), o binário/pacote do Vite+ deve ser instalado e executado dentro do ambiente containerizado.

## Valor Didático (Curso)
Apresenta aos alunos a nova geração de toolchains unificadas do ecossistema JS/TS e reforça o hábito de testar, validar e formatar código de maneira padronizada desde o início.
