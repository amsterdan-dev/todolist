import { describe, expect, it } from 'vite-plus/test';

import { createHealthPayload, healthResponseSchema } from './index';

describe('createHealthPayload', () => {
  it('returns a valid health payload for api and web services', () => {
    expect(createHealthPayload('api')).toEqual({ status: 'ok', service: 'api' });
    expect(createHealthPayload('web')).toEqual({ status: 'ok', service: 'web' });
  });

  it('rejects unknown service names in schema validation', () => {
    const result = healthResponseSchema.safeParse({ status: 'ok', service: 'unknown' });
    expect(result.success).toBe(false);
  });
});
