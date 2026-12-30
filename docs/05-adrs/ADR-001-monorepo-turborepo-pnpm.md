# ADR-001: Uso de Monorepo com Turborepo e pnpm

- **Status:** Aceito
- **Data:** 2026-12-29

## Contexto
O projeto terá aplicações distintas de frontend e backend escritas em TypeScript, além de possíveis pacotes compartilhados (tipos, contratos, configurações) e documentação centralizada. Precisamos de uma forma organizada de versionar, compartilhar código interno e executar pipelines de build, testes e checagens de forma consistente.

## Decisão
Organizar o projeto como um **monorepo** gerenciado pelo **Turborepo**, utilizando **pnpm** (com workspaces) como gerenciador de pacotes padrão em todo o repositório.

## Consequências

### Positivas
- Compartilhamento direto de tipos, contratos e configurações TypeScript entre frontend e backend sem publicar pacotes externos.
- Versionamento atômico: uma mudança de contrato na API e no cliente ocorre no mesmo commit/PR.
- Orquestração de tarefas e caching inteligente com Turborepo.
- Resolução estrita de dependências e menor uso de disco com o store baseado em conteúdo do pnpm.

### Trade-offs e Pontos de Atenção
- Builds Docker de produção precisam recortar apenas o app alvo e suas dependências internas (ex.: `turbo prune` e/ou `pnpm deploy`) para evitar imagens grandes ou reconstruções desnecessárias.
- Como também adotamos Vite+ para qualidade (ver [ADR-006](./ADR-006-qualidade-vite-plus.md)), devemos manter clara a divisão entre Turborepo (orquestração de tarefas do monorepo) e Vite+ (execução de testes, lint e formatação).

## Valor Didático (Curso)
Ensina como projetos modernos reais estruturam múltiplos serviços e bibliotecas internas em um único repositório, explorando workspaces, grafos de dependência e caching de tarefas.
