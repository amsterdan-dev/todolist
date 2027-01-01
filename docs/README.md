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
| [01 — Visão e Escopo](./01-visao-e-escopo.md) | Objetivos do projeto, princípios Clean Arch + DDD + Mutação, requisitos da v1 e fronteiras de escopo | Planejamento aprovado |
| [02 — Domínio e Dados](./02-dominio-e-dados.md) | DDD estratégico e tático (`User`, `TodoList`, `TodoTask`), Shared Kernel (`internal/shared/`), `tx.Transactor`, portas CQRS/cross-context e 3 pacotes `sqlcgen` isolados + Neon | Planejamento aprovado |
| [03 — Arquitetura e Stack](./03-arquitetura-e-stack.md) | Go 1.27 + Chi + Huma v2, Clean Arch em 4 anéis + DDD funcional no Frontend (`src/app/`, `src/shared/{kernel,server,api}`), OpenAPI 3.1 atrás de ACLs e monorepo híbrido | Planejamento aprovado |
| [04 — Ambiente Docker e Deploy](./04-ambiente-docker-e-deploy.md) | Regra Docker-first (`dev.Dockerfile` glibc + `gremlins@v0.10.0`, Postgres 18, Firebase Auth Emulator), catálogo `./dev`, Dev Container (`gopls`), GHCR e Google Cloud Run + Neon | Planejamento aprovado |
| [05 — ADRs](./05-adrs/README.md) | Architecture Decision Records (ADR-001 a ADR-018) | Em evolução contínua |
| [06 — Plano Didático do Curso](./06-plano-didatico-curso.md) | Princípios pedagógicos, tags por aula e trilha de módulos em 3 ciclos sem retrabalho (Gates de PoC em `1.2` Go e `1.3` Web) | Alinhado à v1 |
| [07 — Status, Roadmap e DoD](./07-decisoes-pendentes-e-proximos-passos.md) | Checklist consolidado, 5 etapas (**15 subetapas** definitivas) e Definição de Pronto | Planejamento aprovado |
| [08 — UI, Testes e CI/CD](./08-ui-testes-e-ci-cd.md) | Telas da v1, 15 SVGs 2D, Demo em `src/app/demo/`, pirâmide de testes + **mutation testing multi-camada** (`gremlins` + `StrykerJS` + `go test -fuzz` + Vitest `unit`/`ui`/`ssr`) e CI em 6 jobs | Planejamento aprovado |
| [09 — Padrões de Produção e Engenharia](./09-padroes-de-producao-e-engenharia.md) | 15+ regras `depguard`, 4 fitness functions, 20 regras `dependency-cruiser`, CSP nonce, Cloud Run IAM, `log/slog`, `/health/ready`, Graceful Shutdown e fluxo Git | Planejamento aprovado |
| [10 — Progresso das Etapas](./10-progresso-das-etapas.md) | Diário vivo das **15 subetapas** (`1.1`–`5.2`) e ponto exato de retomada entre sessões | Ativo |
| [Glossário (Linguagem Ubíqua)](./glossary.md) | Mapeamento oficial PT-BR ↔ código em inglês (DDD, portas, ACLs, testes e mutação) | Ativo |
| [Catálogo de Códigos de Erro](./error-codes.md) | Códigos estáveis `ApiErrorCode` (`internal/app/error_catalog.go` → `apps/web/src/app/error-catalog.ts`), `AuthErrorCode` (ACL Firebase) e `DemoLimitErrorCode` | Ativo |
| [Go 1.27 + Chi para Devs TS](./go-para-devs-ts.md) | Guia prático de transição de TypeScript para Go 1.27, Clean Arch + DDD, `tx.Transactor`, `sqlc` multi-pacote, Huma v2, `gremlins` e `go test -fuzz` | Ativo |

---

## Convenções de Documentação

Para manter consistência ao longo de todo o projeto:

- **Idioma:** Português do Brasil (`pt-BR`), mantendo termos técnicos consagrados em inglês quando forem nomes de ferramentas ou padrões amplamente usados (ex.: *monorepo*, *build*, *container*, *SSR*, *mutation testing*).
- **Clareza entre fato e hipótese:** todo documento deve deixar explícito o que **já foi decidido** versus o que é **proposta preliminar / em aberto**.
- **Justificativa obrigatória (o "porquê"):** decisões técnicas devem ser acompanhadas de um ADR em [`docs/05-adrs/`](./05-adrs/README.md) explicando contexto, decisão, consequências e trade-offs.
- **Formato amigável a agentes e humanos:** títulos claros, seções curtas, links relativos entre documentos e diagramas em Mermaid quando ajudarem a visualizar relações.
- **Atualização contínua:** nenhuma nova dependência, serviço ou mudança arquitetural entra no projeto sem atualizar o documento correspondente.
