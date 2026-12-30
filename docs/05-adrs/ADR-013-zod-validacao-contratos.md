# ADR-013: Zod para Validação de Contratos oRPC e Runtime

- **Status:** Aceito
- **Data:** 2026-12-29

## Contexto
Como o TypeScript valida tipos apenas em tempo de compilação, precisamos de uma biblioteca de validação em tempo de execução compatível com **Standard Schema** para definir inputs, outputs e erros dos contratos do **oRPC** (`packages/contracts`), além de validar variáveis de ambiente e entradas de formulários.

## Decisão
Adotar **Zod v4** como biblioteca padrão de validação em tempo de execução em todo o monorepo (garantindo interoperabilidade plena com `@orpc/zod` e `better-auth`):
- **`packages/contracts`:** definição dos schemas de entrada, saída e erros das procedures `@orpc/contract` (convertendo falhas `ValidationError` via `onError` para `VALIDATION_FAILED` com `details`).
- **`apps/api`:** validação de variáveis de ambiente (`shared/infra/env/`, incluindo `BETTER_AUTH_SECRET >= 32` e pareamento obrigatório de credenciais OAuth).
- **`apps/web`:** reutilização dos mesmos schemas compartilhados para validação dos formulários (`<Field>` + Zod).

## Consequências

### Positivas
- Integração nativa via Standard Schema com `@orpc/contract` e inferência automática de tipos TypeScript.
- Ecossistema maduro, amplamente conhecido no mercado e excelente para o curso didático.
- Reaproveitamento de regras de validação de borda entre cliente e servidor sem duplicação.

### Trade-offs e Pontos de Atenção
- Validação com Zod fica nas fronteiras (contratos oRPC, env, formulários); as invariantes de negócio continuam garantidas pelas entidades em `domain/` (Clean Architecture), sem acoplar `domain/` ao Zod.

## Valor Didático (Curso)
Mostra na prática a diferença entre validação de formato na borda da aplicação (Zod + contratos oRPC) e validação de invariantes de domínio nas entidades puras.
