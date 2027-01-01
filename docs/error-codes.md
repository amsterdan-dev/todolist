# Catálogo de Códigos de Erro da API

Cada erro possui um código estável em `UPPER_SNAKE_CASE` ([ADR-004](./05-adrs/ADR-004-contrato-openapi-3-1-e-cliente-tipado.md), [ADR-011](./05-adrs/ADR-011-design-e-padroes-codigo-backend-go.md) e [ADR-012](./05-adrs/ADR-012-design-e-padroes-codigo-frontend.md)). O frontend e qualquer cliente devem decidir comportamentos e mensagens traduzidas sempre pelo **`code`**, nunca pelo texto técnico da mensagem.

No backend **Go 1.27 + Huma v2**, os pacotes `internal/shared/domainerr` e `internal/features/{auth,lists,tasks}/domain/errors.go` emitem `domainerr.Error{Code, Kind, Message}` (sem status HTTP). O mapeador exaustivo `internal/platform/httpapi.MapDomainError` converte `Kind` para **`ApiProblemDetails`** (RFC 9457, `application/problem+json` via `huma.ContentTypeFilter`), expondo o enum fechado **`ApiErrorCode`** agregado em **`internal/app/error_catalog.go`** (verificado por `TestApiErrorCodeCatalogComplete`) e, em **`422 VALIDATION_FAILED`**, o array **`errors` (`[]*huma.ErrorDetail`)** normalizado para `fieldErrors: Record<string, string[]>` em `ApiProblemError`. No frontend, **`apps/web/src/app/error-catalog.ts`** agrega `src/shared/i18n/common-error-messages.ts` + `src/features/{auth,lists,tasks}/ui/*-error-messages.ts` travados em compilação com **`satisfies Record<ApiErrorCode, string>`**.

> **Separação limpa de contratos:** erros do **Firebase Web SDK** no browser são traduzidos pela ACL `features/auth/infra/firebase-error-mapper.ts` para `AuthErrorCode` ubíquos (Seção 5), e limites exclusivos da **Demo** vivem em `features/demo/domain/demo-policy.ts` (`DemoLimitErrorCode`, Seção 6), mantendo `ApiErrorCode` 100% fiel a `contracts/openapi.json`.

---

## 1. Domínio — Shared Kernel (`internal/shared/domainerr` & `internal/shared/domainid`)

| Código (`ApiErrorCode`) | Retorno / Origem | `domainerr.Kind` | Quando acontece | HTTP |
| --- | --- | :---: | --- | :---: |
| `INVALID_ID` | `internal/shared/domainid` (`ListID` / `TaskID`) | `KindInvalidInput` | Identificador UUID vazio (`uuid.Nil`) ou inválido | 400 |
| `INVALID_USER_ID` | `internal/shared/domainid` (`UserID`) | `KindInvalidInput` | Identificador de usuário (`userID`) vazio ou > 128 chars | 400 |
| `INVALID_POSITION` | `listsdomain` / `tasksdomain` (`Position`) | `KindInvalidInput` | Posição negativa (`< 0`) | 400 |

---

## 2. Domínio — Autenticação (`internal/features/auth/domain/errors.go`)

| Código (`ApiErrorCode`) | Retorno / Origem | `domainerr.Kind` | Quando acontece | HTTP |
| --- | --- | :---: | --- | :---: |
| `INVALID_EMAIL` | `authdomain.ParseEmail` | `KindInvalidInput` | E-mail vazio, formato inválido ou > 320 chars | 400 |
| `INVALID_DISPLAY_NAME` | `authdomain.NewDisplayName` | `KindInvalidInput` | Nome de exibição vazio após trim ou > 80 runas UTF-8 | 400 |
| `INVALID_AUTH_TOKEN` | `authdomain.ValidateForSession` / `authfirebase` | `KindUnauthenticated` | `idToken` Firebase inválido, expirado, sem e-mail ou `auth_time > 5 min` | 401 |
| `EMAIL_NOT_VERIFIED` | `authdomain.ValidateForSession` (`google.com`) | `KindForbidden` | Conta Google sem `email_verified == true` | 403 |
| `UNAUTHORIZED` | `authuc.AuthenticateSession` / `GetCurrentUser` | `KindUnauthenticated` | Cookie `todolist_session` ausente, inválido, expirado, revogado ou usuário inexistente | 401 |

---

