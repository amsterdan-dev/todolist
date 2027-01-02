export const MAX_PROXY_BODY_BYTES = 64 * 1024;

export type BodyReadResult =
  | { readonly ok: true; readonly body: Uint8Array<ArrayBuffer> | null }
  | {
      readonly ok: false;
      readonly status: 403 | 413;
      readonly code: string;
      readonly detail: string;
    };

function checkDeclaredLength(headers: Headers, zeroByteOnly: boolean): BodyReadResult | null {
  const raw = headers.get('content-length');
  if (!raw) {
    return null;
  }
  const declared = Number(raw);
  if (!Number.isFinite(declared) || declared < 0) {
    return null;
  }
  if (zeroByteOnly && declared > 0) {
    return { ok: false, status: 403, code: 'FORBIDDEN', detail: 'Request body is not allowed.' };
  }
  if (declared > MAX_PROXY_BODY_BYTES) {
    return {
      ok: false,
      status: 413,
      code: 'PAYLOAD_TOO_LARGE',
      detail: 'Request body exceeds 64 KiB limit.',
    };
  }
  return null;
}

function concatChunks(chunks: readonly Uint8Array[], total: number): Uint8Array<ArrayBuffer> {
  const merged = new Uint8Array(new ArrayBuffer(total));
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

async function readBoundedStream(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  limitBytes: number,
): Promise<
  { readonly ok: true; readonly bytes: Uint8Array<ArrayBuffer> } | { readonly ok: false }
> {
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      return { ok: true, bytes: concatChunks(chunks, total) };
    }
    total += value.byteLength;
    if (total > limitBytes) {
      await reader.cancel();
      return { ok: false };
    }
    chunks.push(value);
  }
}

export async function readProxyBody(
  request: Request,
  method: string,
  zeroByteOnly: boolean,
): Promise<BodyReadResult> {
  if (method === 'GET' || method === 'HEAD') {
    return { ok: true, body: null };
  }
  const declaredError = checkDeclaredLength(request.headers, zeroByteOnly);
  if (declaredError) {
    return declaredError;
  }
  if (!request.body) {
    return { ok: true, body: null };
  }
  const limit = zeroByteOnly ? 0 : MAX_PROXY_BODY_BYTES;
  const streamed = await readBoundedStream(request.body.getReader(), limit);
  if (!streamed.ok) {
    return zeroByteOnly
      ? { ok: false, status: 403, code: 'FORBIDDEN', detail: 'Request body is not allowed.' }
      : {
          ok: false,
          status: 413,
          code: 'PAYLOAD_TOO_LARGE',
          detail: 'Request body exceeds 64 KiB limit.',
        };
  }
  return { ok: true, body: streamed.bytes.byteLength > 0 ? streamed.bytes : null };
}
