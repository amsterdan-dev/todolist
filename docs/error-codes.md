# Catálogo de Códigos de Erro da API

Cada erro possui um código estável em `UPPER_SNAKE_CASE` ([ADR-004](./05-adrs/ADR-004-contrato-openapi-3-1-e-cliente-tipado.md), [ADR-011](./05-adrs/ADR-011-design-e-padroes-codigo-backend-go.md) e [ADR-012](./05-adrs/ADR-012-design-e-padroes-codigo-frontend.md)). O frontend e qualquer cliente devem decidir comportamentos e mensagens traduzidas (`apps/web/src/shared/lib/error-messages.ts`) sempre pelo **`code`**, nunca pelo texto técnico da mensagem.

No backend **Go 1.27 + Huma v2**, toda falha de domínio ou borda retorna **`ApiProblemDetails`** (RFC 9457, `application/problem+json` garantido via `huma.ContentTypeFilter`) expondo o campo tipado **`code` (`ApiErrorCode` via `huma.SchemaProvider` em `#/components/schemas/ApiErrorCode`)** e, em **`422 VALIDATION_FAILED`**, o array **`errors` (`[]*huma.ErrorDetail`: `{ location, message, value }`)** normalizado para `fieldErrors: Record<string, string[]>` em `ApiProblemError` no frontend. O `@hey-api/openapi-ts` gera o union type `ApiErrorCode` em `apps/web/src/shared/api/gen/`, travando em compilação `API_ERROR_MESSAGES: Record<ApiErrorCode, string>` via `pnpm exec vp check`.

> **Separação limpa de contratos:** erros do **Firebase Web SDK** no browser (`FirebaseAuthUiError`) e limites exclusivos da **Demo em `localStorage`** (`DemoLimitError`) vivem em tipos dedicados no frontend (Seções 5 e 6 abaixo), mantendo `ApiErrorCode` 100% fiel às respostas `application/problem+json` de `contracts/openapi.json`.

---

## 1. Domínio — Shared (`internal/platform/domainerr` & `internal/platform/domainid`)

| Código (`ApiErrorCode`) | Retorno / Origem | Quando acontece | HTTP |
| --- | --- | --- | :---: |
| `INVALID_ID` | `domainid` (`ListID` / `TaskID`) | Identificador UUID vazio (`uuid.Nil`) ou inválido | 400 |
| `INVALID_USER_ID` | `domainid` (`UserID`) | Identificador de usuário (`userID`) vazio | 400 |
| `INVALID_POSITION` | `domain` | Posição negativa (`< 0`) | 400 |

---

## 2. Domínio — Listas (`internal/features/lists`)

| Código (`ApiErrorCode`) | Retorno / Origem | Quando acontece | HTTP |
| --- | --- | --- | :---: |
| `INVALID_LIST_TITLE` | `domain.NewTodoList` / `UpdateDetails` | Título vazio após `TrimSpace` ou fora de 1 a 80 runas UTF-8 | 400 |
| `INVALID_LIST_COLOR` | `domain` | Cor fora da paleta fechada (`slate`, `blue`, `emerald`, `amber`, `rose`, `violet`) | 400 |
| `INVALID_LIST_ILLUSTRATION` | `domain` | Ilustração fora das 15 opções SVG 2D permitidas (`ListIllustration`) | 400 |
| `LIST_LIMIT_REACHED` | `usecase.CreateList` | Usuário atingiu o teto de **200 listas** (coerente com o limite de `ReorderLists`) | 400 |
| `LIST_NOT_FOUND` | `usecase` / FK `23503` | Lista inexistente ou pertencente a outro usuário (política anti-enumeração `404`) | 404 |
| `INVALID_LIST_REORDER` | `usecase.ReorderLists` | Lista de IDs para reordenação contém duplicatas, IDs ausentes, excede 200 ou contém IDs fora do usuário | 400 |

---

## 3. Domínio — Tarefas (`internal/features/tasks`)

*(Nota: datas `YYYY-MM-DD` malformadas no JSON falham na validação JSON Schema do Huma como `422 VALIDATION_FAILED`.)*

| Código (`ApiErrorCode`) | Retorno / Origem | Quando acontece | HTTP |
| --- | --- | --- | :---: |
| `INVALID_TASK_TITLE` | `domain.NewTodoTask` / `UpdateDetails` | Título vazio após `TrimSpace` ou fora de 1 a 160 runas UTF-8 | 400 |
| `INVALID_TASK_DESCRIPTION` | `domain` | Descrição excede 1.000 runas UTF-8 após `TrimSpace` | 400 |
| `INVALID_TASK_PRIORITY` | `domain` | Prioridade fora de `low`, `medium` ou `high` (`TodoTaskPriority`) | 400 |
| `INVALID_TASK_STATUS` | `domain` | Status fora de `pending` ou `completed` (`TodoTaskStatus`) ou estado inconsistente com `completedAt` | 400 |
| `TASK_LIMIT_REACHED` | `usecase.CreateTask` | Lista atingiu o teto de **500 tarefas** (coerente com o limite de `ReorderTasks`) | 400 |
| `TASK_NOT_FOUND` | `usecase` | Tarefa inexistente ou pertencente a lista de outro usuário (política anti-enumeração `404`) | 404 |
| `INVALID_TASK_REORDER` | `usecase.ReorderTasks` | Lista de IDs para reordenação contém duplicatas, IDs ausentes, excede 500 ou contém IDs fora da lista alvo | 400 |

