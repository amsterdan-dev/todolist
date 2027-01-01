# ADR-011: Design e Padrões de Código do Backend em Go 1.27

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Para que humanos e agentes de IA produzam código Go homogêneo, idiomático, fácil de ler e didático (especialmente para desenvolvedores vindos de TypeScript), precisamos registrar padrões explícitos de composição, erros, contexto, DI e organização de pacotes.

## Decisão
1. **Go idiomático primeiro (sem importar padrões artificiais de OOP):**
   - **Erros como valores explícitos (`error`), nunca `panic` para controle de fluxo:** o domínio define um tipo enxuto **`DomainError{Code DomainErrorCode, Message string}`** (implementando `error`) em `internal/platform/domainerr/` (ou `shared/domainerr`), verificado com `errors.As` / `errors.Is` e convertido na borda HTTP (`Huma`) em `ApiProblemDetails` (RFC 9457) com o HTTP status exato (`400`, `404`, `409`).
   - **`context.Context` sempre como 1º parâmetro** em toda função de I/O (`UseCases`, queries `sqlc`, `pgxpool`, `SessionVerifier`), propagando cancelamento quando o cliente desconectar ou no `SIGTERM`.
   - **Dependências explícitas via construtor (`NewCreateListUseCase(pool, clock)`):** zero container de DI por reflexão, zero variáveis globais mutáveis (`init()` com estado proibido).
   - **Interfaces pequenas no consumidor:** criar interfaces apenas onde há fronteira real de teste ou troca de provedor — especificamente **`SessionVerifier`** (Firebase Auth vs. fake em testes) e `Clock func() time.Time` — **sem** criar interfaces `Repository` artificiais sobre `sqlc`/`pgxpool`.
2. **Entidades Puras e Transações Limpas:**
   - Entidades em `internal/features/{lists,tasks}/domain/` encapsulam seus campos e validam invariantes via construtores (`NewTodoList`, `NewTodoTask`) e métodos comportamentais (`Complete`, `Reopen`, `ToggleStatus`, `UpdateDetails`).
   - Helper transacional enxuto (`db.WithTx(ctx, pool, fn)`) garante `defer tx.Rollback(ctx)` automático sempre que a função retornar erro antes do `tx.Commit(ctx)` — zero vazamento de conexão ou lock.
   - Mapeamentos entre entidades de domínio, structs `sqlcgen` e DTOs HTTP são funções puras explícitas e verificadas em compilação.
3. **Configuração Fail-Fast e Flags CLI Isoladas:**
   - `internal/platform/config` valida todas as variáveis de ambiente no boot do servidor HTTP (falhando imediatamente com mensagem clara se algo obrigatório faltar).
   - Os ramos CLI **`--migrate`**, **`--export-openapi`** e **`--healthcheck`** em `cmd/api/main.go` carregam **apenas** a configuração estritamente necessária (ex.: `--export-openapi` não exige `DATABASE_URL` nem Firebase; `--migrate` exige apenas `DATABASE_DIRECT_URL`).
4. **Convenções e Idioma:**
   - Código 100% em inglês, nomes curtos e claros no estilo Go (`Effective Go` + `Google Go Style Guide`), retornos antecipados (*early returns* sem `else` desnecessário) e zero `fmt.Println` em produção (usar sempre `log/slog`).

## Consequências

### Positivas
- Código Go limpo, direto e legível de cima a baixo (rastreamento instantâneo do endpoint Huma/Chi até o SQL).
- `defer tx.Rollback(ctx)` elimina vazamentos de transação e advisory locks em qualquer caminho de erro.
- Interfaces mínimas evitam poluição de mocks mantendo o isolamento de Firebase Auth e relógio.

### Trade-offs e Pontos de Atenção
- Em Go, o tratamento explícito `if err != nil` gera algumas linhas extras de verificação, mas torna 100% dos caminhos de falha visíveis e fáceis de auditar.

## Valor Didático (Curso)
Ensina a escrever Go de verdade em produção (e não "Java/TS traduzido para Go"): `error` como valor, `errors.As`, `context.Context`, `defer tx.Rollback`, composição explícita sem framework mágico e interfaces pequenas.
