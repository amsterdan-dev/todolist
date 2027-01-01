# Guia Prático: Go 1.27 + Chi + Clean Arch/DDD para Devs TypeScript

Este guia rápido faz a ponte entre o vocabulário de quem já trabalha com **TypeScript / Node.js** e os padrões idiomáticos que usamos no backend em **Go 1.27 + Clean Architecture + DDD + `go-chi/chi/v5` + `Huma v2` + `pgx/v5` + `sqlc` + `goose/v3` + `gremlins`**.

---

## 1. Mapa Mental Rápido (TypeScript ↔ Go 1.27)

| No mundo TypeScript / Node | No nosso Backend (Go 1.27) | Observação Prática |
| --- | --- | --- |
| `package.json` + `pnpm-lock.yaml` | `go.mod` + `go.sum` (+ `go.work` na raiz) | `go.work` faz o `gopls` encontrar `apps/api/go.mod`; prod, testes e `gremlins` usam `GOWORK=off`. |
| `export` / privado no módulo | Inicial **Maiúscula** (público) vs. **minúscula** (privado do pacote) | Não existem keywords `public`/`private`; campos de Aggregates são sempre minúsculos (encapsulados). |
| `AbortSignal` (`fetch(..., { signal })`) | `ctx context.Context` (sempre 1º parâmetro) | Propaga cancelamento, timeouts e `pgx.Tx` ativa (`tx.Transactor`) sem vazar `pgx`. |
| `try / catch` ou `Result<T, E>` | Retorno múltiplo `(T, error)` + `if err != nil` | Erros são valores `domainerr.Error{Code, Kind, Message}` (sem HTTP status); inspecionados com `errors.Is`/`errors.As`. |
| Branded type `type ListId = string & ...` | `type ListID struct { value uuid.UUID }` (`internal/shared/domainid`) | Struct imutável de campo único não-exportado: torna `ListID` vazio irrepresentável em compilação. |
| Interfaces `Repository` / `Clock` / `Tx` | `internal/shared/{clock,tx}` + `features/*/domain/repository.go` | Interfaces satisfeitas estruturalmente (sem `implements`); `domain/` e `usecase/` ficam 100% puros. |
| Zod no handler HTTP | Struct tags JSON Schema no **Huma v2** (`422` + `[]*huma.ErrorDetail`) | Valida entrada em `infra/http/` e gera `contracts/openapi.json` (OpenAPI 3.1). |
| Fastify / Hono router | **`go-chi/chi/v5`** + **`Huma v2`** (`humachi`, `huma.NewGroup`) | Middlewares `net/http` + operações tipadas com RFC 9457 nativo; testáveis com `humatest.New`. |
| Drizzle / Prisma | **`pgx/v5` + `sqlc` (3 blocos isolados) + `goose/v3`** | SQL real em `db/queries/{auth,lists,tasks}.sql` → `features/*/infra/postgres/sqlcgen/`. |
| `pino` / `winston` | **`log/slog`** (`internal/platform/observability`) | Zero dependência externa; `ReplaceAttr` converte `WARN -> WARNING` para Google Cloud Logging. |
| `vp check` + 20 regras `depcruise` | **`golangci-lint` v2** (15+ regras `depguard` + `architecture_test.go`) | Travamento automático de Clean Architecture, Feature-Based, DDD e autonomia de tabelas SQL. |
| `vitest` + `StrykerJS` | `go test -race` + `go test -fuzz` + **`gremlins@v0.10.0`** | Testes unitários rápidos (<5s), fuzzing nativo, integração `//go:build integration` e mutação multi-camada. |

---

## 2. Injeção de Dependência Explícita no Composition Root (`internal/app/`)

Em Go, não usamos frameworks de DI por reflexão. Montamos tudo explicitamente em `internal/app/app.go` e `wiring_adapters.go` conectando interfaces de domínio/aplicação às implementações concretas (sem stutter nos construtores: `listsuc.NewCreateList` em vez de `NewCreateListUseCase`):

