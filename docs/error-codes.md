# Catálogo de Códigos de Erro da API

Cada erro de domínio possui um `code` estável em `UPPER_SNAKE_CASE` ([ADR-021](./05-adrs/ADR-021-contratos-repositorio-catalogo-erros-e-cobertura-seletiva.md)). O frontend e qualquer cliente devem decidir comportamentos e mensagens traduzidas (`apps/web/src/shared/lib/error-messages.ts`) sempre pelo **`code`**, nunca pelo texto da mensagem técnica.

No **oRPC v1 (`^1.x`)**, o erro base **`VALIDATION_FAILED: { status: 400 }`** e cada código de erro de domínio são declarados explicitamente via `.errors({ <CODE>: { status: <HTTP> } })` em `packages/contracts`, preservando o `code` exato na resposta sem diluí-lo em um `BAD_REQUEST` genérico e exportando o union type **`ApiErrorCode`** (tipando `apps/web/src/shared/lib/error-messages.ts` como `Record<ApiErrorCode, string>`). O mapeamento entre exceções `DomainError` e `ORPCError` vive exclusivamente na camada `infra/http/`.

> **Garantia automatizada no CI:** o teste de catálogo de erros verifica sincronia 1:1 das **Seções 1–3** (os 15 erros de domínio em `*.error.ts`) com `.errors(...)` nos contratos oRPC, o mapa em `infra/http/` e esta tabela; a cobertura pt-BR em `error-messages.ts` é travada em tempo de compilação pelo `//#check`. Ao criar ou alterar um erro de domínio, atualize este arquivo no mesmo Pull Request.

---

## 1. Shared (`shared/domain`)

| Código | Classe | Quando acontece | HTTP |
| --- | --- | --- | :---: |
| `INVALID_ID` | `InvalidIdError` | Identificador de `List` ou `Task` fora do formato UUIDv7 válido (`UniqueId`) | 400 |
| `INVALID_USER_ID` | `InvalidUserIdError` | Identificador de usuário (`UserId`) vazio ou inválido | 400 |
| `INVALID_POSITION` | `InvalidPositionError` | Posição negativa ou não inteira | 400 |

---

## 2. Listas (`features/lists`)

| Código | Classe | Quando acontece | HTTP |
| --- | --- | --- | :---: |
| `INVALID_LIST_TITLE` | `InvalidListTitleError` | Título vazio após `trim` ou fora de 1 a 80 caracteres | 400 |
| `INVALID_LIST_COLOR` | `InvalidListColorError` | Cor fora da paleta fechada (`slate`, `blue`, `emerald`, `amber`, `rose`, `violet`) | 400 |
| `INVALID_LIST_ILLUSTRATION` | `InvalidListIllustrationError` | Ilustração fora das 15 opções SVG 2D permitidas (`ListIllustration`) | 400 |
| `LIST_NOT_FOUND` | `ListNotFoundError` | Lista inexistente ou pertencente a outro usuário (política anti-enumeração `404`) | 404 |
| `INVALID_LIST_REORDER` | `InvalidListReorderError` | Lista de IDs para reordenação contém duplicatas, IDs ausentes, excede o teto (200) ou contém IDs fora do usuário | 400 |

---

## 3. Tarefas (`features/tasks`)

| Código | Classe | Quando acontece | HTTP |
| --- | --- | --- | :---: |
| `INVALID_TASK_TITLE` | `InvalidTaskTitleError` | Título vazio após `trim` ou fora de 1 a 160 caracteres | 400 |
| `INVALID_TASK_DESCRIPTION` | `InvalidTaskDescriptionError` | Descrição excede 1.000 caracteres após `trim` | 400 |
| `INVALID_TASK_PRIORITY` | `InvalidTaskPriorityError` | Prioridade fora de `low`, `medium` ou `high` | 400 |
| `INVALID_TASK_STATUS` | `InvalidTaskStatusError` | Status fora de `pending` ou `completed` (ou estado inconsistente com `completedAt`) | 400 |
| `INVALID_TASK_DUE_DATE` | `InvalidTaskDueDateError` | Data de vencimento fora do formato civil válido `YYYY-MM-DD` | 400 |
| `TASK_NOT_FOUND` | `TaskNotFoundError` | Tarefa inexistente ou pertencente a lista de outro usuário (política anti-enumeração `404`) | 404 |
| `INVALID_TASK_REORDER` | `InvalidTaskReorderError` | Lista de IDs para reordenação contém duplicatas, IDs ausentes, excede o teto (500) ou contém IDs fora da lista alvo | 400 |

---

## 4. Borda HTTP / Infraestrutura (Fora do Domínio)

Erros gerados na borda de transporte, validação de contrato, autenticação, rate limit ou saúde do serviço:

| Código | Origem | Quando acontece | HTTP |
| --- | --- | --- | :---: |
| `VALIDATION_FAILED` | oRPC v1 + Zod v4 (`onError` + `.errors({ VALIDATION_FAILED: { status: 400 } })`) | Payload ou parâmetros de entrada fora do schema do contrato (convertido de `ValidationError` com `details` por campo) | 400 |
| `UNAUTHORIZED` | Better Auth / Contexto oRPC | Procedure protegida chamada sem sessão válida ou com sessão expirada | 401 |
| `FORBIDDEN` | Proxy Same-Origin (CSRF) | Requisição não-segura em `/rpc/*` com header `Origin` divergente de `APP_URL` ou `Content-Type` bloqueado (`form-urlencoded`, `multipart`, `text/plain` ou ausente com body não-vazio) | 403 |
| `TOO_MANY_REQUESTS` | `@fastify/rate-limit` / Better Auth | Excesso de requisições do cliente na janela configurada | 429 |
| `NOT_READY` | `GET /health/ready` | Banco PostgreSQL não responde ao ping dentro do timeout (2s); a plataforma não deve rotear tráfego | 503 |
| `INTERNAL_SERVER_ERROR` | Fastify / oRPC | Falha inesperada; detalhes e stack trace vão apenas para o log estruturado (nunca para o cliente) | 500 |
