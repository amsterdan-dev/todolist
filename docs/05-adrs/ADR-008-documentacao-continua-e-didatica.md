# ADR-008: Documentação Completa, Contínua e Orientada a Curso

- **Status:** Aceito
- **Data:** 2026-12-29

## Contexto
O projeto tem dois objetivos igualmente importantes: ser um aplicativo real em produção de fácil manutenção (por humanos e por agentes de IA) e servir como base para um curso didático para futuros desenvolvedores.

## Decisão
Tratar a **documentação detalhada de cada decisão, regra e etapa** como requisito obrigatório e contínuo do projeto, centralizada em `docs/`, com ADRs em `docs/05-adrs/` e instruções explícitas para agentes em `AGENTS.md`.

## Consequências

### Positivas
- Qualquer desenvolvedor humano ou agente de IA consegue entender o estado atual, as restrições e o porquê de cada escolha sem adivinhação.
- O repositório nasce pronto para ser transformado em roteiro de aulas, módulos práticos e material de apoio do curso.
- Reduz deriva arquitetural à medida que novas funcionalidades entram no projeto.

### Trade-offs e Pontos de Atenção
- Exige disciplina constante: toda mudança de stack, contrato, schema ou fluxo Docker precisa incluir atualização documental no mesmo ciclo de trabalho.

## Valor Didático (Curso)
Ensina desde cedo que documentar decisões e arquitetura faz parte do trabalho de engenharia — não é um passo opcional deixado para o final.
