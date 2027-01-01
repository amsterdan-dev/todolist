# ADR-004: Contrato OpenAPI 3.1 via Huma v2, `ApiProblemDetails` (RFC 9457) e `@hey-api/openapi-ts`

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Com backend em **Go 1.27** e frontend em **TypeScript**, precisamos garantir tipagem ponta a ponta real (rotas, payloads, respostas e códigos de erro) sem manter tipos duplicados manualmente nos dois lados, sem depender de banco ou Firebase para gerar o contrato e sem deixar DTOs OpenAPI vazarem para as camadas `domain/` ou `application/`/`usecase/` (respeitando Clean Architecture e DDD).

## Decisão
1. **Go 1.27 + Huma v2 (`humachi`) como fonte única da verdade (`OpenAPI 3.1`):**
   - Cada operação registrada via `huma.Register(...)` em grupos `huma.NewGroup(...)` em `internal/features/*/infra/http/` define structs DTO fortemente tipadas com tags JSON Schema, `Errors: []int{...}` explícitos e `DefaultStatus: http.StatusCreated` nos `POST`.
   - **Higiene do contrato OpenAPI 3.1:** configurar sempre **`config.CreateHooks = nil`** e **`config.SchemasPath = ""`** (desabilitando a injeção automática de `"$schema"` e header `Link` pelo `SchemaLinkTransformer` padrão do Huma).
   - **DTOs `PUT` com campos anuláveis reais e domínio puro:** declarar `Description *string \`json:"description"\`` e `DueDate *httpapi.CivilDateDTO \`json:"dueDate"\`` **sem `,omitempty`**; **`httpapi.CivilDateDTO`** emite schema OpenAPI 3.1 nullable explícito (`type: ["string", "null"]`, `format: "date"`), mantendo **`tasksdomain.CivilDate`** 100% puro (zero Huma/JSON). O frontend respeita `additionalProperties: false` do Huma enviando apenas campos explícitos do DTO em seus mappers `infra/`.
   - **Exportação explícita via CLI (`--export-openapi`):** `cmd/api --export-openapi contracts/openapi.json` instancia apenas o router Chi + Huma em memória (100% offline, sem PostgreSQL nem Firebase) e grava `contracts/openapi.json` via `./dev openapi:gen`.
   - **Documentação interativa apenas em `development`:** configurar `config.DocsRenderer = huma.DocsRendererScalar` em `/docs` somente quando `APP_ENV == "development"` (nota: a UI do Scalar carrega assets da CDN no browser em dev, enquanto `--export-openapi` é 100% offline). Fora de `development`, zerar `config.DocsPath = ""`, `config.OpenAPIPath = ""` e `config.SchemasPath = ""`.
2. **Erros tipados em RFC 9457 (`ApiProblemDetails`) e Catálogo Fechado no Composition Root:**
   - **Validação JSON Schema → HTTP `422 Unprocessable Entity` (`VALIDATION_FAILED`)** com `errors` como array **`[]*huma.ErrorDetail`** (`{ location, message, value }`); JSON malformado e erros de domínio (`domainerr.KindInvalidInput`: `INVALID_*`, `*_LIMIT_REACHED`) retornam **HTTP `400 Bad Request`**.
   - **Domínio sem HTTP status:** `internal/shared/domainerr.Error` carrega apenas `{Code, Kind, Message}` (`KindInvalidInput`, `KindUnauthenticated`, `KindForbidden`, `KindNotFound`, `KindUnavailable`); **`internal/platform/httpapi.MapDomainError`** mapeia `Kind` de forma exaustiva (`exhaustive` no `golangci-lint`) para `400`/`401`/`403`/`404`/`503` em **`ApiProblemDetails`** (`huma.StatusError` + `huma.ContentTypeFilter` garantindo `application/problem+json`, registrando `huma.NewError` uma única vez com `sync.Once`).
   - **Catálogo fechado `ApiErrorCode` em `internal/app/error_catalog.go`:** agrega deterministamente `domainerr.BaseErrorCodes()` + `authdomain.ErrorCodes()` + `listsdomain.ErrorCodes()` + `tasksdomain.ErrorCodes()` + `httpapi.EdgeErrorCodes()` (`VALIDATION_FAILED`, `TOO_MANY_REQUESTS`, `FORBIDDEN`, `METHOD_NOT_ALLOWED`, `PAYLOAD_TOO_LARGE`, `UPSTREAM_UNAVAILABLE`, `NOT_READY`, `INTERNAL_SERVER_ERROR`), registrado via `huma.SchemaProvider` em `#/components/schemas/ApiErrorCode` e verificado em teste arquitetural (`TestApiErrorCodeCatalogComplete`).
   - **Compatibilidade *expand-and-contract* em 2 releases (DTOs Huma + Frontend):** como o Huma aplica `additionalProperties: false`, mudanças em payloads durante a janela entre deploy da `api` e do `web` devem manter campos antigos aceitos por 1 release antes de removê-los; no frontend, `resolveErrorMessage` (`src/shared/i18n/resolve-error-message.ts`) fornece fallback seguro em runtime para qualquer `ApiErrorCode` desconhecido vindo de uma versão mais nova da API.
   - Erros exclusivamente do SDK Firebase no cliente são traduzidos pela ACL `features/auth/infra/firebase-error-mapper.ts` para `AuthErrorCode` ubíquos (sem prefixo `auth/`), e limites exclusivos da Demo vivem em `features/demo/domain/demo-policy.ts` (`DemoLimitErrorCode`), sem contaminar `ApiErrorCode`.
