# Guia Prático: Go 1.27 + Chi para Devs TypeScript

Este guia rápido faz a ponte entre o vocabulário de quem já trabalha com **TypeScript / Node.js** e os padrões idiomáticos que usamos no backend em **Go 1.27 + `go-chi/chi/v5` + `Huma v2` + `pgx/v5` + `sqlc` + `goose/v3`**.

---

## 1. Mapa Mental Rápido (TypeScript ↔ Go 1.27)

| No mundo TypeScript / Node | No nosso Backend (Go 1.27) | Observação Prática |
| --- | --- | --- |
| `package.json` + `pnpm-lock.yaml` | `go.mod` + `go.sum` (+ `go.work` na raiz) | `go.work` faz o `gopls` encontrar `apps/api/go.mod` ao abrir a raiz do monorepo. |
| `export` / privado no módulo | Inicial **Maiúscula** (público) vs. **minúscula** (privado do pacote) | Não existem keywords `public`/`private`; a capitalização define visibilidade. |
| `AbortSignal` (`fetch(..., { signal })`) | `ctx context.Context` (sempre 1º parâmetro) | Propaga cancelamento e timeouts até o `pgx`/PostgreSQL e Firebase SDK. |
| `try / catch` ou `Result<T, E>` | Retorno múltiplo `(T, error)` + `if err != nil` | Erros são valores comuns; inspecionamos erros tipados com `errors.Is` / `errors.As`. |
| Branded type `type ListId = string & ...` | `type ListID uuid.UUID` (`internal/platform/domainid`) | Tipo nomeado distinto verificado em compilação (impede trocar `ListID` por `TaskID`). |
| Zod no handler HTTP | Struct tags JSON Schema no **Huma v2** (`422` + `[]*huma.ErrorDetail`) | Valida entrada automaticamente e gera `contracts/openapi.json` (OpenAPI 3.1). |
| Fastify / Hono router | **`go-chi/chi/v5`** + **`Huma v2`** (`humachi`, `huma.NewGroup`) | Middlewares `net/http` + operações tipadas com RFC 9457 nativo. |
| Drizzle / Prisma | **`pgx/v5` (`pgxpool`) + `sqlc` + `goose/v3`** | Escrevemos SQL real em `db/queries/`; `sqlc` gera funções Go 100% tipadas em compilação. |
| `pino` / `winston` | **`log/slog`** (stdlib com `ReplaceAttr` Cloud Logging) | Zero dependência externa; converte `WARN -> WARNING` para Google Cloud Logging. |
| `vp check` + `dependency-cruiser` | **`golangci-lint` v2** (`version: "2"`, `formatters`, `depguard`) | Linter único ultrarrápido que valida formatação, estilo, segurança (`gosec`) e arquitetura. |
| `vitest` | `go test -race ./...` + `httptest` (base glibc) | Runner de testes e detector de *data races* nativos da linguagem. |

---

## 2. Injeção de Dependência Explícita (Sem Containers Mágicos)

Em Go, não usamos frameworks de DI por reflexão. Montamos tudo explicitamente em `internal/app/` passando dependências por construtor sem stutter (`listsuc.NewCreateList` em vez de `NewCreateListUseCase`):

```go
pool, err := db.NewPool(ctx, cfg.DatabaseURL, cfg.DatabasePoolMaxConns)
verifier, err := auth.NewFirebaseVerifier(ctx, cfg.FirebaseProjectID)

createList := listsuc.NewCreateList(pool, clock)
listshttp.RegisterRoutes(authedGroup, createList, listUserLists, getListByID, updateList, reorderLists, deleteList)
```

---

## 3. Como Funciona `pgx/v5` + `sqlc` + Transações (`WithTx`)

1. **Escreva a query SQL** em `apps/api/db/queries/lists.sql` com anotação `-- name: ListUserSummaries :many` (e `:exec` para `pg_advisory_xact_lock`).
2. **Rode `./dev sqlc`**: gera os métodos Go fortemente tipados em `internal/platform/db/sqlcgen/`.
3. **Use `db.WithTx` nas escritas atômicas (`Create` e `Reorder`):**
   ```go
   err := db.WithTx(ctx, uc.pool, func(tx pgx.Tx) error {
       q := sqlcgen.New(tx)
       if err := q.AcquireListsLock(ctx, string(userID)); err != nil {
           return err
       }
       // ... valida teto 200, cria entidade de domínio e persiste
       return nil // nil -> Commit(); erro -> defer Rollback com context.WithoutCancel(ctx)!
   })
   ```
   Por dentro, `db.WithTx` executa `SET LOCAL lock_timeout = '5s'`, `SET LOCAL statement_timeout = '15s'` e faz rollback com `context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)` (ignorando `pgx.ErrTxClosed`) para que o rollback nunca falhe quando o cliente desconectar!
