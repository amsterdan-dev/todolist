# ADR-002: TypeScript End-to-End em Toda a Aplicação

- **Status:** Aceito
- **Data:** 2026-12-29

## Contexto
O sistema é fullstack (frontend web, backend HTTP, autenticação, acesso a banco de dados e testes) e será mantido por desenvolvedores humanos, agentes de IA e estudado por alunos de um curso.

## Decisão
Adotar **TypeScript end-to-end** como linguagem única em todas as camadas do projeto (frontend, backend, pacotes compartilhados, testes e arquivos de configuração).

## Consequências

### Positivas
- Contratos compartilhados e tipagem forte de ponta a ponta reduzem bugs de integração entre API e interface.
- Melhor produtividade para agentes de IA e desenvolvedores humanos graças ao feedback estático do compilador.
- Menor carga cognitiva para os alunos do curso, que aprendem toda a pilha fullstack com uma única linguagem.

### Trade-offs e Pontos de Atenção
- Exige disciplina na configuração de `tsconfig` (modo estrito) e validação em runtime na fronteira de rede/banco, pois tipos TypeScript existem apenas em tempo de compilação.

## Valor Didático (Curso)
Permite ensinar o valor prático da segurança de tipos de ponta a ponta e a diferença fundamental entre tipagem estática (compilação) e validação de dados em tempo de execução.
