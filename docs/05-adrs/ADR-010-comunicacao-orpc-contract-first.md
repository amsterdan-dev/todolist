# ADR-010: Comunicação Frontend ↔ Backend com oRPC (Contract-First)

- **Status:** Aceito
- **Data:** 2026-12-29

> **Nota de evolução:** Parcialmente detalhado por [ADR-013](./ADR-013-zod-validacao-contratos.md) (Zod v4), [ADR-014](./ADR-014-tanstack-query-orpc.md) (`@orpc/tanstack-query`) e [ADR-015](./ADR-015-autenticacao-better-auth-e-proxy-same-origin.md) (Proxy Same-Origin).

## Contexto
Como o projeto é **TypeScript end-to-end** em um monorepo com frontend (**TanStack Start**) e backend (**Fastify**) separados, precisamos de uma camada de comunicação que garanta segurança de tipos ponta a ponta entre cliente e servidor, validação confiável em tempo de execução e integração limpa com a arquitetura Clean Architecture.

## Decisão
Adotar **oRPC v1 estável (`^1.x`)** (`@orpc/contract`, `@orpc/server/fastify`, `@orpc/client`, `@orpc/tanstack-query`) como camada oficial de comunicação entre frontend e backend, no modelo **Contract-First**:

- **Contrato compartilhado (`packages/contracts`):** define inputs, outputs, o erro base **`VALIDATION_FAILED: { status: 400 }`** e os códigos de erro de domínio via `.errors(...)` usando `@orpc/contract ^1.x` + **Zod v4** ([ADR-013](./ADR-013-zod-validacao-contratos.md)), exportando `ApiErrorCode` para tipar traduções pt-BR no frontend sem depender de Fastify ou React.
- **Servidor (`apps/api`):** integra o oRPC ao Fastify por meio de `@orpc/server/fastify` (`RPCHandler` em `/rpc/*`), encapsulado em **plugin Fastify separado** do plugin de `/api/auth/*` (evitando conflito entre `addContentTypeParser('*')` e o body parser do Better Auth), com limite de payload e conversão de `ValidationError` para `VALIDATION_FAILED` (`400`) via `onError`.
- **Cliente (`apps/web`):** consome o contrato com `@orpc/client` + `@orpc/tanstack-query` ([ADR-014](./ADR-014-tanstack-query-orpc.md)), com `QueryClient` por requisição SSR.
- **OpenAPI em dev:** expõe `OpenAPIHandler` + Scalar em `/docs` exclusivamente quando `APP_ENV === 'development'` ([ADR-017](./ADR-017-ui-v1-tailwind-tema-motion-reorder-e-openapi-dev.md)).
- **Contingência registrada:** **tRPC** permanece documentado apenas como fallback caso surja algum bloqueio imprevisto durante o setup.

## Consequências

### Positivas
- Tipagem end-to-end real entre `apps/web` e `apps/api` sem geração manual de código e sem acoplar o frontend às dependências internas do backend (graças ao pacote `packages/contracts`).
- Encaixe natural com Clean Architecture: o contrato oRPC atua na fronteira externa (`infra/http/`), mantendo `domain/` e `app/` independentes do protocolo de transporte.
- Compatibilidade nativa com **Standard Schema** (Zod v4) e documentação **OpenAPI** interativa gerada a partir do mesmo contrato em desenvolvimento.
- Coexistência limpa com **Better Auth** (Better Auth serve `/api/auth/*` em plugin separado no Fastify; oRPC resolve a sessão no contexto das procedures em `/rpc/*`).

### Trade-offs e Pontos de Atenção
- Em Fastify, atenção ao tratamento de `reply.sent = true` e parsers de content-type ao delegar requisições para o `RPCHandler` do `@orpc/server/fastify`.
- Cookies de sessão e CORS/proxy entre TanStack Start (SSR + browser) e Fastify precisam ser alinhados para que o cliente oRPC envie credenciais corretamente em dev (Docker) e produção (Railway).

## Valor Didático (Curso)
Ensina o conceito de **desenvolvimento orientado a contratos (Contract-First)** e RPC tipado de ponta a ponta em monorepos TypeScript, mostrando como manter contratos compartilhados limpos sem vazar infraestrutura entre frontend e backend.
