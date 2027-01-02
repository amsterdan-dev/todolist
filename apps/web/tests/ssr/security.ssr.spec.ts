import { spawn, type ChildProcess } from 'node:child_process';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';

async function sendRawHttpRequest(
  port: number,
  method: string,
  reqPath: string,
  headers: Record<string, string>,
): Promise<{ status: number; location: string | undefined }> {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: reqPath, headers }, (res) => {
      res.resume();
      resolve({ status: res.statusCode ?? 0, location: res.headers.location });
    });
    req.on('error', reject);
    req.end();
  });
}

async function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      if (!addr || typeof addr === 'string') {
        reject(new Error('Failed to resolve ephemeral port'));
        return;
      }
      const { port } = addr;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
    srv.on('error', reject);
  });
}

async function isHealthReady(baseUrl: string): Promise<boolean> {
  try {
    const res = await fetch(`${baseUrl}/api/health`);
    return res.ok;
  } catch {
    return false;
  }
}

async function waitForHealth(baseUrl: string, timeoutMs = 15_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await isHealthReady(baseUrl)) {
      return;
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Nitro server at ${baseUrl} did not become ready within ${timeoutMs}ms`);
}

async function startNitroServer(extraEnv: Record<string, string>) {
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const entry = path.resolve(process.cwd(), '.output/server/index.mjs');
  const child = spawn(process.execPath, [entry], {
    env: {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      HOST: '127.0.0.1',
      PORT: String(port),
      NODE_ENV: 'production',
      ...extraEnv,
    },
    stdio: 'pipe',
  });
  await waitForHealth(baseUrl);
  return { child, baseUrl };
}

async function stopNitroServer(child: ChildProcess | null): Promise<void> {
  if (!child || child.exitCode !== null) {
    return;
  }
  const exitPromise = new Promise<number | null>((resolve) => {
    child.once('exit', (code) => resolve(code));
  });
  child.kill('SIGTERM');
  const exitCode = await exitPromise;
  expect(exitCode).toBe(0);
}

function extractCspNonce(cspHeader: string | null): string {
  const match = cspHeader?.match(/'nonce-([^']+)'/);
  expect(match?.[1]).toBeTruthy();
  return match?.[1] ?? '';
}

describe('BFF SSR security headers, CSP nonces, and Same-Origin proxy', () => {
  let child: ChildProcess | null = null;
  let baseUrl = '';

  beforeAll(async () => {
    const started = await startNitroServer({
      APP_ENV: 'development',
      APP_URL: 'http://localhost:3000',
      API_INTERNAL_URL: 'http://127.0.0.1:1',
    });
    child = started.child;
    baseUrl = started.baseUrl;
  });

  afterAll(async () => {
    await stopNitroServer(child);
  });

  it('emits distinct per-request CSP nonces matching SSR HTML scripts and private no-store on / and /sign-in', async () => {
    const r1 = await fetch(`${baseUrl}/`);
    const r2 = await fetch(`${baseUrl}/`);
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);

    const csp1 = r1.headers.get('content-security-policy');
    const csp2 = r2.headers.get('content-security-policy');
    const nonce1 = extractCspNonce(csp1);
    const nonce2 = extractCspNonce(csp2);
    expect(nonce1).not.toBe(nonce2);
    expect(csp1).not.toContain('apis.google.com');
    expect(csp1).toContain("frame-src 'none'");
    expect(r1.headers.get('cache-control')).toBe('private, no-store');
    expect(r1.headers.get('vary')).toContain('Cookie');
    expect(r1.headers.get('cross-origin-opener-policy')).toBe('same-origin-allow-popups');

    const html1 = await r1.text();
    expect(html1).toContain(`nonce="${nonce1}"`);

    const signIn = await fetch(`${baseUrl}/sign-in`);
    expect(signIn.status).toBe(200);
    expect(signIn.headers.get('cache-control')).toBe('private, no-store');
    const signInCsp = signIn.headers.get('content-security-policy');
    expect(signInCsp).toContain('https://apis.google.com');
    expect(signInCsp).toContain('https://www.gstatic.com');

    const darkRes = await fetch(`${baseUrl}/`, { headers: { Cookie: 'theme=dark' } });
    expect(darkRes.status).toBe(200);
    const darkHtml = await darkRes.text();
    expect(darkHtml).toContain('<html lang="pt-BR" class="dark"');
    expect(darkHtml).not.toContain('prefers-color-scheme: dark');
  });

  it('enforces Same-Origin proxy guards (401 fast-fail, 403 CSRF, 405 method, 400 traversal)', async () => {
    const unauth = await fetch(`${baseUrl}/api/lists`);
    expect(unauth.status).toBe(401);
    expect(unauth.headers.get('content-type')).toBe('application/problem+json');
    expect(await unauth.json()).toMatchObject({ code: 'UNAUTHORIZED' });

    const csrf = await fetch(`${baseUrl}/api/auth/session`, {
      method: 'POST',
      headers: {
        Origin: 'https://evil.example',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ idToken: 'abc' }),
    });
    expect(csrf.status).toBe(403);
    expect(await csrf.json()).toMatchObject({ code: 'FORBIDDEN' });

    const badMethod = await fetch(`${baseUrl}/api/lists`, { method: 'PATCH' });
    expect(badMethod.status).toBe(405);
    expect(await badMethod.json()).toMatchObject({ code: 'METHOD_NOT_ALLOWED' });

    const traversal = await fetch(`${baseUrl}/api/..%2fhealth`);
    expect(traversal.status).toBe(400);
  });

  it('redirects unauthenticated GET /lists to /sign-in without calling upstream, and keeps session on 503', async () => {
    const unauthLists = await fetch(`${baseUrl}/lists`, { redirect: 'manual' });
    expect([302, 307]).toContain(unauthLists.status);
    expect(unauthLists.headers.get('location')).toBe('/sign-in?redirect=%2Flists');
    expect(unauthLists.headers.get('cache-control')).toBe('private, no-store');

    const upstreamDown = await fetch(`${baseUrl}/lists`, {
      redirect: 'manual',
      headers: { Cookie: 'todolist_session=valid-looking-cookie' },
    });
    expect(upstreamDown.status).toBe(500);
    expect(upstreamDown.headers.get('location')).toBeNull();
    const html = await upstreamDown.text();
    expect(html).toContain('Serviço temporariamente indisponível');
    expect(html).not.toContain('redirect=%2Flists');
  });
});

describe('BFF staging hardening (X-Robots-Tag, /robots.txt, HSTS, canonical 308)', () => {
  let child: ChildProcess | null = null;
  let baseUrl = '';
  let port = 0;

  beforeAll(async () => {
    const started = await startNitroServer({
      APP_ENV: 'staging',
      APP_URL: 'https://web-123.us-east1.run.app',
      API_INTERNAL_URL: 'https://api-123.us-east1.run.app',
      FIREBASE_PUBLIC_AUTH_DOMAIN: 'todolist-staging.firebaseapp.com',
    });
    child = started.child;
    baseUrl = started.baseUrl;
    port = Number(new URL(baseUrl).port);
  });

  afterAll(async () => {
    await stopNitroServer(child);
  });

  it('serves staging noindex headers, HSTS, Disallow /robots.txt, and no localhost emulator in CSP', async () => {
    const res = await fetch(`${baseUrl}/sign-in`);
    expect(res.status).toBe(200);
    expect(res.headers.get('x-robots-tag')).toBe('noindex, nofollow, noarchive');
    expect(res.headers.get('strict-transport-security')).toContain('max-age=31536000');
    const csp = res.headers.get('content-security-policy');
    expect(csp).not.toContain('localhost:9099');
    expect(csp).toContain('https://todolist-staging.firebaseapp.com');

    const robots = await fetch(`${baseUrl}/robots.txt`);
    expect(robots.status).toBe(200);
    expect(robots.headers.get('content-type')).toContain('text/plain');
    expect(await robots.text()).toBe('User-agent: *\nDisallow: /\n');
  });

  it('redirects GET on legacy *.a.run.app host with 308 and blocks POST mutations with 403', async () => {
    const redirectRes = await sendRawHttpRequest(port, 'GET', '/sign-in?next=%2Flists', {
      Host: 'web-xyz-ue.a.run.app',
    });
    expect(redirectRes.status).toBe(308);
    expect(redirectRes.location).toBe('https://web-123.us-east1.run.app/sign-in?next=%2Flists');

    const rejectPost = await sendRawHttpRequest(port, 'POST', '/api/auth/session', {
      Host: 'web-xyz-ue.a.run.app',
    });
    expect(rejectPost.status).toBe(403);
  });
});
