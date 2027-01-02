import { describe, expect, it, vi } from 'vite-plus/test';
import { MAX_PROXY_BODY_BYTES, readProxyBody } from './proxy-body';

function makeStreamRequest(
  chunks: Uint8Array[],
  headers: HeadersInit = {},
  method = 'POST',
  onCancel?: () => void,
): Request {
  let index = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (index < chunks.length) {
        controller.enqueue(chunks[index] as Uint8Array);
        index += 1;
        return;
      }
      controller.close();
    },
    cancel() {
      onCancel?.();
    },
  });
  return new Request('https://app.test/api/lists', {
    method,
    headers,
    body: stream,
    // @ts-expect-error Node/Undici duplex option for ReadableStream request body
    duplex: 'half',
  });
}

describe('readProxyBody', () => {
  it('returns null body immediately for GET, HEAD (even with huge Content-Length), or empty POST', async () => {
    expect(
      await readProxyBody(
        new Request('https://app.test/api/lists', {
          headers: { 'content-length': '999999' },
        }),
        'GET',
        false,
      ),
    ).toEqual({ ok: true, body: null });
    expect(
      await readProxyBody(
        new Request('https://app.test/api/lists', {
          method: 'HEAD',
          headers: { 'content-length': '999999' },
        }),
        'HEAD',
        false,
      ),
    ).toEqual({ ok: true, body: null });
    expect(
      await readProxyBody(
        new Request('https://app.test/api/auth/sign-out', {
          method: 'POST',
          headers: { 'content-length': '0' },
        }),
        'POST',
        true,
      ),
    ).toEqual({ ok: true, body: null });
  });

  it('validates declared Content-Length boundaries (negative, 0, exact 64 KiB, >64 KiB, zero-byte)', async () => {
    const oversizedReq = new Request('https://app.test/api/lists', {
      method: 'POST',
      headers: { 'content-length': String(MAX_PROXY_BODY_BYTES + 1) },
    });
    expect(await readProxyBody(oversizedReq, 'POST', false)).toEqual({
      ok: false,
      status: 413,
      code: 'PAYLOAD_TOO_LARGE',
      detail: 'Request body exceeds 64 KiB limit.',
    });

    const exactDeclared = new Request('https://app.test/api/lists', {
      method: 'POST',
      headers: { 'content-length': String(MAX_PROXY_BODY_BYTES) },
    });
    expect(await readProxyBody(exactDeclared, 'POST', false)).toEqual({ ok: true, body: null });

    const negativeDeclared = new Request('https://app.test/api/lists', {
      method: 'POST',
      headers: { 'content-length': '-5' },
    });
    expect(await readProxyBody(negativeDeclared, 'POST', true)).toEqual({ ok: true, body: null });

    const zeroByteReq = new Request('https://app.test/api/auth/sign-out', {
      method: 'POST',
      headers: { 'content-length': '1' },
    });
    expect(await readProxyBody(zeroByteReq, 'POST', true)).toEqual({
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      detail: 'Request body is not allowed.',
    });
  });

  it('concatenates exact 64 KiB chunks faithfully and cancels overflowing streams', async () => {
    const firstHalf = new Uint8Array(MAX_PROXY_BODY_BYTES / 2).fill(65);
    const secondHalf = new Uint8Array(MAX_PROXY_BODY_BYTES / 2).fill(66);
    const okRes = await readProxyBody(makeStreamRequest([firstHalf, secondHalf]), 'POST', false);
    expect(okRes.ok).toBe(true);
    if (okRes.ok && okRes.body) {
      expect(okRes.body.byteLength).toBe(MAX_PROXY_BODY_BYTES);
      expect(okRes.body[0]).toBe(65);
      expect(okRes.body[MAX_PROXY_BODY_BYTES / 2 - 1]).toBe(65);
      expect(okRes.body[MAX_PROXY_BODY_BYTES / 2]).toBe(66);
      expect(okRes.body[MAX_PROXY_BODY_BYTES - 1]).toBe(66);
    }

    const onCancel = vi.fn();
    const overRes = await readProxyBody(
      makeStreamRequest([firstHalf, secondHalf, new Uint8Array([1])], {}, 'POST', onCancel),
      'POST',
      false,
    );
    expect(overRes).toEqual({
      ok: false,
      status: 413,
      code: 'PAYLOAD_TOO_LARGE',
      detail: 'Request body exceeds 64 KiB limit.',
    });
    expect(onCancel).toHaveBeenCalledTimes(1);

    const onZeroCancel = vi.fn();
    const nonZeroStreamOnZeroRoute = await readProxyBody(
      makeStreamRequest([new Uint8Array([123, 125])], {}, 'POST', onZeroCancel),
      'POST',
      true,
    );
    expect(nonZeroStreamOnZeroRoute).toEqual({
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      detail: 'Request body is not allowed.',
    });
    expect(onZeroCancel).toHaveBeenCalledTimes(1);

    const emptyChunkOnZeroRoute = await readProxyBody(
      makeStreamRequest([new Uint8Array(0)], { 'content-length': 'invalid' }),
      'POST',
      true,
    );
    expect(emptyChunkOnZeroRoute).toEqual({ ok: true, body: null });
  });
});
