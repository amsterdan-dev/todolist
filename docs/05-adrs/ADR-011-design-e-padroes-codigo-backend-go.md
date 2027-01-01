# ADR-011: Design e Padrões de Código do Backend em Go 1.27

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Para que humanos e agentes de IA produzam código Go homogêneo, idiomático, fácil de ler e didático (especialmente para desenvolvedores vindos de TypeScript), precisamos registrar padrões explícitos de composição, erros, serialização JSON, contexto, transações e organização de pacotes.

## Decisão
1. **Go idiomático primeiro (sem importar padrões artificiais de OOP):**
   - **Erros como valores explícitos (`error`), nunca `panic` para controle de fluxo:** o domínio utiliza o tipo enxuto **`domainerr.Error{Code domainerr.Code, Message string}`** (implementando `error`) em **`internal/platform/domainerr/`**, verificado com `errors.As` / `errors.Is` e convertido na borda HTTP (`Huma`) em `ApiProblemDetails` (RFC 9457) com o HTTP status exato (`400`, `401`, `403`, `404`).
   - **`context.Context` sempre como 1º parâmetro** em toda função de I/O (`UseCases`, queries `sqlc`, `pgxpool`, `SessionVerifier`), propagando cancelamento quando o cliente desconectar ou no `SIGTERM`.
   - **Dependências explícitas via construtor sem stutter (`listsuc.NewCreateList(pool, clock)`):** zero container de DI por reflexão, zero variáveis globais mutáveis (`init()` com estado proibido).
   - **Interfaces pequenas no consumidor:** criar interfaces apenas onde há fronteira real de teste ou troca de provedor — especificamente **`SessionVerifier`** (Firebase Auth vs. fake em testes) e `Clock func() time.Time` — **sem** criar interfaces `Repository` artificiais sobre `sqlc`/`pgxpool`.
   - **Slices JSON nunca `nil`:** toda função/mapper que retorna listas para JSON inicializa slices explicitamente via **`make([]T, 0, len(rows))`**, garantindo que coleções vazias sempre serializem como `[]` (nunca `null`) em `GET /api/lists` e `GET /api/lists/{listId}/tasks`.
2. **Entidades Puras e Transações Resilientes:**
   - Entidades em `internal/features/{lists,tasks}/domain/` encapsulam seus campos e validam invariantes via construtores (`NewTodoList`, `NewTodoTask`) e métodos comportamentais (`Complete`, `Reopen`, `ToggleStatus`, `UpdateDetails`), usando IDs tipados de `internal/platform/domainid/`.
   - Helper transacional **`db.WithTx(ctx, pool, fn)`** define `SET LOCAL lock_timeout = '5s'` e `SET LOCAL statement_timeout = '15s'`, e no `defer` executa rollback com **`context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)`** (ignorando apenas `pgx.ErrTxClosed`), garantindo liberação limpa mesmo se o `ctx` da requisição for cancelado pelo cliente.
   - Mapeamentos entre entidades de domínio, structs `sqlcgen` e DTOs HTTP são funções puras explícitas e verificadas em compilação.
3. **Configuração Fail-Fast e Flags CLI Isoladas:**
   - `internal/platform/config` valida todas as variáveis de ambiente no boot do servidor HTTP (falhando imediatamente se algo obrigatório faltar ou se `APP_ENV == "production" && FIREBASE_AUTH_EMULATOR_HOST != ""`).
   - Os ramos CLI **`--migrate`**, **`--export-openapi`** e **`--healthcheck`** em `cmd/api/main.go` carregam **apenas** a configuração estritamente necessária (`--export-openapi` não exige banco nem Firebase; `--migrate` exige apenas `DATABASE_DIRECT_URL`; `--healthcheck` lê apenas `PORT` com fallback `8080`).
4. **Convenções e Idioma:**
   - Código 100% em inglês, nomes curtos e claros no estilo Go (`Effective Go` + `Google Go Style Guide`), retornos antecipados (*early returns* sem `else` desnecessário) e zero `fmt.Println` em produção (usar sempre `log/slog`).

## Consequências

### Positivas
- Código Go limpo, direto e legível de cima a baixo (rastreamento instantâneo do endpoint Huma/Chi até o SQL).
- `WithTx` com `context.WithoutCancel` e `lock_timeout` elimina vazamentos de conexão/lock sob desconexão de clientes.
- Slices inicializados com `make([]T, 0, ...)` evitam a armadilha clássica de `null` quebrando o frontend TypeScript.

### Trade-offs e Pontos de Atenção
- Em Go, o tratamento explícito `if err != nil` gera algumas linhas extras de verificação, mas torna 100% dos caminhos de falha visíveis e fáceis de auditar.

## Valor Didático (Curso)
Ensina a escrever Go de verdade em produção: `error` como valor (`domainerr.Error`), `errors.As`, `context.WithoutCancel` em rollbacks, slices não-nil para JSON, composição explícita sem framework mágico e interfaces pequenas.
