import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';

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

describe('Nitro standalone SSR bundle (.output/server/index.mjs)', () => {
  let child: ChildProcess | null = null;
  let baseUrl = '';

  beforeAll(async () => {
    const port = await getFreePort();
    baseUrl = `http://127.0.0.1:${port}`;
    const entry = path.resolve(process.cwd(), '.output/server/index.mjs');

    const childEnv: NodeJS.ProcessEnv = {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      HOST: '127.0.0.1',
      PORT: String(port),
      NODE_ENV: 'production',
      APP_ENV: 'development',
    };

    child = spawn(process.execPath, [entry], {
      env: childEnv,
      stdio: 'pipe',
    });

    await waitForHealth(baseUrl);
  });

  afterAll(async () => {
    if (!child || child.exitCode !== null) {
      return;
    }
    const exitPromise = new Promise<number | null>((resolve) => {
      child?.once('exit', (code) => resolve(code));
    });
    child.kill('SIGTERM');
    const exitCode = await exitPromise;
    expect(exitCode).toBe(0);
  });

  it('serves GET /api/health with 200 OK JSON', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('no-store');
    expect(await res.json()).toEqual({ status: 'ok' });
  });

  it('renders SSR HTML for GET / with Cache-Control: private, no-store', async () => {
    const res = await fetch(`${baseUrl}/`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(res.headers.get('vary')).toContain('Cookie');
    const html = await res.text();
    expect(html).toContain('TodoList');
  });
});
