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
| [ADR-001](./ADR-001-monorepo-hibrido-e-docker-first.md) | Monorepo Híbrido, Docker-First Absoluto, Emulator Local e Dev Container Único | Aceito | 2027-01-01 |
| [ADR-002](./ADR-002-backend-go-chi-e-huma-v2.md) | Backend em Go 1.27 com Chi v5 (`go-chi/chi`) e Huma v2 | Aceito | 2027-01-01 |
| [ADR-003](./ADR-003-frontend-tanstack-start-node-26-base-ui-motion.md) | Frontend em Node 26 LTS com TanStack Start, Query, Base UI e Motion | Aceito | 2027-01-01 |
| [ADR-004](./ADR-004-contrato-openapi-3-1-e-cliente-tipado.md) | Contrato OpenAPI 3.1 via Huma v2, `ApiProblemDetails` (RFC 9457) e `@hey-api/openapi-ts` | Aceito | 2027-01-01 |
| [ADR-005](./ADR-005-autenticacao-firebase-auth-e-proxy-same-origin.md) | Autenticação com Firebase Auth, Session Cookie `HttpOnly`, Emulator Docker e Proxy Same-Origin | Aceito | 2027-01-01 |
| [ADR-006](./ADR-006-postgresql-neon-pgx-sqlc-e-goose.md) | Persistência com PostgreSQL 18 / Neon, `pgx/v5`, `sqlc` e Migrations `goose` | Aceito | 2027-01-01 |
| [ADR-007](./ADR-007-arquitetura-clean-vertical-slices-feature-based.md) | Clean Architecture, Feature-Based e DDD Irrestritos (Backend Go e Frontend TS) | Aceito | 2027-01-01 |
| [ADR-008](./ADR-008-modelo-dominio-list-task-e-reordenacao.md) | Modelo DDD Completo (`User`/`TodoList`/`TodoTask`), Bounded Contexts, `Rehydrate` e Decisão sobre Domain Events | Aceito | 2027-01-01 |
| [ADR-009](./ADR-009-politica-open-source-first-e-finops.md) | Política Open-Source-First, Fallback Gratuito e FinOps (Cloud Run + Neon + Firebase) | Aceito | 2027-01-01 |
| [ADR-010](./ADR-010-qualidade-guardioes-golangci-lint-e-vite-plus.md) | Qualidade Automatizada, 15 Regras `depguard` (`golangci-lint` v2), 20 Regras `dependency-cruiser`, Fitness Functions e Mutação | Aceito | 2027-01-01 |
| [ADR-011](./ADR-011-design-e-padroes-codigo-backend-go.md) | Design e Padrões de Código do Backend em Go 1.27 (Clean Arch + DDD + `tx.Transactor`) | Aceito | 2027-01-01 |
| [ADR-012](./ADR-012-design-e-padroes-codigo-frontend.md) | Design e Padrões de Código do Frontend (DDD Funcional, Portas Segregadas e Composition Root `src/app/`) | Aceito | 2027-01-01 |
| [ADR-013](./ADR-013-direcao-visual-home-demo-ilustracoes-svg.md) | Direção Visual (*CSS Awards*), Home em 3 Partes com Demo (`localStorage`) e 15 Ilustrações 2D SVG | Aceito | 2027-01-01 |
| [ADR-014](./ADR-014-observabilidade-slog-healthchecks-e-shutdown.md) | Observabilidade com `log/slog`, Sondas de Saúde, Rate Limit e Graceful Shutdown | Aceito | 2027-01-01 |
| [ADR-015](./ADR-015-estrategia-testes-go-e-vitest-projects.md) | Estratégia Completa de Testes e Mutation Testing Multi-Camada (`gremlins`, `StrykerJS` e Vitest Projects) | Aceito | 2027-01-01 |
| [ADR-016](./ADR-016-ci-cd-ghcr-e-google-cloud-run.md) | CI/CD no GitHub Actions, Jobs de Mutação, GHCR, Homologação (`staging`) e Promoção Imutável no Google Cloud Run | Aceito | 2027-01-01 |
| [ADR-017](./ADR-017-fluxo-git-idioma-seed-e-glossario.md) | Fluxo Git (Ruleset + Squash Merge), Idioma do Código, Glossário e Seed Seguro | Aceito | 2027-01-01 |
| [ADR-018](./ADR-018-documentacao-continua-e-didatica.md) | Documentação Contínua, Plano Didático em 3 Ciclos e Execução em 15 Subetapas Sem Retrabalho | Aceito | 2027-01-01 |

---

## Template para Novos ADRs

Ao tomar uma nova decisão técnica, crie um arquivo `ADR-XXX-titulo-curto.md` seguindo a estrutura:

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
