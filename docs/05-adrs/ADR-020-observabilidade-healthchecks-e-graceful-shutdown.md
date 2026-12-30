# ADR-020: Observabilidade com Pino, Sondas de Saúde e Graceful Shutdown

- **Status:** Aceito
- **Data:** 2026-12-29

## Contexto
Para rodar com segurança em produção na Railway — e ensinar operações reais no curso — a aplicação precisa gerar logs pesquisáveis sem vazar credenciais dos usuários, diferenciar processo vivo de dependência pronta (banco) e encerrar com elegância durante deploys e reinícios.

## Decisão

### 1. Logs Estruturados com Pino, Redação de Segredos e `x-request-id`
- Aproveitar o logger nativo **Pino** do Fastify (mantido externo no build para não quebrar `thread-stream`) emitindo JSON em `staging`/`production`, `pino-pretty` **apenas quando `APP_ENV === 'development'`** e modo silencioso nos testes.
- Configurar `redact` (`[Redacted]`) para `req.headers.authorization`, `req.headers.cookie`, `res.headers["set-cookie"]`, `*.password`, `*.currentPassword`, `*.newPassword`, `*.token` e `*.secret`, **além de um serializer customizado de `req` mascarando `code`, `state` e `token` em `req.url`** (evitando vazamento de códigos OAuth nos logs).
- Mapear níveis por status (`5xx` → `error`, `4xx` → `warn`, demais → `info`), suprimir `/health*` e propagar `x-request-id` (`/^[\w-]{1,64}$/`) do proxy até a resposta.

### 2. Sondas de Saúde e Timeouts de Pool
- **Pool `pg`:** `max: 10`, `connectionTimeoutMillis: 3000`, `idleTimeoutMillis: 30000`.
- **`GET /health` (API) e `GET /api/health` (Web Nitro):** liveness leve (`200`) sem depender de banco ou rede externa.
- **`GET /health/ready` (API):** `SELECT 1` com **timeout de 2s**; retorna `200` ou `503 NOT_READY`.

### 3. Graceful Shutdown (`SIGTERM` / `SIGINT`) com Node PID 1 e IPv6
- Nos Dockerfiles de produção (`docker/api.Dockerfile` e `docker/web.Dockerfile`), iniciar diretamente com Node PID 1 (`CMD ["node", "dist/main/server.js"]` e `CMD ["node", ".output/server/index.mjs"]`) escutando em `host: '::'` (IPv6-ready na Railway).
- Ao receber `SIGTERM`/`SIGINT`, drenar conexões abertas e encerrar o pool PostgreSQL com **timeout de segurança de 10s**, saindo com código `0`.

## Consequências

### Positivas
- Zero vazamento acidental de cookies de sessão do Better Auth ou senhas nos logs da Railway.
- Rastreabilidade imediata de falhas entre o proxy do frontend e o backend via `x-request-id`.
- Deploys sem derrubar requisições em voo e sem ciclos desnecessários de restart quando o banco oscilar.

### Trade-offs e Pontos de Atenção
- O proxy no TanStack Start precisa gerar/repassar o header `x-request-id` explicitamente nas rotas `/rpc/*` e `/api/auth/*` e incluir o mesmo header na resposta ao navegador.

## Valor Didático (Curso)
Ensina pilares essenciais de software pronto para produção: segurança em logs (*redaction*), correlação distribuída (`x-request-id`), diferença entre *liveness* e *readiness* e por que PID 1 importa em containers Docker.
