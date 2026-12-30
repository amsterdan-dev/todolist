# ADR-015: Autenticação com Better Auth (E-mail/Senha + Google/GitHub) e Proxy Same-Origin

- **Status:** Aceito
- **Data:** 2026-12-29

## Contexto
O projeto possui frontend (**TanStack Start**) e backend (**Fastify**) executando como serviços distintos tanto no Docker (dev) quanto na Railway (produção). Precisamos definir:
1. Quais métodos de autenticação estarão disponíveis na v1.
2. Se haverá envio de e-mails transacionais na v1.
3. Como os cookies de sessão (`HttpOnly`) e callbacks OAuth trafegarão entre navegador, `apps/web` e `apps/api` sem esbarrar em bloqueios de cookies cross-site (especialmente nos domínios `*.up.railway.app`).

## Decisão

### 1. Métodos de Autenticação e Hardening na v1 (Better Auth `>= 1.6.11`)
- **E-mail e senha:** sempre habilitado.
- **Login social (OAuth):** **Google** e **GitHub** incluídos na v1, habilitados condicionalmente quando o par `CLIENT_ID` + `CLIENT_SECRET` estiver preenchido (validado no Zod); expostos ao frontend via procedure pública `auth.getEnabledProviders`.
- **Proteção contra Pre-Account Hijacking (`CVE-2026-53516`) e UX:** como `requireEmailVerification` fica desativado na v1, configurar obrigatoriamente `account.accountLinking: { enabled: true, disableImplicitLinking: true }`. No frontend (`/sign-in`), passar `errorCallbackURL: '/sign-in'` em `signIn.social` e traduzir `?error=account_not_linked` / `access_denied` via `error-messages.ts` orientando a entrar com e-mail/senha (sem tela de vinculação na v1).
- **Cookies, Sessão e Proxy:**
  - `baseURL: env.APP_URL`, `trustedOrigins: [env.APP_URL]` e `advanced.ipAddress: { ipAddressHeaders: ['x-real-ip', 'x-forwarded-for'] }`.
  - `advanced.useSecureCookies: env.APP_URL.startsWith('https://')` (evita quebrar `--profile prod` local em HTTP e garante `Secure` em HTTPS).
  - `advanced.trustedProxyHeaders: true`.
  - `session: { expiresIn: 7d, updateAge: 1d }` com `cookieCache` desligado na v1.
- **Envio de e-mails (verificação obrigatória e reset por e-mail):** **fora da v1**.

### 2. Comunicação e Sessão via Proxy Same-Origin no TanStack Start
- O navegador **sempre** conversa apenas com a origem pública de `apps/web` (URL relativa `""`):
  - `/api/auth/*` e `/rpc/*` → rotas proxy server-side no TanStack Start que encaminham à `API_INTERNAL_URL` pela rede interna IPv6.
- Durante o **SSR**, o servidor chama o Fastify pela rede interna com `QueryClient` por requisição, repassando `cookie` e `x-request-id` (`401` → redirect `/sign-in`; `5xx`/timeout → ErrorBoundary com retry).
- Na **Railway**, o serviço `api` permanece **privado** (escutando em `host: '::'` na rede `*.railway.internal`).

### 3. Requisitos Técnicos Obrigatórios do Proxy e do Fastify (`>= 5.12.1`)
- **Anti-SSRF:** allowlist estrita (`/api/auth/` e `/rpc/`), rejeitar `..`, `%2e`, `%2f` e `\`, e confirmar `targetUrl.origin === internalOrigin`.
- **OAuth e Cookies (Proxy + Ponte Fastify):** `redirect: 'manual'` no proxy e iteração de múltiplos cookies via **`getSetCookie()` em ambas as pontes** — tanto no proxy (`upstream.headers.getSetCookie()`) quanto no handler Fastify `/api/auth/*` (`response.headers.getSetCookie()` → `reply.header('set-cookie', cookies)`, pulando `set-cookie` no loop de headers).
- **Anti-spoofing de IP real e Headers confiáveis:** no proxy (`apps/web`), nunca encaminhar `x-forwarded-for` bruto do cliente — ler um único IP de `x-real-ip` (fallback: socket em dev) e **sobrescrever** `x-real-ip` e `x-forwarded-for` no salto interno (além de derivar `X-Forwarded-Host` e `X-Forwarded-Proto` de `APP_URL`), protegendo o `getIp()` do Better Auth contra spoofing. No Fastify: `trustProxy: ['loopback', 'linklocal', 'uniquelocal']` (nunca numérico — `CVE-2026-3635`).
- **Anti-CSRF compatível com `RPCLink` em `/rpc/*`:** em todo método não-seguro (`POST`, etc.), validar `Origin === new URL(APP_URL).origin` e aceitar MIME base `application/json` (ignorando `; charset=...`) ou ausência de `Content-Type` apenas com body vazio — bloqueando sempre `application/x-www-form-urlencoded`, `multipart/form-data` e `text/plain` (`403 FORBIDDEN`).
- **Plugins Fastify separados:** encapsular `/rpc/*` (`addContentTypeParser('*')` + limite de payload + `@fastify/rate-limit`) e `/api/auth/*` em plugins `fastify.register(...)` distintos.
- **Headers HTTP seguros no `apps/web`:** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin` e `HSTS` em HTTPS.

## Consequências

### Positivas
- **Zero problemas de CORS e cookies cross-site:** navegador, cookies `HttpOnly` (`SameSite=Lax`) e callbacks OAuth operam sob o mesmo domínio em `localhost`, `*.up.railway.app` e domínio próprio.
- **Superfície de ataque menor em produção:** o backend Fastify não precisa ficar exposto diretamente na internet pública.
- **Autenticação completa e atrativa na v1:** e-mail/senha + Google + GitHub cobrem cenários reais de mercado sem exigir infraestrutura de envio de e-mail.

### Trade-offs e Pontos de Atenção
- O servidor do TanStack Start atua como *reverse proxy* de `/api/auth/*` e `/rpc/*`, adicionando um salto de rede interno (latência mínima na mesma rede Docker/Railway).
- É obrigatório testar com rigor o repasse de `set-cookie` (incluindo login social + logout + rotação de sessão) para não perder headers no proxy.

## Valor Didático (Curso)
Ensina o padrão **BFF / Same-Origin Proxy** em aplicações fullstack separadas, o funcionamento real de cookies `HttpOnly` vs. restrições de cookies third-party dos navegadores, além de fluxo OAuth 2.0 (Google e GitHub) com Better Auth.
