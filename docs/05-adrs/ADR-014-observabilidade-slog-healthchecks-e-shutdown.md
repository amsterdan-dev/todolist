# ADR-014: Observabilidade com `log/slog`, Sondas de Saúde, Rate Limit e Graceful Shutdown

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Mesmo em um aplicativo simples, operação confiável no **Google Cloud Run** exige logs estruturados JSON 100% compatíveis com o **Google Cloud Logging** (nunca vazando cookies, tokens Firebase ou credenciais), correlação de requisições entre `web` e `api`, proteção contra abuso sem memory leak nem auto-DoS atrás do Google Front End, isolamento arquitetural de `platform/` em relação às features, sondas de saúde que respeitem o *scale-to-zero* do Neon e encerramento limpo antes do `SIGKILL` de 10s do Cloud Run.

## Decisão
1. **Logs Estruturados Nativos com `log/slog` (`internal/platform/observability/` — Mapeado para Google Cloud Logging):**
   - Saída em JSON estruturado (`slog.NewJSONHandler`) em `staging`/`production` com `ReplaceAttr` explícito (ignorando `len(groups) > 0` para não renomear atributos aninhados):
     - `slog.LevelKey` → `"severity"` (convertendo **`slog.LevelWarn` → `"WARNING"`**, pois Cloud Logging não reconhece `"WARN"` e rebaixa para `DEFAULT`);
     - `slog.MessageKey` → `"message"`;
     - `slog.TimeKey` → `"timestamp"`;
     - `slog.SourceKey` → `"logging.googleapis.com/sourceLocation"`.
   - Handler de texto legível apenas em `APP_ENV == "development"`; silenciado em testes.
   - **Redação rigorosa + testes unitários, fuzzing e mutação:** nunca logar headers `Authorization`, `X-Serverless-Authorization`, `Cookie`, `Set-Cookie`, `todolist_session`, `idToken`, query strings cruas, `DATABASE_URL` ou `DATABASE_DIRECT_URL`; validado por testes unitários em buffer, **`FuzzLogRedactor`** (`go test -fuzz`) e mutation testing (**`gremlins`** ≥ 80% eficácia / ≥ 85% cobertura de mutantes em `internal/platform/{httpapi,observability}`).
   - **Correlação `X-Request-Id` e `X-Cloud-Trace-Context`:** `X-Request-Id` gerado/validado (`/^[A-Za-z0-9_-]{1,64}$/`) na borda do proxy (`src/shared/server/same-origin-proxy.ts`), enviado à API Go, inserido no `context.Context` / `slog` (junto ao trace ID extraído de `X-Cloud-Trace-Context` no Cloud Run) e devolvido na resposta. Sondas `/health*` filtradas dos logs rotineiros.
2. **Sondas de Saúde, Hierarquia de Timeouts e Graceful Shutdown (Sem `curl`):**
   - `GET /health` (API) e `GET /api/health` (Web Nitro): *liveness* e *startup probe* rápidos (`200`), independentes de outros serviços.
   - `GET /health/ready` (API): executa `pool.Ping(ctx)` com timeout de **`5s–8s`**, retornando `200` ou `503 NOT_READY` (`ApiProblemDetails`). **Regra FinOps obrigatória:** `/health/ready` é usado apenas para validação pontual/smoke test/pós-deploy — **nunca** em monitoração contínua periódica, para não acordar o Neon nem drenar compute hours do *scale-to-zero*.
   - **Healthchecks sem `curl`/`wget`:** flag **`/api --healthcheck`** na API Go (lendo `os.Getenv("PORT")`, default `8080`, rodando em `gcr.io/distroless/static-debian12:nonroot`) e `node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/api/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"` no Web.
   - **Escalonamento explícito de timeouts:** ACL `internal/features/auth/infra/firebase` (`VerifySessionCookieAndCheckRevoked` `4s`) < `SameOriginProxy` (`25s`) < `http.Server.WriteTimeout` (`30s`) < Cloud Run `--timeout` (`60s`).
   - **Graceful Shutdown (`SIGTERM`/`SIGINT` com PID 1):** `signal.NotifyContext` + `srv.Shutdown(ctx)` com timeout de **`8s`** (reservando **`2s`** de margem para `pool.Close()` antes do `SIGKILL` de 10s do Cloud Run) e `SIGTERM` nativo do Nitro no Web, encerrando ambos com saída `0`.
3. **Hardening de Rede e Rate Limit Segmentado (`internal/platform/httpapi/` + `go-chi/httprate`):**
   - Resolução de IP real controlada por `TRUST_EDGE_PROXY` nos dois serviços (`src/shared/server/client-ip.ts` extrai o IP **rightmost** de `X-Forwarded-For` no Cloud Run e envia em **`X-Client-IP`**; `platform/httpapi` valida `X-Client-IP` via `netip.ParseAddr` — coberto por `FuzzParseClientIP` — quando `TRUST_EDGE_PROXY=true`, senão `r.RemoteAddr`; **zero `chi/middleware.RealIP`**).
   - **Rate Limiter fixado em `go-chi/httprate`** (MIT, com limpeza automática de janelas evitando OOM sob flood de IPs):
     - `WithKeyFuncs` customizada e `WithLimitHandler` retornando `429 TOO_MANY_REQUESTS` (`application/problem+json` + header `Retry-After`);
     - Política **`auth`** estrita por IP confiável (ex.: 15 req/min) aplicada exclusivamente em `POST /api/auth/session`;
     - Política **`api`** particionada por **`internal/shared/authctx.UserID(ctx)`** (fallback IP, mantendo `platform/httpapi` 100% agnóstico de `features/auth`) aplicada **após** `authhttp.RequireSessionMiddleware` dentro do grupo `huma.NewGroup` autenticado (`/api/lists/*`, `/api/tasks/*`, `/api/auth/me`).
4. **OpenTelemetry / Cloud Trace fora da v1 (Módulo Bônus):**
   - Mantemos o ambiente Docker leve na v1 apoiando-nos em `log/slog` JSON (Cloud Logging nativo no Cloud Run) + `X-Request-Id` + `X-Cloud-Trace-Context`, deixando tracing distribuído OpenTelemetry anotado como módulo bônus pós-v1 ([06 — Plano Didático](../06-plano-didatico-curso.md)).

## Consequências

### Positivas
- Severidades e campos aparecem corretamente filtráveis no Google Cloud Logging (`WARNING`, `ERROR`, `timestamp`, `sourceLocation`), com redação verificada por unitários, fuzzing e mutação.
- `internal/shared/authctx.UserID` permite particionar o rate limit por usuário sem jamais acoplar `platform/httpapi` à feature `auth`.
- `srv.Shutdown(8s)` + `pool.Close()` respeita a janela real de 10s do Cloud Run sem encerramento abrupto.

### Trade-offs e Pontos de Atenção
- Em múltiplas instâncias do Cloud Run, rate limit em memória age por instância (proteção de borda excelente na v1; para limite global distribuído em alta escala, evoluir futuramente com Redis/Cloud Armor).

## Valor Didático (Curso)
Ensina observabilidade e operação real em Go e Cloud Run com Clean Architecture intacta: `log/slog` com `ReplaceAttr`, `FuzzLogRedactor`, janela de shutdown `8s + 2s`, `go-chi/httprate` lendo `authctx.UserID` na ordem certa da cadeia de middlewares e proteção do *scale-to-zero* do Neon.
