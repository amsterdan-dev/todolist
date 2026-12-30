# ADR-005: Ambiente 100% Docker em Desenvolvimento e Produção

- **Status:** Aceito
- **Data:** 2026-12-29

## Contexto
Um dos maiores pontos de falha em equipes e cursos de desenvolvimento é a divergência de ambientes locais (versões diferentes de Node.js, gerenciadores de pacotes, bancos locais e sistemas operacionais). O mantenedor definiu como regra central que qualquer pessoa possa rodar o projeto sem instalar ferramentas da stack na máquina host.

## Decisão
Todo o projeto — em **desenvolvimento** e em **produção** — executará exclusivamente dentro de **containers Docker**. Os únicos pré-requisitos aceitos na máquina local são **Docker** (com Docker Compose), **Git** e ferramentas nativas obrigatórias do sistema operacional.

## Consequências

### Positivas
- Reprodutibilidade total entre Linux, macOS e Windows, eliminando o problema de *"na minha máquina funciona"*.
- Onboarding instantâneo para novos contribuidores, agentes automatizados e alunos do curso.
- Paridade estrutural entre o ambiente de desenvolvimento e o ambiente de produção na Railway.

### Trade-offs e Pontos de Atenção
- Exige desenho cuidadoso dos volumes de `node_modules` e cache do `pnpm` para evitar lentidão de I/O (especialmente em macOS/Windows) e conflitos de binários nativos.
- Comandos do dia a dia (adicionar pacote, rodar lint, formatar, testar, rodar migrations) devem ter instruções claras via container.
- Permissões de arquivos gerados pelo container em hosts Linux (UID/GID) e integração com IDE (TypeScript/IntelliSense sem `node_modules` local) precisam ser pensadas explicitamente na etapa de setup.

## Valor Didático (Curso)
Transforma Docker em ferramenta natural do cotidiano desde a primeira aula, ensinando containers em dev (hot reload, redes, volumes, healthchecks) e produção (multi-stage builds enxutos e seguros).
