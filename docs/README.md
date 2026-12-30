# Documentação do Projeto TodoList

Bem-vindo à base central de documentação do projeto. Esta documentação é tratada como **cidadã de primeira classe** do repositório — tão importante quanto o próprio código.

---

## Por que Documentamos Cada Detalhe?

1. **Manutenção futura por humanos e agentes de IA:** decisões registradas eliminam suposições, aceleram o onboarding e reduzem regressões arquiteturais.
2. **Curso didático:** o histórico de planejamento, trade-offs e implementação será usado para ensinar futuros desenvolvedores a construir e colocar no ar um projeto fullstack moderno de ponta a ponta.

---

## Índice de Documentos

| Documento | Descrição | Status |
| --- | --- | --- |
| [01 — Visão e Escopo](./01-visao-e-escopo.md) | Objetivos do projeto, requisitos da v1 e fronteiras de escopo | Planejamento aprovado |
| [02 — Domínio e Dados](./02-dominio-e-dados.md) | Entidades (`Usuário`, `Lista`, `Tarefa`), invariantes, casos de uso e Drizzle/PostgreSQL | Planejamento aprovado |
| [03 — Arquitetura e Stack](./03-arquitetura-e-stack.md) | Tecnologias escolhidas, oRPC, Clean Architecture + Feature-Based e monorepo | Planejamento aprovado |
| [04 — Ambiente Docker e Deploy](./04-ambiente-docker-e-deploy.md) | Regra Docker-first (dev/prod), Dev Containers (VS Code/Zed) e Railway | Planejamento aprovado |
| [05 — ADRs](./05-adrs/README.md) | Architecture Decision Records (ADR-001 a ADR-028) | Em evolução contínua |
| [06 — Plano Didático do Curso](./06-plano-didatico-curso.md) | Princípios pedagógicos, tags por aula e trilha de módulos do curso | Alinhado à v1 |
| [07 — Status, Roadmap e DoD](./07-decisoes-pendentes-e-proximos-passos.md) | Checklist consolidado, 5 etapas alinhadas ao curso e Definição de Pronto | Planejamento auditado e pronto |
| [08 — UI, Testes e CI/CD](./08-ui-testes-e-ci-cd.md) | Telas da v1, temas, Motion Reorder, pirâmide de testes (`vp test`) e GitHub Actions | Planejamento aprovado |
| [09 — Padrões de Produção e Engenharia](./09-padroes-de-producao-e-engenharia.md) | `dependency-cruiser`, Object Calisthenics no backend, logs Pino, `/health/ready`, Graceful Shutdown e fluxo Git | Planejamento aprovado |
| [10 — Progresso das Etapas](./10-progresso-das-etapas.md) | Diário vivo das 13 subetapas (`1.1`–`5.2`) e ponto exato de retomada entre sessões | Concluído (13/13) |
| [11 — Guia de Deploy (Railway e Coolify)](./11-guia-de-deploy-railway-e-coolify.md) | Runbook operacional para GitHub Ruleset, Railway Hobby, Perfil Curso (\$0) e Coolify | Pronto |
| [Glossário (Linguagem Ubíqua)](./glossary.md) | Mapeamento oficial PT-BR ↔ código em inglês | Ativo |
| [Catálogo de Códigos de Erro](./error-codes.md) | Códigos estáveis de erro de domínio e mapeamento oRPC/HTTP (validado por teste) | Ativo |

---

## Convenções de Documentação

Para manter consistência ao longo de todo o projeto:

- **Idioma:** Português do Brasil (`pt-BR`), mantendo termos técnicos consagrados em inglês quando forem nomes de ferramentas ou padrões amplamente usados (ex.: *monorepo*, *build*, *container*, *SSR*).
- **Clareza entre fato e hipótese:** todo documento deve deixar explícito o que **já foi decidido** versus o que é **proposta preliminar / em aberto**.
- **Justificativa obrigatória (o "porquê"):** decisões técnicas devem ser acompanhadas de um ADR em [`docs/05-adrs/`](./05-adrs/README.md) explicando contexto, decisão, consequências e trade-offs.
- **Formato amigável a agentes e humanos:** títulos claros, seções curtas, links relativos entre documentos e diagramas em Mermaid quando ajudarem a visualizar relações.
- **Atualização contínua:** nenhuma nova dependência, serviço ou mudança arquitetural entra no projeto sem atualizar o documento correspondente.