---

## 4. Autenticação, Borda HTTP e Infraestrutura (`ApiErrorCode`)

| Código (`ApiErrorCode`) | Origem | Quando acontece | HTTP |
| --- | --- | --- | :---: |
| `VALIDATION_FAILED` | Huma v2 JSON Schema (`422`) / JSON malformado (`400`) | Payload, JSON, `CivilDate`, query param ou parâmetro de rota fora do contrato esperado (com array `errors` por campo) | 422 / 400 |
| `INVALID_AUTH_TOKEN` | `POST /api/auth/session` (`firebase-admin-go`) | `idToken` Firebase inválido, expirado, assinatura rejeitada ou `auth_time > 5 min` | 401 |
| `EMAIL_NOT_VERIFIED` | `POST /api/auth/session` (`google.com`) | Conta Google sem `email_verified == true` ou sem e-mail no token | 403 |
| `UNAUTHORIZED` | Middleware de Session Cookie (`VerifySessionCookieAndCheckRevoked`) | Endpoint protegido chamado sem cookie `todolist_session` válido, expirado, revogado ou usuário desabilitado | 401 |
| `FORBIDDEN` | Proxy Same-Origin (CSRF) | Requisição não-segura em `/api/*` com `Origin` ausente/divergente, `Sec-Fetch-Site` inválido ou `Content-Type`/body bloqueado | 403 |
| `TOO_MANY_REQUESTS` | `go-chi/httprate` (`auth` por IP / `api` por `UserID`) | Excesso de requisições na janela configurada (inclui header `Retry-After`) | 429 |
| `UPSTREAM_UNAVAILABLE` | `SameOriginProxy` (`502/503/504`) / `SessionVerifier` timeout (`503`) | Falha de rede, timeout do Firebase Auth (`4s`) ou *cold start* da API (evita deslogar usuário com `401` em falha transitória) | 502 / 503 / 504 |
| `NOT_READY` | `GET /health/ready` | Banco PostgreSQL / Neon não responde ao `pool.Ping(ctx)` dentro do timeout (`5s–8s`) | 503 |
| `INTERNAL_SERVER_ERROR` | Middleware de recovery / erro inesperado | Falha inesperada; detalhes vão apenas para o log estruturado `log/slog` (nunca para o cliente) | 500 |

---

## 5. Erros do Firebase Web SDK no Cliente (`FirebaseAuthUiError` — Fora de `ApiErrorCode`)

Capturados no browser ao chamar o Firebase Web SDK em `/sign-in` e `/sign-up` e traduzidos em `FIREBASE_AUTH_ERROR_MESSAGES` (`apps/web/src/shared/lib/error-messages.ts`):

| Código Firebase (`error.code`) | Quando acontece |
| --- | --- |
| `auth/invalid-credential` | E-mail ou senha incorretos |
| `auth/email-already-in-use` | E-mail já cadastrado no Firebase Auth |
| `auth/weak-password` | Senha abaixo do mínimo exigido (8 caracteres) |
| `auth/password-does-not-meet-requirements` | Senha rejeitada pela política de senha configurada no projeto Firebase |
| `auth/account-exists-with-different-credential` | Já existe conta com esse e-mail em outro método de login (prevenção de conflito de conta) |
| `auth/popup-closed-by-user` | Usuário fechou o popup do Google/GitHub antes de concluir |
| `auth/popup-blocked` | Navegador bloqueou o popup OAuth |
| `auth/cancelled-popup-request` | Novo clique cancelou um popup OAuth já em andamento |
| `auth/unauthorized-domain` | Domínio atual não está cadastrado em Firebase Console → Authorized domains |
| `auth/network-request-failed` | Falha de rede ao comunicar com Firebase Auth (ou emulador offline) |
| `auth/too-many-requests` | Muitas tentativas consecutivas; bloqueio temporário pelo Firebase |

---

## 6. Limites Exclusivos da Demo na Home (`DemoLimitError` — Fora de `ApiErrorCode`)

Gerados apenas pelo `localStorageWorkspaceRepository` na Demo da Home (`/`) e traduzidos em `DEMO_LIMIT_MESSAGES` com CTA para criar conta gratuita:

| Código (`DemoLimitError`) | Quando acontece |
| --- | --- |
| `DEMO_LIST_LIMIT_REACHED` | Visitante atingiu o limite de **5 listas** na demonstração local |
| `DEMO_TASK_LIMIT_REACHED` | Visitante atingiu o limite de **20 tarefas** por lista na demonstração local |
