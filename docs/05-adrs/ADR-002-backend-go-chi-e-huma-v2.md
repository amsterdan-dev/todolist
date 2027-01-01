# ADR-002: Backend em Go 1.27 com Chi v5 (`go-chi/chi`) e Huma v2

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Precisamos de uma stack de backend extremamente simples, rápida, com baixo consumo de memória (ideal para **Google Cloud Run** com *scale-to-zero* e *cold start* instantâneo), fortemente tipada e que gere **OpenAPI 3.1** + **RFC 9457 `ProblemDetails`** diretamente a partir das estruturas do código, sem abrir mão da compatibilidade 100% `net/http` do roteador **Chi**.

## Decisão
Adotar **Go 1.27** utilizando **`go-chi/chi/v5`** combinado ao micro-framework **`Huma v2` (`github.com/danielgtaylor/huma/v2` + adapter `humachi`, MIT)**:
- **Runtime e imagem final mínima:** `golang:1.27-trixie` (ou `bookworm`, mesma versão patch em dev e no estágio `builder` com `ENV GOWORK=off`); compilação estática (`CGO_ENABLED=0 GOOS=linux GOARCH=amd64 -trimpath -ldflags="-s -w"`) publicada exclusivamente em **`gcr.io/distroless/static-debian12:nonroot`** (ou `static-debian13:nonroot`, já inclui `ca-certificates`, `tzdata` e usuário `nonroot` UID `65532` — binário único ~15–25 MB consumindo ~20–30 MB de RAM).
- **Roteamento idiomático com `chi/v5` + `Huma v2` (`humachi.New`):**
  - Middlewares `net/http` na raiz do `chi.Mux` (`RequestID`, logging estruturado `log/slog`, `Recoverer`, timeout via `context.WithTimeout` — **não** usar `chi/middleware.Timeout`, que produz `superfluous WriteHeader` e `504` fora do RFC 9457, e **não** usar `chi/middleware.RealIP`, vulnerável a spoofing no Cloud Run).
  - Subgrupos autenticados e middlewares de operação usando **`huma.NewGroup(api, ...)` + `grp.UseMiddleware(...)`** com `huma.WriteErr` (em vez de `r.Group` do Chi, que ignora operações Huma).
  - `http.Server` com timeouts explícitos escalonados (`ReadHeaderTimeout: 5s`, `ReadTimeout: 15s`, `WriteTimeout: 30s`, `IdleTimeout: 60s`), `Operation.MaxBodyBytes` nativo do Huma (`413` RFC 9457) e rotas operacionais puras (`/health`, `/health/ready`) direto no `chi.Mux`.
  - Operações `POST` usam `DefaultStatus: http.StatusCreated` (`201`) e outputs de auth emitem cookies via `SetCookie []*http.Cookie \`header:"Set-Cookie"\``.
- **UUIDv7 e Relógio injetável:** geração de identificadores ordenáveis via **`github.com/google/uuid` (`uuid.NewV7()`)** e abstração mínima `func() time.Time` (padrão `time.Now().UTC()`) injetada nos UseCases para testes determinísticos.
- **Semântica REST limpa (`PUT` na edição):** `PUT /api/lists/{listId}` e `PUT /api/tasks/{taskId}` recebem todos os campos editáveis do formulário (campos opcionais declarados **sem `,omitempty`** nos DTOs `PUT` para aceitar `null` explicitamente no Huma/OpenAPI 3.1), evitando o bug *tri-state* do `PATCH` em Go.
- **Porta agnóstica para Docker e Google Cloud Run:** leitura opcional de `PORT` (padrão `3001` em dev; `8080` em prod/Cloud Run), escutando em `0.0.0.0:${PORT}`.
- **Flags CLI embutidas no binário único (`cmd/api`):** `--migrate`, `--export-openapi`, `--seed` e `--healthcheck` (lendo `os.Getenv("PORT")` com fallback `8080`, dispensando `curl`/`wget` no `distroless`).

## Consequências

### Positivas
- Binário único estático em `distroless` (~20 MB), *cold start* em dezenas de milissegundos no Google Cloud Run e uso mínimo de RAM.
- Combina o ecossistema `net/http` do `go-chi/chi` com OpenAPI 3.1 + RFC 9457 + `huma.NewGroup` automáticos do `Huma v2`.
- Elimina armadilhas sutis de `chi/middleware.Timeout`, `chi/middleware.RealIP` e `PATCH` *tri-state*.

### Trade-offs e Pontos de Atenção
- `PUT` exige que o frontend envie todos os campos editáveis atuais do formulário ao editar uma lista ou tarefa — comportamento já natural nos modais/sheets da UI.

## Valor Didático (Curso)
Ensina Go moderno em produção: `net/http` + `go-chi/chi/v5`, contratos OpenAPI 3.1 com `Huma v2` (`huma.NewGroup`, `MaxBodyBytes`, `[]*http.Cookie`), binário estático em `distroless`, `uuid.NewV7()` e flags CLI operacionais no mesmo executável.
