# ADR-002: Backend em Go 1.27 com Chi v5 (`go-chi/chi`) e Huma v2

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Precisamos de uma stack de backend extremamente simples, rápida, com baixo consumo de memória (ideal para **Google Cloud Run** com *scale-to-zero* e *cold start* instantâneo), fortemente tipada e que gere **OpenAPI 3.1** + **RFC 9457 `ProblemDetails`** diretamente a partir das estruturas do código, sem abrir mão da compatibilidade 100% `net/http` do roteador **Chi**.

## Decisão
Adotar **Go 1.27** utilizando **`go-chi/chi/v5`** combinado ao micro-framework **`Huma v2` (`github.com/danielgtaylor/huma/v2` + adapter `humachi`, MIT)**:
- **Runtime e imagem final mínima:** `golang:1.27-alpine` em dev/build; compilação estática (`CGO_ENABLED=0 GOOS=linux GOARCH=amd64`) publicada em imagem de produção enxuta (`alpine:3.21` ou `gcr.io/distroless/static-debian12:nonroot`, usuário não-root, binário único de ~15–25 MB consumindo ~20–30 MB de RAM).
- **Roteamento idiomático com `chi/v5`:** sub-routers por feature, middlewares padrão `net/http` (`RequestID`, `RealIP`, `Recoverer`, `Timeout`, rate limiting, auth cookie middleware) e `http.Server` com timeouts explícitos (`ReadHeaderTimeout`, `ReadTimeout`, `WriteTimeout`, `IdleTimeout`).
- **Camada tipada `Huma v2` sobre `chi.Mux` (`humachi.New`):**
  - Operações fortemente tipadas com structs de entrada/saída, validação automática via JSON Schema tags (`minLength`, `maxLength`, `enum`, `format:"date"`) e geração nativa de **OpenAPI 3.1** + **RFC 9457 `ProblemDetails`**.
  - Mantém acesso total ao `chi.Mux` para rotas operacionais (`/health`, `/health/ready`) e middlewares `net/http` puros.
- **UUIDv7 e Relógio injetável:** geração de identificadores ordenáveis via **`github.com/google/uuid` (`uuid.NewV7()`)** e abstração mínima `func() time.Time` (padrão `time.Now().UTC()`) injetada nos UseCases para testes determinísticos.
- **Semântica REST limpa (`PUT` na edição):** `PUT /api/lists/{listId}` e `PUT /api/tasks/{taskId}` recebem todos os campos editáveis do formulário, evitando o bug *tri-state* do `PATCH` em Go (onde campo omitido e `null` em ponteiros `*string` exigem wrappers complexos para limpar `description` ou `dueDate`).
- **Porta agnóstica para Docker e Google Cloud Run:** leitura direta de `PORT` (padrão `3001` em dev; `8080` injetado pelo Cloud Run), escutando em `0.0.0.0:${PORT}`.
- **Flags CLI embutidas no binário único (`cmd/api`):** `--migrate`, `--export-openapi`, `--seed` e `--healthcheck` (dispensando `curl`/`wget` em containers mínimos).

## Consequências

### Positivas
- Binário único estático (~20 MB), *cold start* em dezenas de milissegundos no Google Cloud Run e uso mínimo de RAM (maximiza o Always Free).
- Combina a simplicidade e o ecossistema `net/http` do `go-chi/chi` com OpenAPI 3.1 + RFC 9457 automáticos do `Huma v2`, sem comentários Swagger manuais frágeis.
- Zero frameworks "mágicos" ou reflection pesada em runtime.

### Trade-offs e Pontos de Atenção
- `PUT` exige que o frontend envie todos os campos editáveis atuais do formulário ao editar uma lista ou tarefa — comportamento já natural nos modais/sheets da UI.

## Valor Didático (Curso)
Ensina Go moderno em produção: `net/http` + `go-chi/chi/v5`, contratos OpenAPI 3.1 com `Huma v2`, binário estático mínimo para Cloud Run, `uuid.NewV7()`, timeouts seguros de servidor HTTP e flags CLI operacionais no mesmo executável.
