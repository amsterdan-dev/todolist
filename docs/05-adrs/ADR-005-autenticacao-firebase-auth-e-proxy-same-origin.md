# ADR-005: Autenticação com Firebase Auth, Session Cookie `HttpOnly`, Emulator Docker e Proxy Same-Origin

- **Status:** Aceito
- **Data:** 2027-01-01

## Contexto
A aplicação precisa de autenticação segura por **e-mail e senha** e **login social (Google e GitHub)** usando uma solução dedicada e gerenciada (**Firebase Authentication**), mantendo **100% das nossas telas `/sign-in` e `/sign-up` em `Tabs` no React**, sem gravar tokens no `localStorage`, mantendo a API Go privada no **Google Cloud Run** e funcionando **100% offline no Docker** durante desenvolvimento e testes.

## Decisão
1. **Firebase Authentication + Session Cookie `HttpOnly` (BFF Pattern):**
   - **No Frontend (`apps/web`):** o usuário autentica nas nossas telas `/sign-in` e `/sign-up` (`Tabs`) usando o **Firebase Web SDK** (`firebase/auth` — e-mail/senha, Google e GitHub) configurado em runtime pelo loader SSR de `__root.tsx` (zero `VITE_*`; em dev conecta automaticamente ao **Firebase Auth Emulator** via `connectAuthEmulator`).
   - **Troca imediata de `idToken` por Session Cookie `HttpOnly`:** logo após o login/cadastro no Firebase, o cliente chama `POST /api/auth/session` (via Proxy Same-Origin `/api/$`) enviando o `idToken` de curta duração (e `name` opcional no cadastro), e imediatamente limpa a persistência do Firebase client (`inMemoryPersistence`) para **nunca manter JWTs no `localStorage`/`IndexedDB`**.
   - **No Backend (`apps/api` — Go 1.27 + `firebase.google.com/go/v4/auth`):**
     - Verifica o `idToken` via `VerifyIDToken`, sincroniza/faz `UPSERT` do perfil mínimo na tabela `users` do PostgreSQL (`id TEXT PK` = Firebase UID, `email`, `name`), cria um **Firebase Session Cookie** de **7 dias** via `SessionCookie(ctx, idToken, 7*24*time.Hour)` e grava o cookie `todolist_session` (`HttpOnly`, `SameSite=Lax`, `Secure` quando `APP_URL` começar com `https://`, `Path=/`).
     - Em toda requisição autenticada, o middleware Go valida o cookie via **`VerifySessionCookieAndCheckRevoked`** atrás de uma interface pequena **`SessionVerifier`** em `internal/platform/auth/` (permitindo testes unitários/integração desacoplados e evitando acoplamento direto ao SDK nos UseCases).
     - `POST /api/auth/sign-out` chama `RevokeRefreshTokens(ctx, uid)` no Firebase Auth e limpa o cookie (`Max-Age=0`).
   - **Prevenção de *Pre-Account Hijacking*:** no projeto Firebase Auth, manter habilitada a política padrão *"One account per email address"* (e exigir e-mail verificado no login social); conflitos retornam `auth/account-exists-with-different-credential` traduzido em `error-messages.ts`.
   - **Política de senha NIST sincronizada:** min 8, max 128 caracteres validados no Zod v4 e configurados na política de senha do Firebase Auth.
2. **Desenvolvimento e Testes 100% Offline via Firebase Auth Emulator (`compose.yaml`):**
   - Container `firebase-auth` roda o **Firebase Auth Emulator** na porta `9099` (`demo-todolist`).
   - A API Go recebe **`FIREBASE_AUTH_EMULATOR_HOST=firebase-auth:9099`** (sem prefixo `http://`) — o `firebase-admin-go` redireciona automaticamente `VerifyIDToken`, `SessionCookie`, `VerifySessionCookie` e `RevokeRefreshTokens` para o emulador local sem exigir credenciais GCP nem internet.
   - Em produção/staging no Google Cloud Run, `FIREBASE_AUTH_EMULATOR_HOST` fica ausente e o SDK usa **Application Default Credentials (ADC)** nativamente da Service Account do Cloud Run (zero arquivo JSON de chave privada!).
