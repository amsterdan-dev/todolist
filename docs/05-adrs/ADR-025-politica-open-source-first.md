# ADR-025: Política Open-Source-First (com Fallback Gratuito)

- **Status:** Aceito
- **Data:** 2026-12-30

## Contexto
Como o projeto é ao mesmo tempo um aplicativo em produção sustentável e a base de um **curso didático acessível para futuros desenvolvedores**, qualquer dependência paga ou fechada cria barreira financeira para alunos, risco de *vendor lock-in* e perda de transparência técnica.

## Decisão
Adotar a política **Open-Source-First** como regra inviolável em todo o projeto:

1. **Bibliotecas, frameworks, runtimes e ferramentas de código:** devem ser **100% open source** (preferencialmente MIT, Apache-2.0, ISC ou PostgreSQL). Todas as 20 bibliotecas da stack (incluindo `vite-plus` MIT, `@base-ui/react` MIT, Motion core MIT e Scalar core MIT) foram auditadas e aprovadas. **Fica expressamente proibido** adotar add-ons ou recursos comerciais pagos como **Motion+** ou **Scalar Cloud/Enterprise**.
2. **Ferramentas de host (runtime de containers e IDE):**
   - **Containers:** documentar opções open source por sistema operacional — **Docker Engine** (Linux), **Colima** (macOS) e **Rancher Desktop / Podman Desktop** (macOS/Windows) — evitando dependência obrigatória do **Docker Desktop** (proprietário/pago em empresas grandes).
   - **IDE com Dev Containers:** posicionar **Zed** (open source) como IDE OSS principal e **VS Code** como fallback gratuito.
3. **Serviços e plataformas de nuvem (Git/CI e Hospedagem):**
   - **GitHub + Actions + GHCR + Rulesets + Environments:** fallback gratuito adotado com **repositório público** (onde todos esses recursos são \$0).
   - **Railway + Exit Strategy:** o mantenedor utiliza seu **Railway Hobby Plan** (~US\$ 5–12/mês) para rodar `staging` + `production`; para alunos do curso, garantimos o **Perfil Curso (\$0, sem cartão)** com 1 ambiente único na Railway Free (`web` + `api` + `postgres` = 3 serviços + 1 volume) + `--profile prod` local; e mantemos **Coolify (Apache-2.0)** como *exit strategy* 100% open source para 2 ambientes em VPS própria.
4. **Proibição de dependências comerciais obrigatórias:** nenhuma funcionalidade da v1 pode exigir licença paga ou cartão de crédito obrigatório para rodar em Docker local ou acompanhar o curso.

## Consequências

### Positivas
- Barreira financeira zero para alunos acompanharem o curso e rodarem o projeto integralmente no Docker.
- Transparência total de código, menor *vendor lock-in* e longevidade para manutenção futura.
- Obriga a auditar limites de planos gratuitos (como Railway, GitHub Actions, GitHub Rulesets em repos públicos vs. privados e GHCR) antes da implementação.

### Trade-offs e Pontos de Atenção
- Os limites gratuitos dos serviços proprietários adotados (**GitHub** em repo público e **Railway Free** com 3 serviços + 1 volume) já foram auditados e documentados nos três perfis FinOps de [`04-ambiente-docker-e-deploy.md`](../04-ambiente-docker-e-deploy.md), devendo ser revalidados caso alguma plataforma altere seus termos.
- Ferramentas open source de ponta exigem conferência periódica de licença antes de instalar qualquer novo pacote (`pnpm add`).

## Valor Didático (Curso)
Ensina consciência de licenciamento open source, avaliação de custos em nuvem (*FinOps*) e prevenção de *vendor lock-in* em projetos reais.