```go
pool, err := db.NewPool(ctx, cfg.DatabaseURL, cfg.DatabasePoolMaxConns)
txManager := db.NewPostgresTransactor(pool)
clk := clock.System{}

listRepo := listspg.NewListRepository(pool)
taskRepo := taskspg.NewTaskRepository(pool)
taskCounts := newTaskCountsAdapter(taskspg.NewTaskCountsQuery(pool))
identityGw, err := authfirebase.NewIdentityGateway(ctx, cfg.FirebaseProjectID)

checkListOwner := listsuc.NewCheckListOwnership(listRepo)
createList := listsuc.NewCreateList(listRepo, txManager, clk)
listUserLists := listsuc.NewListUserLists(listRepo, taskCounts)
createTask := tasksuc.NewCreateTask(taskRepo, checkListOwner, txManager, clk)

listshttp.RegisterRoutes(authedGroup, createList, listUserLists, ...)
```

---

## 3. Como Funciona `tx.Transactor` + `db.RequireTx(ctx)` + `sqlc` Isolado

1. **Escreva a query SQL apenas para a tabela da feature** em `apps/api/db/queries/lists.sql` (`-- name: LockOwnerLists :exec` para `pg_advisory_xact_lock`).
2. **Rode `./dev sqlc`**: gera os 3 pacotes isolados `internal/features/{auth,lists,tasks}/infra/postgres/sqlcgen/`.
3. **No `usecase/` (100% puro, zero `pgx`), coordene a transação via `tx.Transactor`:**
   ```go
   err := uc.tx.WithinTx(ctx, func(ctx context.Context) error {
       state, err := uc.repo.LockOwnerOrdering(ctx, userID)
       if err != nil {
           return err
       }
       if err := listsdomain.EnsureWithinLimit(state.Count); err != nil {
           return err
       }
       list, err := listsdomain.NewTodoList(userID, title, color, illustration, state.NextPosition, uc.clock.Now())
       if err != nil {
           return err
       }
       return uc.repo.Create(ctx, list)
   })
   ```
4. **Por baixo dos panos (`internal/platform/db/tx.go` + `listspg`):**
   - `PostgresTransactor.WithinTx` inicia `pool.Begin(ctx)`, aplica `SET LOCAL lock_timeout = '5s'`, `SET LOCAL statement_timeout = '15s'`, coloca `pgx.Tx` em chave privada no `ctx` e faz rollback defensivo com `context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)`.
   - `listspg.LockOwnerOrdering` chama **`db.RequireTx(ctx)`** (falhando imediatamente fora de transação para proteger o PgBouncer do Neon), enquanto `db.ConnFromContext(ctx, pool)` permite que `listsuc.CheckListOwnership` compartilhe a mesma `pgx.Tx` dentro de `tasksuc.CreateTask`!
   - Nos testes unitários e no **`gremlins`**, trocamos `PostgresTransactor` pelo **`FakeTransactor` stateful** em memória (com snapshot/rollback e checagem `inTx`) — zero banco!

---

## 4. Erros Semânticos (`domainerr.Error` → `httpapi.MapDomainError`)

O domínio nunca conhece códigos HTTP; ele declara `Kind` semântico (`KindInvalidInput`, `KindNotFound`, `KindUnauthenticated`, `KindForbidden`, `KindUnavailable`):

```go
var ErrNotFound = domainerr.NotFound(CodeListNotFound, "List not found")
```