4. **Regra de ouro no Neon:** `DATABASE_URL` (`-pooler`) alimenta o `pgxpool` configurado com `pgx.QueryExecModeCacheDescribe`; `--migrate` (`goose.NewProvider` + `lock.NewPostgresSessionLocker()`) usa obrigatoriamente **`DATABASE_DIRECT_URL`** (sem `-pooler`).

---

## 4. Erros Explícitos (`domainerr.Error` → `ApiProblemDetails`)

Em vez de `throw`, o domínio e os UseCases retornam `*domainerr.Error`:

```go
var ErrListNotFound = &domainerr.Error{
    Code:    domainerr.CodeListNotFound,
    Message: "List not found",
}
```

Na borda HTTP (`internal/features/*/http/`), um único helper inspeciona via `errors.As`:
- `LIST_NOT_FOUND` / `TASK_NOT_FOUND` → HTTP `404` (`ApiProblemDetails`)
- `INVALID_*` / `*_LIMIT_REACHED` → HTTP `400` (`ApiProblemDetails`)
- Validação de JSON Schema no Huma v2 → HTTP `422` (`VALIDATION_FAILED` + array `errors`)
- Qualquer erro inesperado → logado com `slog.ErrorContext(...)` e devolvido como `500 INTERNAL_SERVER_ERROR`.

---

## 5. As 7 Armadilhas Clássicas de Go para Quem Vem de TypeScript (Já Resolvidas Aqui)

1. **Slices `nil` serializam como `null` no JSON (não `[]`):**
   - `var items []ListResponse` gera `"null"` em JSON e quebra `.map()` no frontend. Sempre inicialize com **`items := make([]ListResponse, 0, len(rows))`**.
2. **Ponteiros, `omitempty` e `null` no `PUT` (vs. `PATCH` *tri-state*):**
   - Uma struct Go com `Description *string` não distingue campo ausente de `"description": null`, e adicionar `,omitempty` remove `"null"` do schema OpenAPI 3.1 no Huma v2. Por isso usamos **`PUT`** enviando todos os campos editáveis, com `Description *string \`json:"description"\`` **sem `,omitempty`**.
3. **Value receivers vs. Pointer receivers:**
   - Métodos que **mutam** estado (`func (t *TodoTask) Complete(now time.Time)`) precisam de *pointer receiver* (`*TodoTask`); *value receiver* (`(t TodoTask)`) modificaria apenas uma cópia descartada!
4. **Interfaces e a armadilha do *typed `nil`*:**
   - Retornar `var err *domainerr.Error = nil` em uma função cuja assinatura retorna `error` faz `err != nil` ser **`true`** (interface não-nil apontando para ponteiro nil). Sempre retorne `return nil` explícito quando não houver erro!
5. **`pgx/v5` + `sqlc`: `pgx.ErrNoRows`, `pgconn.PgError` e `unnest`:**
   - Linha não encontrada retorna `pgx.ErrNoRows` (verificar com `errors.Is(err, pgx.ErrNoRows)` e converter para `ErrListNotFound` / `ErrTaskNotFound`).
   - Violação de FK retorna `*pgconn.PgError` com `pgErr.Code == "23503"` (verificar com `errors.As`).
   - No `Reorder`, usamos dois `unnest` de 1 argumento em subconsulta `SELECT` (`FROM (SELECT unnest(...) AS id, unnest(...) AS pos) AS v`) para evitar bugs conhecidos do `sqlc` com `unnest` multi-arg e `WITH ORDINALITY`.
6. **Concorrência, `-race` em Alpine e `utf8.RuneCountInString`:**
   - `go test -race` falha em imagens Alpine/musl — por isso nosso ambiente dev/CI usa `golang:1.27-trixie`/`bookworm` (glibc).
   - `len("ação")` mede **bytes (`6`)**, não caracteres (`4`); validamos limites de título/descrição sempre com **`utf8.RuneCountInString(s)`**.
7. **Huma v2 + `golangci-lint` v2 + Firebase Emulator:**
   - Huma v2 usa `huma.NewGroup` (não `r.Group` do Chi), `[]*http.Cookie` para `Set-Cookie`, `huma.ContentTypeFilter` para manter `application/problem+json` e `config.CreateHooks = nil` para não injetar `"$schema"`.
   - `FIREBASE_AUTH_EMULATOR_HOST` **nunca** leva prefixo `http://` (usar `firebase-auth:9099`), e `firebase.json` precisa de `"host": "0.0.0.0"` no Docker.
   - Política de senha NIST sincronizada (Firebase Auth ↔ Zod v4): mínimo **8**, máximo **128** caracteres, sem símbolos artificiais obrigatórios.
