# ADR-007: Deploy da Aplicação e do Banco de Dados na Railway

- **Status:** Aceito
- **Data:** 2026-12-29

> **Nota de evolução:** Evoluído por [ADR-023](./ADR-023-value-objects-seletivos-stryker-e-cd-ghcr-railway.md) (publicação via GHCR), [ADR-024](./ADR-024-ambiente-homologacao-staging-e-promocao-producao.md) (ambientes `staging` + `production` no Railway Hobby Plan do mantenedor) e [ADR-025](./ADR-025-politica-open-source-first.md) (Perfil Curso \$0 na Railway Free com 1 ambiente + Coolify como exit strategy open source).

## Contexto
O projeto será colocado em produção real e também servirá de curso didático. Precisamos de uma plataforma de deploy que suporte nativamente builds baseados em Docker, múltiplos serviços a partir de um monorepo e banco de dados PostgreSQL gerenciado, sem exigir administração complexa de infraestrutura (como Kubernetes ou provisionamento manual de VMs).

## Decisão
Realizar o deploy completo do projeto — serviços de frontend, backend e banco de dados **PostgreSQL** — na **Railway**.

## Consequências

### Positivas
- Suporte nativo a Dockerfiles, alinhando perfeitamente com a regra Docker-first ([ADR-005](./ADR-005-docker-first-dev-e-prod.md)).
- Banco de dados PostgreSQL gerenciado no mesmo projeto, com rede privada integrada entre serviços.
- Curva de aprendizado amigável para alunos do curso colocarem uma aplicação fullstack real no ar.

### Trade-offs e Pontos de Atenção
- O deploy a partir do monorepo foi posteriormente padronizado via imagens prontas no **GHCR** (`cd.yml` + `promote.yml`, substituindo builds diretos com Watch Paths na Railway) — ver [ADR-023](./ADR-023-value-objects-seletivos-stryker-e-cd-ghcr-railway.md) e [ADR-024](./ADR-024-ambiente-homologacao-staging-e-promocao-producao.md).
- Migrations em produção (`node dist/db/migrate.js`) e domínios/cookies do Better Auth (via Proxy Same-Origin) exigem validação no smoke test antes do deploy.

## Valor Didático (Curso)
Fecha o ciclo completo de engenharia de software no curso: os alunos aprendem não só a rodar o projeto localmente, mas a publicar containers e banco de dados em produção com segurança, variáveis de ambiente e migrations.