## 3. Domínio — Listas (`internal/features/lists/domain/errors.go`)

| Código (`ApiErrorCode`) | Retorno / Origem | `domainerr.Kind` | Quando acontece | HTTP |
| --- | --- | :---: | --- | :---: |
| `INVALID_LIST_TITLE` | `listsdomain.NewTitle` | `KindInvalidInput` | Título vazio após `TrimSpace` ou fora de 1 a 80 runas UTF-8 | 400 |
| `INVALID_LIST_COLOR` | `listsdomain.ParseColor` | `KindInvalidInput` | Cor fora da paleta fechada (`slate`, `blue`, `emerald`, `amber`, `rose`, `violet`) | 400 |
| `INVALID_LIST_ILLUSTRATION` | `listsdomain.ParseIllustration` | `KindInvalidInput` | Ilustração fora das 15 opções SVG 2D permitidas | 400 |
| `LIST_LIMIT_REACHED` | `listsdomain.EnsureWithinLimit` | `KindInvalidInput` | Usuário atingiu o teto de **200 listas** (coerente com `ReorderLists`) | 400 |
| `LIST_NOT_FOUND` | `listsuc` / `tasksuc` / FK `23503` | `KindNotFound` | Lista inexistente ou pertencente a outro usuário (anti-enumeração `404`) | 404 |
| `INVALID_LIST_REORDER` | `listsdomain.BuildReorderPlan` | `KindInvalidInput` | Lista de IDs contém duplicatas, IDs ausentes, excede 200 ou contém IDs fora do usuário | 400 |

---

## 4. Domínio — Tarefas (`internal/features/tasks/domain/errors.go`)

*(Nota: datas `YYYY-MM-DD` malformadas no JSON falham no Huma como `422 VALIDATION_FAILED`, enquanto violações no parser puro de domínio retornam `400 INVALID_TASK_DUE_DATE`.)*

| Código (`ApiErrorCode`) | Retorno / Origem | `domainerr.Kind` | Quando acontece | HTTP |
| --- | --- | :---: | --- | :---: |
| `INVALID_TASK_TITLE` | `tasksdomain.NewTitle` | `KindInvalidInput` | Título vazio após `TrimSpace` ou fora de 1 a 160 runas UTF-8 | 400 |
| `INVALID_TASK_DESCRIPTION` | `tasksdomain.NewDescription` | `KindInvalidInput` | Descrição excede 1.000 runas UTF-8 após `TrimSpace` | 400 |
| `INVALID_TASK_PRIORITY` | `tasksdomain.ParsePriority` | `KindInvalidInput` | Prioridade fora de `low`, `medium` ou `high` | 400 |
| `INVALID_TASK_STATUS` | `tasksdomain.ParseStatus` / `RehydrateTodoTask` | `KindInvalidInput` | Status fora de `pending`/`completed` ou invariante `completed <=> completedAt != nil` violada | 400 |
| `INVALID_TASK_DUE_DATE` | `tasksdomain.ParseCivilDate` | `KindInvalidInput` | Data civil inválida (ex.: mês/dia impossível) | 400 |
| `TASK_LIMIT_REACHED` | `tasksdomain.EnsureWithinLimit` | `KindInvalidInput` | Lista atingiu o teto de **500 tarefas** (coerente com `ReorderTasks`) | 400 |
| `TASK_NOT_FOUND` | `tasksuc` | `KindNotFound` | Tarefa inexistente ou pertencente a lista de outro usuário (anti-enumeração `404`) | 404 |
| `INVALID_TASK_REORDER` | `tasksdomain.BuildReorderPlan` | `KindInvalidInput` | Lista de IDs contém duplicatas, IDs ausentes, excede 500 ou contém IDs fora da lista alvo | 400 |

---

## 5. Borda HTTP e Infraestrutura (`internal/platform/httpapi.EdgeErrorCodes`)