Na borda HTTP (`internal/platform/httpapi.MapDomainError`), um `switch` protegido pelo linter **`exhaustive`** traduz `Kind` para `ApiProblemDetails`:
- `KindInvalidInput` → HTTP `400` (`INVALID_*`, `*_LIMIT_REACHED`)
- `KindUnauthenticated` → HTTP `401` (`UNAUTHORIZED`, `INVALID_AUTH_TOKEN`)
- `KindForbidden` → HTTP `403` (`EMAIL_NOT_VERIFIED`)
- `KindNotFound` → HTTP `404` (`LIST_NOT_FOUND`, `TASK_NOT_FOUND`)
- `KindUnavailable` → HTTP `503` (`UPSTREAM_UNAVAILABLE`)
- Validação JSON Schema no Huma v2 → HTTP `422` (`VALIDATION_FAILED` + array `errors`)
- Erro inesperado → logado via `slog.ErrorContext(...)` e devolvido como `500 INTERNAL_SERVER_ERROR`.

---

## 5. As 8 Armadilhas Clássicas de Go para Quem Vem de TypeScript (Já Resolvidas Aqui)

1. **Slices `nil` serializam como `null` no JSON (não `[]`):**
   - Sempre inicialize com **`items := make([]ListResponse, 0, len(rows))`** (e `emit_empty_slices: true` no `sqlc.yaml`).
2. **Ponteiros, `omitempty` e `null` no `PUT` (vs. `PATCH` *tri-state*):**
   - Usamos **`PUT`** com `Description *string \`json:"description"\`` e `DueDate *httpapi.CivilDateDTO \`json:"dueDate"\`` **sem `,omitempty`** (mantendo `tasksdomain.CivilDate` 100% puro stdlib).
3. **Value receivers vs. Pointer receivers:**
   - Métodos que **mutam** estado (`func (t *TodoTask) Complete(now time.Time)`) usam *pointer receiver* (`*TodoTask`).
4. **Interfaces e a armadilha do *typed `nil`*:**
   - Nunca retorne ponteiro tipado `nil` (`var err *domainerr.Error = nil`) onde a assinatura é `error`; retorne sempre `return nil` literal.
5. **`pgx/v5` + `sqlc`: `pgx.ErrNoRows`, `pgconn.PgError` e `unnest`:**
   - Trate `errors.Is(err, pgx.ErrNoRows)` e FK `23503` (`db.IsForeignKeyViolation`) nos repositórios `infra/postgres`.
   - No `Reorder`, use dois `unnest` de 1 argumento em subconsulta `SELECT` (`FROM (SELECT unnest(...) AS id, unnest(...) AS pos) AS v`) — `sqlc`-safe e atualizando `position` + `updated_at`.
6. **Concorrência, `-race` em Alpine e `utf8.RuneCountInString`:**
   - `go test -race` exige glibc (`golang:1.27-trixie`/`bookworm`).
   - `len("ação")` mede bytes (`6`); sempre valide limites com **`utf8.RuneCountInString(s)`** (equivalente a `countCodePoints` no TS).
7. **Huma v2 + `golangci-lint` v2 + Firebase Emulator:**
   - Huma v2 usa `huma.NewGroup`, `[]*http.Cookie` para `Set-Cookie`, `huma.ContentTypeFilter`, `config.CreateHooks = nil` e `humatest.New` para testar handlers sem banco.
   - `FIREBASE_AUTH_EMULATOR_HOST` nunca leva `http://` (`firebase-auth:9099`); `firebase.json` usa `"host": "0.0.0.0"`.
8. **Testes de Integração (`//go:build integration`) e `gremlins` sob `go.work`:**
   - Todo teste que acessa Postgres ou Firebase Emulator leva `//go:build integration` e roda com `-p 1` (evitando corrida de `TRUNCATE CASCADE`), mantendo `go test -race ./...` e `gremlins` 100% offline e rápidos (< 5s).
   - Sempre execute `gremlins` e `go test` em `apps/api` com **`GOWORK=off`** (contorna o bug #707 de fingerprint do `gremlins` com `go.work`), e rode fuzzing via `scripts/run-fuzz.sh` (pois o Go só aceita 1 pacote e 1 alvo `Fuzz*` por chamada).