3. **Proxy Same-Origin endurecido (`/api/$`) + Cloud Run IAM + Headers de Segurança (`CSP`) no `apps/web`:**
   - O browser fala apenas com o domínio público do `web` (`/api/*`, exceto `/api/health` local).
   - **Segurança `web → api` privada no Google Cloud Run:** o serviço `api` roda com `--no-allow-unauthenticated`; apenas a Service Account do serviço `web` possui a role `roles/run.invoker`. Quando `CLOUD_RUN_IAM_AUTH=true`, o proxy busca e faz cache em memória de um **Google OIDC ID Token** no Metadata Server (`http://metadata.google.internal/.../identity?audience=API_INTERNAL_URL`) e o envia em `Authorization: Bearer <oidc_token>` — sem conflito com a sessão do usuário (que viaja no header `Cookie`).
   - **Hardening HTTP/Undici no Proxy:** allowlist `/api/*`, anti-traversal (`..`, `%2e`, `%2f`, `\`), anti-SSRF (origem fixa `API_INTERNAL_URL`), `redirect: 'manual'`, `upstream.headers.getSetCookie()`, `duplex: 'half'` + limite de payload, **remoção de `content-encoding`, `content-length` e headers hop-by-hop** (evita *double decompression* no Node 26), `Cache-Control: private, no-store` + `Vary: Cookie` em respostas autenticadas, e síntese de `502`/`503`/`504` em `application/problem+json` (`UPSTREAM_UNAVAILABLE`).
   - **CSRF fail-closed:** `Origin` obrigatório (`=== APP_URL`), verificação de `Sec-Fetch-Site: same-origin` quando presente, parsing real de media type (`application/json`) e validação estrita de body vazio em endpoints sem payload (`/api/auth/sign-out`, `/api/tasks/{id}/toggle`).
   - **IP real atrás do Google Front End (`TRUST_EDGE_PROXY`):** em produção/staging no Cloud Run (`TRUST_EDGE_PROXY=true`), extrai o IP cliente confiável de `X-Forwarded-For`; em dev (`false`), usa `socket.remoteAddress`, encaminhando 1 único IP limpo para a API Go.
   - **Defesa contra XSS (`CSP`):** `apps/web` envia `Content-Security-Policy` (permitindo `<ScriptOnce>` via nonce/hash e domínios necessários do Firebase Auth em `connect-src`, com `object-src 'none'; frame-ancestors 'none'; base-uri 'self'`) e `Cross-Origin-Opener-Policy: same-origin-allow-popups` (necessário para popup OAuth do Firebase).

## Consequências

### Positivas
- Autenticação robusta e gratuita até 50k MAUs (e-mail/senha + Google + GitHub) mantendo nossas telas em `Tabs` no React, sem gravar tokens no `localStorage`.
- ADC no Cloud Run elimina arquivos de credenciais estáticas; Firebase Auth Emulator preserva 100% da regra Docker-First offline.
- `api` permanece privada no Cloud Run (protegida por IAM `roles/run.invoker`), e o backend Go mantém `SessionVerifier` desacoplado do SDK.

### Trade-offs e Pontos de Atenção
- Firebase Auth é serviço gerenciado proprietário gratuito (exceção registrada no [ADR-009](./ADR-009-politica-open-source-first-e-finops.md)), exigindo configurar um projeto Firebase para `staging` e outro para `production`.
- `Cross-Origin-Opener-Policy: same-origin-allow-popups` é obrigatório para que o login social por popup do Firebase funcione sem erro de comunicação entre janelas.

## Valor Didático (Curso)
Ensina autenticação BFF moderna na nuvem: Firebase Auth com Session Cookies `HttpOnly` (sem token em `localStorage`), desenvolvimento offline com Firebase Auth Emulator em Docker, autenticação serviço-a-serviço via IAM/OIDC no Google Cloud Run, CSP e defesa CSRF fail-closed.