| Código (`ApiErrorCode`) | Origem | Quando acontece | HTTP |
| --- | --- | --- | :---: |
| `VALIDATION_FAILED` | Huma v2 JSON Schema (`422`) / JSON malformado (`400`) | Payload, JSON, `CivilDateDTO`, query param ou parâmetro de rota fora do contrato esperado (com array `errors` por campo) | 422 / 400 |
| `FORBIDDEN` | Proxy Same-Origin (`src/shared/server/csrf-guard.ts`) | Requisição não-segura em `/api/*` com `Origin` ausente/divergente/`null`, `Sec-Fetch-Site` inválido ou `Content-Type`/body bloqueado | 403 |
| `METHOD_NOT_ALLOWED` | Proxy Same-Origin / Huma v2 | Método HTTP fora da allowlist (`GET`, `POST`, `PUT`, `DELETE`) | 405 |
| `PAYLOAD_TOO_LARGE` | Proxy Same-Origin (`> 64 KiB`) / Huma `MaxBodyBytes` | Corpo da requisição excede o limite de `64 KiB` (proteção anti-OOM no proxy e na API) | 413 |
| `TOO_MANY_REQUESTS` | `go-chi/httprate` (`pre-auth`/IP `/64`, `auth`/IP `/64`, `api`/`authctx.UserID`) | Excesso de requisições na janela configurada (inclui header `Retry-After`) | 429 |
| `UPSTREAM_UNAVAILABLE` | `SameOriginProxy` (`502/503/504`) / `authfirebase` (`6s`) / queda do Neon (`Retry-After: 5`) | Falha de rede, timeout do Firebase Auth (`6s`) ou indisponibilidade/wake-up do PostgreSQL/Neon (`08*`, `57P01`, `57P03`, `53300`) — sem deslogar usuário | 502 / 503 / 504 |
| `NOT_READY` | `GET /health/ready` | Banco PostgreSQL / Neon não responde ao `pool.Ping(ctx)` dentro do timeout (`10s`) | 503 |
| `INTERNAL_SERVER_ERROR` | Middleware de recovery / erro inesperado | Falha inesperada; detalhes vão apenas para o log estruturado `log/slog` | 500 |

---

## 6. ACL de Erros do Firebase Web SDK no Frontend (`AuthErrorCode` — Fora de `ApiErrorCode`)

Traduzidos na ACL **`apps/web/src/features/auth/infra/firebase-error-mapper.ts`** de códigos `auth/*` do Firebase SDK para códigos ubíquos **`AuthErrorCode`** em `apps/web/src/features/auth/domain/auth-error.ts` (com mensagens pt-BR em `features/auth/ui/auth-error-messages.ts`):

| Código Firebase (`error.code`) | Código Ubíquo (`AuthErrorCode`) | Quando acontece |
| --- | --- | --- |
| `auth/invalid-credential` | `INVALID_CREDENTIALS` | E-mail ou senha incorretos |
| `auth/email-already-in-use` | `EMAIL_ALREADY_IN_USE` | E-mail já cadastrado no Firebase Auth |
| `auth/weak-password` / `auth/password-does-not-meet-requirements` | `WEAK_PASSWORD` | Senha rejeitada pela política de senha (min 8 / max 128) |
| `auth/account-exists-with-different-credential` | `ACCOUNT_EXISTS_DIFFERENT_PROVIDER` | Já existe conta com esse e-mail em outro método de login |
| `auth/popup-closed-by-user` / `auth/cancelled-popup-request` | `OAUTH_POPUP_CANCELLED` | Popup OAuth fechado ou substituído pelo usuário |
| `auth/popup-blocked` | `OAUTH_POPUP_BLOCKED` | Navegador bloqueou o popup OAuth |
| `auth/unauthorized-domain` | `AUTH_DOMAIN_UNAUTHORIZED` | Domínio atual ausente em Firebase Console → Authorized domains |
| `auth/network-request-failed` | `AUTH_NETWORK_FAILED` | Falha de rede ao comunicar com Firebase Auth (ou emulador) |
| `auth/too-many-requests` | `AUTH_RATE_LIMITED` | Muitas tentativas consecutivas; bloqueio temporário |

---

## 7. Limites Exclusivos da Demo na Home (`DemoLimitErrorCode` — Fora de `ApiErrorCode`)

Definidos em **`apps/web/src/features/demo/domain/demo-policy.ts`** e emitidos pelo `DemoWorkspaceStore` (`src/app/demo/`) com CTA para criar conta gratuita:

| Código (`DemoLimitErrorCode`) | Quando acontece |
| --- | --- |
| `DEMO_LIST_LIMIT_REACHED` | Visitante atingiu o limite de **5 listas** na demonstração local |
| `DEMO_TASK_LIMIT_REACHED` | Visitante atingiu o limite de **20 tarefas** por lista na demonstração local |
