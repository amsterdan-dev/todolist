# ADR-004: Contrato OpenAPI 3.1 via Huma v2, `ApiProblemDetails` (RFC 9457) e `@hey-api/openapi-ts`

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Com backend em **Go 1.27** e frontend em **TypeScript**, precisamos garantir tipagem ponta a ponta real (rotas, payloads, respostas e códigos de erro) sem manter tipos duplicados manualmente nos dois lados, sem depender de banco ou Firebase para gerar o contrato e respeitando fielmente o comportamento nativo do **Huma v2** para evitar drift no OpenAPI 3.1.

## Decisão
1. **Go 1.27 + Huma v2 (`humachi`) como fonte única da verdade (`OpenAPI 3.1`):**
   - Cada operação registrada via `huma.Register(...)` em grupos `huma.NewGroup(...)` define structs fortemente tipadas com tags JSON Schema, `Errors: []int{...}` explícitos e `DefaultStatus: http.StatusCreated` nos `POST`.
   - **Higiene do contrato OpenAPI 3.1:** configurar sempre **`config.CreateHooks = nil`** e **`config.SchemasPath = ""`** (desabilitando a injeção automática de `"$schema"` e header `Link` pelo `SchemaLinkTransformer` padrão do Huma).
   - **DTOs `PUT` com campos anuláveis reais:** declarar `Description *string \`json:"description"\`` e `DueDate *CivilDate \`json:"dueDate"\`` **sem `,omitempty`** e emitir schema OpenAPI 3.1 nullable explícito (`type: ["string", "null"]`, `format: "date"`) em `*CivilDate` (contornando o issue conhecido de ponteiros com `SchemaProvider` no Huma). O frontend respeita `additionalProperties: false` do Huma enviando apenas campos explícitos do DTO.
   - **Exportação explícita via CLI (`--export-openapi`):** `cmd/api --export-openapi contracts/openapi.json` instancia apenas o router Chi + Huma em memória (100% offline, sem PostgreSQL nem Firebase) e grava `contracts/openapi.json` via `./dev openapi:gen`.
   - **Documentação interativa apenas em `development`:** configurar `config.DocsRenderer = huma.DocsRendererScalar` em `/docs` somente quando `APP_ENV == "development"` (nota: a UI do Scalar carrega assets da CDN no browser em dev, enquanto `--export-openapi` é 100% offline). Fora de `development`, zerar `config.DocsPath = ""`, `config.OpenAPIPath = ""` e `config.SchemasPath = ""`.
2. **Erros tipados em RFC 9457 (`ApiProblemDetails`) respeitando o contrato nativo do Huma v2:**
   - **Validação JSON Schema → HTTP `422 Unprocessable Entity` (`VALIDATION_FAILED`)** com `errors` como array **`[]*huma.ErrorDetail`** (`{ location, message, value }`); JSON malformado e erros de domínio (`INVALID_*`, `*_LIMIT_REACHED`) retornam **HTTP `400 Bad Request`**.
   - **`ApiProblemDetails`** implementa **`huma.StatusError` + `huma.ContentTypeFilter`** (garantindo `Content-Type: application/problem+json`), registrando `huma.NewError` uma única vez no boot (`sync.Once`).
   - **`ApiErrorCode`** implementa **`huma.SchemaProvider`** registrando o enum fechado em `#/components/schemas/ApiErrorCode` (incluindo os códigos de borda `FORBIDDEN`, `UPSTREAM_UNAVAILABLE` e `NOT_READY`) e substituindo o `ErrorModel` padrão para que `@hey-api/openapi-ts` gere o union type completo `ApiErrorCode`.
   - Erros exclusivamente do SDK Firebase no cliente (`FirebaseAuthUiError`, com prefixo `auth/`, ex.: `auth/account-exists-with-different-credential`, `auth/popup-closed-by-user`) e limites exclusivos da Demo local (`DemoLimitError`) permanecem em tipos dedicados no frontend, sem contaminar `ApiErrorCode`.
3. **Cliente TypeScript moderno integrado ao TanStack Query (`@hey-api/openapi-ts`, MIT):**
   - Adotamos **`@hey-api/openapi-ts`** com **`@hey-api/client-fetch`** e o plugin **`@tanstack/react-query`**.
   - Os arquivos gerados vivem em `apps/web/src/shared/api/gen/` (isentos de `lint` e `fmt`) e são expostos por uma fachada pública única em `apps/web/src/shared/api/index.ts`, fornecendo `*Options()` e `*QueryKey()` fortemente tipadas (reutilizadas no SSR e no `WorkspaceRepository`) e erro normalizado **`ApiProblemError extends Error`** (que converte o array `errors` do Huma — ex.: `body.title` → `title` — para `fieldErrors: Record<string, string[]>`).
   - O enum `ApiErrorCode` gerado trava em tempo de compilação `API_ERROR_MESSAGES: Record<ApiErrorCode, string>` em `apps/web/src/shared/lib/error-messages.ts`.
4. **Verificação de sincronia no CI:** o pipeline valida que `contracts/openapi.json` e `apps/web/src/shared/api/gen/` estão 100% sincronizados com a API Go (zero drift).

## Consequências

### Positivas
- Alinhamento 100% fiel ao Huma v2 (`422` + `[]*huma.ErrorDetail` + `ContentTypeFilter`), eliminando drift entre runtime e `contracts/openapi.json`.
- Sem campo `"$schema"` poluindo payloads e sem vazamento de `/openapi.json` ou `/schemas/*` em `staging`/`production`.
- `PUT` limpando `description`/`dueDate` para `null` validado de ponta a ponta no OpenAPI 3.1 e `types.gen.ts`.

### Trade-offs e Pontos de Atenção
- Sempre que uma operação, struct DTO ou `ApiErrorCode` mudar na API Go, é obrigatório rodar `./dev openapi:gen` e commitar `contracts/openapi.json` + `src/shared/api/gen/` no mesmo PR.

## Valor Didático (Curso)
Ensina integração *contract-first* real entre Go e TypeScript sem gambiarras: `Huma v2` (`StatusError`, `ContentTypeFilter`, `SchemaProvider`, `422` RFC 9457), geração de SDK com `@hey-api/openapi-ts` e verificação de drift no CI.