3. **Cliente TypeScript (`@hey-api/openapi-ts`, MIT) encapsulado atrás de ACLs:**
   - Adotamos **`@hey-api/openapi-ts`** com **`@hey-api/client-fetch`** gerando `apps/web/src/shared/api/gen/` (isento de `lint`, `fmt` e `StrykerJS`) e exposto por fachada única em `apps/web/src/shared/api/index.ts`, acompanhado do erro normalizado **`ApiProblemError`** (`fieldErrors: Record<string, string[]>` extraído de `[]*huma.ErrorDetail`).
   - **Regra Clean Arch / DDD no Frontend:** `src/shared/api/` é consumido **exclusivamente por `src/features/*/infra/` e `src/app/`** (travado por `only-infra-and-app-consume-shared-api` no `dependency-cruiser`). A camada `features/*/application/` define suas próprias `*QueryKeys` e `*QueryOptions(repo)` sobre modelos de domínio — eliminando vazamento de DTOs/keys OpenAPI e mantendo o mesmo cache entre SSR, app autenticado e Demo!
   - **Trava de compilação pt-BR em `apps/web/src/app/error-catalog.ts`:** agrega `shared/i18n/common-error-messages.ts` + `features/{auth,lists,tasks}/ui/*-error-messages.ts` com **`satisfies Record<ApiErrorCode, string>`**, garantindo em compilação que nenhum `ApiErrorCode` do OpenAPI fique sem mensagem amigável.
4. **Verificação de sincronia no CI:** o pipeline valida que `contracts/openapi.json` e `apps/web/src/shared/api/gen/` estão 100% sincronizados com a API Go (zero drift).

## Consequências

### Positivas
- Alinhamento 100% fiel ao Huma v2 (`422` + `[]*huma.ErrorDetail` + `ContentTypeFilter`) sem acoplar `domain/` ou `usecase/` ao OpenAPI/HTTP.
- ACLs em `features/*/infra/` isolam mudanças de payload HTTP da UI e permitem trocar HTTP por `DemoWorkspaceStore` sem mudar hooks nem componentes.
- Catálogo fechado `ApiErrorCode` validado em compilação no Go (`TestApiErrorCodeCatalogComplete`) e no TypeScript (`satisfies Record<ApiErrorCode, string>`).

### Trade-offs e Pontos de Atenção
- Sempre que uma operação, struct DTO ou `ApiErrorCode` mudar na API Go, é obrigatório rodar `./dev openapi:gen` e commitar `contracts/openapi.json` + `src/shared/api/gen/` + tradução em `features/*/ui/*-error-messages.ts` (ou `common-error-messages.ts`) no mesmo PR.

## Valor Didático (Curso)
Ensina integração *contract-first* aliada à Clean Architecture: `Huma v2` (`StatusError`, `ContentTypeFilter`, `SchemaProvider`, `CivilDateDTO`, `422` RFC 9457), geração de SDK com `@hey-api/openapi-ts` atrás de Anti-Corruption Layers e verificação de drift no CI.
