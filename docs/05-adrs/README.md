# 05 — Architecture Decision Records (ADRs)

Este diretório registra todas as decisões arquiteturais relevantes do projeto usando o formato **ADR (Architecture Decision Record)**.

---

## O que é um ADR e por que usamos?

Um ADR é um documento curto e versionado que captura **uma decisão técnica importante**, explicando o **contexto**, o que foi **decidido**, as **consequências (positivas e trade-offs)** e o **valor didático** da escolha.

No nosso projeto, os ADRs cumprem dois papéis:
1. **Memória técnica para humanos e agentes de IA:** impede que decisões futuras contradigam restrições do projeto sem saber o motivo original.
2. **Material do curso:** ensina aos alunos que engenharia de software é feita de escolhas conscientes e trade-offs, não de "receitas mágicas".

---

## Índice de ADRs

| ID | Título | Status | Data |
| --- | --- | --- | --- |
| [ADR-001](./ADR-001-monorepo-turborepo-pnpm.md) | Uso de Monorepo com Turborepo e pnpm | Aceito | 2026-12-29 |
| [ADR-002](./ADR-002-stack-typescript-end-to-end.md) | TypeScript End-to-End em Toda a Aplicação | Aceito | 2026-12-29 |
| [ADR-003](./ADR-003-frontend-tanstack-start-redact-shadcn-motion.md) | Stack de Frontend: TanStack Start, TanStack Redact, shadcn/ui e Motion | Aceito | 2026-12-29 |
| [ADR-004](./ADR-004-backend-fastify-postgresql-better-auth.md) | Stack de Backend: Fastify, PostgreSQL e Better Auth | Aceito | 2026-12-29 |
| [ADR-005](./ADR-005-docker-first-dev-e-prod.md) | Ambiente 100% Docker em Desenvolvimento e Produção | Aceito | 2026-12-29 |
| [ADR-006](./ADR-006-qualidade-vite-plus.md) | Vite+ para Testes, Lint e Formatação em Todo o Projeto | Aceito | 2026-12-29 |
| [ADR-007](./ADR-007-deploy-railway.md) | Deploy da Aplicação e do Banco de Dados na Railway | Aceito | 2026-12-29 |
| [ADR-008](./ADR-008-documentacao-continua-e-didatica.md) | Documentação Completa, Contínua e Orientada a Curso | Aceito | 2026-12-29 |
| [ADR-009](./ADR-009-arquitetura-clean-arch-feature-based.md) | Arquitetura Clean Architecture e Feature-Based | Aceito | 2026-12-29 |
| [ADR-010](./ADR-010-comunicacao-orpc-contract-first.md) | Comunicação Frontend ↔ Backend com oRPC (Contract-First) | Aceito | 2026-12-29 |
| [ADR-011](./ADR-011-modelo-dominio-list-task-e-reordenacao.md) | Modelo de Domínio de List/Task e Reordenação (Drag-and-Drop na v1) | Aceito | 2026-12-29 |
| [ADR-012](./ADR-012-drizzle-orm-postgresql.md) | Drizzle ORM para Persistência e Migrations no PostgreSQL | Aceito | 2026-12-29 |
| [ADR-013](./ADR-013-zod-validacao-contratos.md) | Zod para Validação de Contratos oRPC e Runtime | Aceito | 2026-12-29 |
| [ADR-014](./ADR-014-tanstack-query-orpc.md) | TanStack Query Integrado ao oRPC no Frontend | Aceito | 2026-12-29 |
| [ADR-015](./ADR-015-autenticacao-better-auth-e-proxy-same-origin.md) | Autenticação com Better Auth (E-mail/Senha + Google/GitHub) e Proxy Same-Origin | Aceito | 2026-12-29 |
| [ADR-016](./ADR-016-monorepo-docker-compose-e-devcontainers.md) | Estrutura do Monorepo, Topologia Docker em Dev/Prod e Dev Containers (VS Code & Zed) | Aceito | 2026-12-29 |
| [ADR-017](./ADR-017-ui-v1-tailwind-tema-motion-reorder-e-openapi-dev.md) | Interface da v1 (Tailwind v4, Tema, Motion Reorder) e OpenAPI em Dev | Aceito | 2026-12-29 |
| [ADR-018](./ADR-018-estrategia-testes-ci-cd-e-deploy-railway.md) | Estratégia de Testes, CI/CD (GitHub Actions) e Deploy Seguro na Railway | Aceito | 2026-12-29 |
| [ADR-019](./ADR-019-guardiao-arquitetura-e-object-calisthenics-backend.md) | Guardião Automático da Clean Architecture e Object Calisthenics no Backend | Aceito | 2026-12-29 |
| [ADR-020](./ADR-020-observabilidade-healthchecks-e-graceful-shutdown.md) | Observabilidade com Pino, Sondas de Saúde e Graceful Shutdown | Aceito | 2026-12-29 |
| [ADR-021](./ADR-021-contratos-repositorio-catalogo-erros-e-cobertura-seletiva.md) | Contratos de Repositório, Catálogo Vivo de Erros, Cobertura Seletiva e Smoke Test | Aceito | 2026-12-29 |
| [ADR-022](./ADR-022-fluxo-git-idioma-codigo-seed-e-glossario.md) | Idioma do Código, Glossário Ubíquo, Seed Idempotente e Fluxo Git do Curso | Aceito | 2026-12-29 |
| [ADR-023](./ADR-023-value-objects-seletivos-stryker-e-cd-ghcr-railway.md) | Value Objects Seletivos, Mutation Testing Leve (Stryker) e CD via GHCR para Railway | Aceito | 2026-12-29 |
| [ADR-024](./ADR-024-ambiente-homologacao-staging-e-promocao-producao.md) | Ambiente de Homologação (`staging`) e Promoção Controlada para Produção | Aceito | 2026-12-30 |
| [ADR-025](./ADR-025-politica-open-source-first.md) | Política Open-Source-First (com Fallback Gratuito) | Aceito | 2026-12-30 |
| [ADR-026](./ADR-026-design-e-padroes-codigo-backend.md) | Design e Padrões de Código do Backend (Híbrido Classes/Funções, Zero Decorators e `DomainError`) | Aceito | 2026-12-30 |
| [ADR-027](./ADR-027-design-e-padroes-codigo-frontend.md) | Design e Padrões de Código do Frontend (100% Funcional, Composição e Convenções `apps/web`) | Aceito | 2026-12-30 |
| [ADR-028](./ADR-028-direcao-visual-home-demo-ilustracoes-svg.md) | Direção Visual (CSS Awards), Home com Demo Interativa (`localStorage`), 15 Ilustrações 2D SVG e Transições | Aceito | 2026-12-30 |

---

## Template para Novos ADRs

Ao tomar uma nova decisão (por exemplo, escolha de ORM, validação ou estratégia de testes E2E), crie um arquivo `ADR-XXX-titulo-curto.md` seguindo a estrutura:

```markdown
# ADR-XXX: Título da Decisão

- **Status:** Proposto | Aceito | Substituído por ADR-YYY | Depreciado
- **Data:** AAAA-MM-DD

## Contexto
Qual problema ou necessidade motivou esta decisão?

## Decisão
O que foi escolhido de forma objetiva?

## Consequências
### Positivas
- ...

### Trade-offs e Pontos de Atenção
- ...

## Valor Didático (Curso)
Que conceito ou habilidade esta decisão permite ensinar aos futuros desenvolvedores?
```
