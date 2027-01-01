# ADR-004: Contrato OpenAPI 3.1 via Huma v2, `ApiProblemDetails` (RFC 9457) e `@hey-api/openapi-ts`

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Com backend em **Go 1.27** e frontend em **TypeScript**, precisamos garantir tipagem ponta a ponta real (rotas, payloads, respostas e códigos de erro) sem manter tipos duplicados manualmente nos dois lados, sem depender de banco ou Firebase para gerar o contrato e usando apenas bibliotecas ativas e open source.

## Decisão
1. **Go 1.27 + Huma v2 (`humachi`) como fonte única da verdade (`OpenAPI 3.1`):**
   - Cada operação registrada via `huma.Register(...)` sobre o `chi.Mux` define structs fortemente tipadas de entrada e saída com tags de validação JSON Schema (`minLength`, `maxLength`, `enum`, `format:"date"`), gerando automaticamente o documento **`contracts/openapi.json`** em **OpenAPI 3.1**.
   - **Exportação explícita via CLI (`--export-openapi`):** `cmd/api --export-openapi contracts/openapi.json` instancia apenas o router Chi + Huma em memória (sem conectar ao PostgreSQL nem ao Firebase) e grava `contracts/openapi.json` de forma determinística via `./dev openapi:gen`.
   - Em desenvolvimento (`APP_ENV == "development"`), a API expõe documentação interativa **Scalar** em **`/docs`** (configurada nativamente via `Huma` `DocsPath` + Scalar CDN/asset) — desabilitada em `staging` e `production`.
2. **Erros tipados em RFC 9457 (`ApiProblemDetails`) com `ApiErrorCode` no OpenAPI:**
   - Huma v2 já utiliza **RFC 9457 (`application/problem+json`)** nativamente. Customizamos `huma.NewError` para emitir **`ApiProblemDetails`** expondo explicitamente o campo tipado **`code` (enum fechado `ApiErrorCode`)** e `errors` por campo em `400 VALIDATION_FAILED`.
   - Erros exclusivamente do SDK Firebase no cliente (`FirebaseAuthUiError`, ex.: `account-exists-with-different-credential`, `popup-closed-by-user`) e limites exclusivos da Demo local (`DemoLimitError`) permanecem em tipos dedicados no frontend, sem contaminar o enum fechado `ApiErrorCode` (`UPPER_SNAKE_CASE`).
3. **Cliente TypeScript moderno integrado ao TanStack Query (`@hey-api/openapi-ts`, MIT):**
   - Adotamos **`@hey-api/openapi-ts`** com **`@hey-api/client-fetch`** e o plugin **`@tanstack/react-query`**.
   - Os arquivos gerados vivem em `apps/web/src/shared/api/gen/` (isentos de `vp lint`) e são expostos por uma fachada pública única em `apps/web/src/shared/api/index.ts`, fornecendo `*Options()` prontos para `ensureQueryData` no SSR, `*QueryKey()` fortemente tipadas (sem tuplas de strings mágicas) e erro normalizado **`ApiProblemError extends Error`**.
   - O enum `ApiErrorCode` gerado trava em tempo de compilação o dicionário pt-BR `API_ERROR_MESSAGES: Record<ApiErrorCode, string>` em `apps/web/src/shared/lib/error-messages.ts`.
4. **Verificação de sincronia no CI:** o pipeline valida que `contracts/openapi.json` e `apps/web/src/shared/api/gen/` estão 100% sincronizados com o código Go da API (zero drift).

## Consequências

### Positivas
- Tipagem ponta a ponta real entre Go e TypeScript com geração de contrato em milissegundos e sem banco de dados ativo.
- RFC 9457 + JSON Schema nativos do Huma eliminam anotações de comentário Swagger manuais.
- Query keys e `queryOptions` gerados tornam prefetch SSR e invalidações seguros contra typos.

### Trade-offs e Pontos de Atenção
- Sempre que uma operação, struct DTO ou `ApiErrorCode` mudar na API Go, é obrigatório rodar `./dev openapi:gen` e commitar `contracts/openapi.json` + `src/shared/api/gen/` no mesmo PR.

## Valor Didático (Curso)
Ensina integração *contract-first* real entre Go e TypeScript: OpenAPI 3.1 gerado por código com `Huma v2` sobre `chi`, RFC 9457 `ApiProblemDetails`, geração de SDK com `@hey-api/openapi-ts` e verificação de drift no CI.
