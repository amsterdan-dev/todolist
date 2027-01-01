# ADR-014: Observabilidade com `log/slog`, Sondas de Saúde, Rate Limit e Graceful Shutdown

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
Mesmo em um aplicativo simples, operação confiável no **Google Cloud Run** exige logs estruturados JSON compatíveis com o **Cloud Logging** (nunca vazando cookies, tokens Firebase ou credenciais), correlação de requisições entre `web` e `api`, proteção contra abuso sem auto-DoS atrás do Google Front End, sondas de saúde reais compatíveis com *scale-to-zero* do Neon e encerramento limpo ao receber `SIGTERM`.

## Decisão
1. **Logs Estruturados Nativos com `log/slog` (Stdlib Go — Zero Dependência Externa):**
   - Saída em JSON estruturado (`slog.NewJSONHandler`) em `staging`/`production` com mapeamento de campos compatível com Google Cloud Logging (`severity`, `message`, `request_id`); handler de texto legível apenas em `APP_ENV == "development"`; silenciado em testes.
   - **Redação rigorosa + teste automatizado:** nunca logar headers `Authorization`, `Cookie`, `Set-Cookie`, `idToken`, query strings cruas ou `DATABASE_URL`; validado por teste unitário/integração capturando saída de `slog.NewJSONHandler(&buf, ...)`.
   - **Correlação `X-Request-Id`:** gerado/validado (`/^[A-Za-z0-9_-]{1,64}$/`) na borda do proxy (`apps/web`), enviado à API Go, inserido no `context.Context` / `slog` e devolvido na resposta. Sondas `/health*` filtradas dos logs de acesso rotineiros.
2. **Sondas de Saúde e Graceful Shutdown (Nativos no Go e Nitro, Sem `curl`):**
   - `GET /health` (API) e `GET /api/health` (Web Nitro): *liveness* rápido (`200`), independente de outros serviços — usado como startup/liveness probe no Google Cloud Run (evitando falha durante *cold start* do Neon em *scale-to-zero*).
   - `GET /health/ready` (API): executa `pool.Ping(ctx)` no PostgreSQL/Neon com timeout adequado, retornando `200` ou `503 NOT_READY` (`ApiProblemDetails`).
   - **Healthchecks sem `curl`/`wget`:** flag **`./api --healthcheck`** na API Go e `node -e "fetch(...)"` no Web para `compose --profile prod`.
   - **Graceful Shutdown (`SIGTERM`/`SIGINT` com PID 1):** `signal.NotifyContext` + `srv.Shutdown(ctx)` (timeout 10s, alinhado à janela de `SIGTERM` do Cloud Run) + `pool.Close()` no Go, e `SIGTERM` nativo do Nitro no Web, encerrando ambos com saída `0`.
3. **Hardening de Rede e Rate Limit Segmentado:**
   - Resolução de IP confiável controlada por `TRUST_EDGE_PROXY` (no `apps/web`, extrai o IP cliente atrás do Google Front End do Cloud Run; em dev usa `socket.remoteAddress`) e middleware de rate limit na API Go (`go-chi/httprate` ou `golang.org/x/time/rate`) retornando `429 TOO_MANY_REQUESTS` (`ApiProblemDetails`):
     - Política **`auth`** estrita por IP confiável (ex.: 15 req/min em `/api/auth/session`);
     - Política **`api`** particionada por **`UserID` autenticado** (fallback IP) em `/api/lists/*` e `/api/tasks/*`, evitando penalizar usuários atrás do mesmo NAT corporativo/universitário.
4. **OpenTelemetry / Grafana local fora da v1 (Módulo Bônus):**
   - Mantemos o ambiente Docker leve na v1 apoiando-nos em `log/slog` JSON (Cloud Logging nativo no Cloud Run) + `X-Request-Id`, deixando tracing distribuído OpenTelemetry anotado como módulo bônus pós-v1 ([06 — Plano Didático](../06-plano-didatico-curso.md)).

## Consequências

### Positivas
- Zero dependências externas de logging graças ao `log/slog` nativo da stdlib do Go, com leitura nativa no Google Cloud Logging.
- Rate limiting justo por usuário na API e rígido por IP em autenticação, sem auto-DoS atrás do Google Front End.
- Healthchecks funcionam em imagens mínimas (`distroless`/`alpine`) sem instalar `curl`/`wget`.

### Trade-offs e Pontos de Atenção
- Em instâncias múltiplas do Cloud Run, rate limit em memória age por instância (proteção de borda excelente na v1; para limite global distribuído em alta escala, evoluir futuramente com Redis/Cloud Armor).

## Valor Didático (Curso)
Ensina observabilidade e operação real em Go e Cloud Run: `log/slog` estruturado com redação testada, `signal.NotifyContext` + `http.Server.Shutdown`, rate limit segmentado por `UserID`, probes compatíveis com *scale-to-zero* e healthchecks embutidos no binário.
