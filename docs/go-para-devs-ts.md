# Guia Prático: Go 1.27 + Chi para Devs TypeScript

Este guia rápido faz a ponte entre o vocabulário de quem já trabalha com **TypeScript / Node.js** e os padrões idiomáticos que usamos no backend em **Go 1.27 + `go-chi/chi/v5` + `Huma v2` + `pgx/v5` + `sqlc`**.

---

## 1. Mapa Mental Rápido (TypeScript ↔ Go 1.27)

| No mundo TypeScript / Node | No nosso Backend (Go 1.27) | Observação Prática |
| --- | --- | --- |
| `package.json` + `pnpm-lock.yaml` | `go.mod` + `go.sum` | Gerenciamento de módulos nativo da toolchain Go. |
| `export` / privado no módulo | Inicial **Maiúscula** (público) vs. **minúscula** (privado do pacote) | Não existem keywords `public`/`private`; a capitalização define visibilidade. |
| `AbortSignal` (`fetch(..., { signal })`) | `ctx context.Context` (sempre 1º parâmetro) | Propaga cancelamento e timeouts até o `pgx`/PostgreSQL e Firebase SDK. |
| `try / catch` ou `Result<T, E>` | Retorno múltiplo `(T, error)` + `if err != nil` | Erros são valores comuns; inspecionamos erros tipados com `errors.Is` / `errors.As`. |
| Branded type `type ListId = string & ...` | `type ListID uuid.UUID` | Tipo nomeado distinto verificado em compilação (impede trocar `ListID` por `TaskID`). |
| Zod no handler HTTP | Struct tags JSON Schema no **Huma v2** (`minLength`, `enum`) | Valida entrada automaticamente e gera `contracts/openapi.json` (OpenAPI 3.1). |
| Fastify / Hono router | **`go-chi/chi/v5`** (`net/http` puro) + **`Huma v2`** (`humachi`) | Middlewares padrão `net/http` + operações tipadas com RFC 9457 nativo. |
| Drizzle / Prisma | **`pgx/v5` (`pgxpool`) + `sqlc` + `goose`** | Escrevemos SQL real em `db/queries/`; `sqlc` gera funções Go 100% tipadas em compilação. |
| `pino` / `winston` | **`log/slog`** (biblioteca padrão do Go) | Zero dependência externa; saída JSON compatível direto com Google Cloud Logging. |
| `vp check` + `dependency-cruiser` | **`golangci-lint` v2** (incluindo **`depguard`**) | Linter único ultrarrápido que valida estilo, segurança (`gosec`), erros e arquitetura. |
| `vitest` | `go test -race ./...` + `httptest` | Runner de testes e detector de *data races* nativos da linguagem. |

---

## 2. Injeção de Dependência Explícita (Sem Containers Mágicos)

Em Go, não usamos frameworks de DI por reflexão. Montamos tudo explicitamente em `internal/app/` passando dependências por construtor:

```go
pool, err := db.NewPool(ctx, cfg.DatabaseURL)
verifier, err := auth.NewFirebaseVerifier(ctx, cfg.FirebaseProjectID)

createList := listsuc.NewCreateList(pool, clock)
listshttp.RegisterRoutes(api, createList, listUserLists, updateList, reorderLists, deleteList)
```

Você clica em qualquer rota e navega direto até o UseCase, a entidade de domínio e a query SQL — sem magia em runtime.

---

## 3. Como Funciona `pgx/v5` + `sqlc` + Transações (`WithTx`)

1. **Escreva a query SQL** em `apps/api/db/queries/lists.sql` com anotação `-- name: ListUserSummaries :many`.
2. **Rode `./dev sqlc`**: gera o método Go fortemente tipado em `internal/platform/db/sqlcgen/`.
3. **Use `WithTx` nas escritas atômicas (`Create` e `Reorder`):**
   ```go
   err := db.WithTx(ctx, uc.pool, func(tx pgx.Tx) error {
       q := sqlcgen.New(tx)
       if err := q.AcquireListsLock(ctx, userID); err != nil {
           return err
       }
       // ... valida teto 200, cria entidade de domínio e persiste
       return nil // retorna nil -> Commit(); qualquer erro -> defer tx.Rollback() automático!
   })
   ```
4. **Regra de ouro no Neon:** o runtime da API usa `DATABASE_URL` (endpoint `-pooler` em *transaction mode*), enquanto `--migrate` (`goose`) usa obrigatoriamente **`DATABASE_DIRECT_URL`** (endpoint direto, sem `-pooler`) para manter o lock de sessão do Goose íntegro.

---

## 4. Erros Explícitos (`DomainError` → `ApiProblemDetails`)

Em vez de `throw`, o domínio e os UseCases retornam um `DomainError`:

```go
var ErrListNotFound = &domainerr.Error{
    Code:    domainerr.CodeListNotFound,
    Message: "List not found",
}
```

Na borda HTTP (`internal/features/*/http/`), um único helper converte via `errors.As`:
- `LIST_NOT_FOUND` / `TASK_NOT_FOUND` → HTTP `404` (`ApiProblemDetails`)
- `INVALID_*` / `*_LIMIT_REACHED` → HTTP `400` (`ApiProblemDetails`)
- Qualquer erro inesperado → logado com `slog.ErrorContext(...)` e devolvido ao cliente como `500 INTERNAL_SERVER_ERROR` (sem vazar SQL ou detalhes internos).

---

## 5. Armadilhas Clássicas de Go que Já Evitamos no Projeto

1. **Bug *tri-state* no `PATCH`:** em Go, uma struct com `Description *string` não diferencia campo omitido de `"description": null` no JSON. Por isso usamos **`PUT`** na edição de listas e tarefas (enviando todos os campos editáveis do formulário).
2. **`FIREBASE_AUTH_EMULATOR_HOST` com `http://`:** o `firebase-admin-go` falha se houver prefixo de protocolo — usar sempre `firebase-auth:9099`.
3. **Timeouts esquecidos no `http.Server`:** `http.ListenAndServe` puro não tem timeout; sempre instanciamos `&http.Server{ReadHeaderTimeout: 5 * time.Second, ...}` + `signal.NotifyContext` para *graceful shutdown* no `SIGTERM` do Cloud Run.
4. **Runas UTF-8 vs. bytes em `len(s)`:** em Go, `len("ação")` retorna `6` (bytes), não `4` (caracteres). Para validar `1..80` e `1..160` caracteres nos títulos, usamos sempre `utf8.RuneCountInString(s)`.
5. **Política de senha NIST sincronizada (Firebase Auth ↔ Zod v4):** mínimo 8, máximo 128 caracteres, sem exigir símbolos artificiais, validados no Zod v4 e configurados igualmente no projeto Firebase Auth.
